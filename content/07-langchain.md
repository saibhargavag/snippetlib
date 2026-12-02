---
id: langchain
title: LangChain, LangGraph & LangSmith
subtitle: Build LLM apps and agents with LangChain, control them as graphs with LangGraph, trace and evaluate with LangSmith
icon: LC
color: #10b981
order: 7
template: langchain-python
---
> **Before you start:** this topic applies the ideas from **AI Agent Engineering** (loop, tools, memory, human-in-the-loop, evals) using LangChain's libraries. Read in order: LangChain basics, then agents, then LangGraph, then LangSmith.

The LangChain ecosystem has three parts that work together:

```mermaid
flowchart LR
    LC["LangChain<br/>models, prompts, tools,<br/>retrievers, create_agent"] --> LG["LangGraph<br/>stateful graphs, loops,<br/>checkpoints, interrupts"]
    LC -.traces.-> LS["LangSmith<br/>tracing, datasets,<br/>evals, monitoring"]
    LG -.traces.-> LS
```

Examples target LangChain/LangGraph 1.x with Azure OpenAI. Install: `pip install langchain langchain-openai langgraph langsmith`.

The starter template gives every snippet a chat model `llm`, the example tools (`get_aks_version`, `list_upgrades`, `search_docs`, `scale_deployment`), a sample log source `get_run_logs()` and the common imports, so each entry runs on its own. Later entries build on earlier ones in the same way a real project does; where a snippet needs something from a previous entry it says so in a comment.

# LangChain basics

## Chat models and messages
@level beginner
@tags langchain, chat-model, azure-openai, messages

A **chat model** takes a list of messages and returns an `AIMessage`. Messages have roles: `SystemMessage` sets behaviour, `HumanMessage` is the user, `AIMessage` is a model reply (possibly containing tool calls) and `ToolMessage` carries a tool's result back.

Every provider's model exposes the same **Runnable** interface: `invoke` (one input, one output), `stream` (chunks as they are generated), `batch` (many inputs in parallel) and async versions (`ainvoke`, `astream`). Because the interface is shared, swapping providers is a one-line change, and `init_chat_model("provider:model")` makes even that line configurable. `usage_metadata` on the reply holds the token counts.

```python
from langchain_openai import AzureChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage

llm = AzureChatOpenAI(
    azure_deployment="gpt-4o-mini",          # endpoint + key/AAD from env:
    api_version="2024-10-21",                # AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY
    temperature=0,
)

reply = llm.invoke([
    SystemMessage("You are a concise Kubernetes expert."),
    HumanMessage("What does a readiness probe do?"),
])
print(reply.content, reply.usage_metadata)

for chunk in llm.stream("Explain HPA in one sentence"):
    print(chunk.content, end="", flush=True)

# Provider-agnostic factory
from langchain.chat_models import init_chat_model
llm2 = init_chat_model("azure_openai:gpt-4o-mini", api_version="2024-10-21")
```

## Prompt templates and LCEL chains
@level beginner
@tags langchain, prompts, lcel, chains, runnable

**Prompt templates** separate the fixed wording of a prompt from the values that change per request, so prompts become reusable, testable objects instead of f-strings scattered through the code.

The **LangChain Expression Language (LCEL)** composes components with `|`, like a Unix pipe: the output of each step is the input of the next. Below, a dict goes into the prompt template, which produces messages, which go into the model, which returns an `AIMessage`, which the parser turns into a plain string. The resulting chain is itself a Runnable, so it gets `invoke`, `stream`, `batch` and async for free.

Use LCEL for fixed, linear pipelines. When you need loops, branching or state, use LangGraph (later in this topic).

```mermaid
flowchart LR
    I[dict input] --> P[ChatPromptTemplate] --> M[Chat model] --> O[StrOutputParser] --> S[string]
```

```python
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

prompt = ChatPromptTemplate.from_messages([
    ("system", "You are a senior {domain} engineer. Answer in {style}."),
    ("human", "{question}"),
])

chain = prompt | llm | StrOutputParser()

print(chain.invoke({"domain": "Azure DevOps", "style": "3 bullet points",
                    "question": "How do I speed up a slow YAML pipeline?"}))

answers = chain.batch([
    {"domain": "Terraform", "style": "one sentence", "question": "What is state locking?"},
    {"domain": "Docker", "style": "one sentence", "question": "Why multi-stage builds?"},
], config={"max_concurrency": 4})
```

## Structured output
@level beginner
@tags langchain, structured-output, pydantic, extraction

`with_structured_output()` binds a Pydantic schema to the model: the schema is sent along with the request, and the reply comes back as a **validated instance of your class** instead of text. Use it for extraction, classification and any step whose output feeds code.

The field names, `Literal` choices and `Field(description=...)` texts are part of the prompt: they are how the model knows what each field means, so write them as carefully as instructions. The `extractor` defined here is reused by the LangSmith evaluation entry later.

```python
from pydantic import BaseModel, Field
from typing import Literal

class PipelineFailure(BaseModel):
    stage: str = Field(description="Stage that failed")
    category: Literal["test", "build", "infra", "auth", "flaky", "unknown"]
    root_cause: str
    fix: str

extractor = llm.with_structured_output(PipelineFailure)
result = extractor.invoke("""##[error] AzureCLI@2: ERROR: AADSTS700024: Client assertion is not
within its valid time range. Stage: Deploy_Dev, Job: Terraform""")
print(result.category, "->", result.fix)
# e.g. auth -> Check the clock skew on the agent, or renew the federated credential and re-run the stage.
print(result)       # a PipelineFailure object: result.stage, result.root_cause ...
```

## Tools and tool calling
@level intermediate
@tags langchain, tools, tool-calling, decorator

Decorate a function with `@tool` and its **name, docstring and type hints** become the schema the model sees. The docstring is the tool's description, so say what it does and when to use it.

`bind_tools()` attaches the schemas to the model. The model still does not run anything: when it decides a tool is needed, its reply has empty `content` and a list of `tool_calls` (name, arguments, id). **Your code** executes the tool and sends the result back as a `ToolMessage` so the model can write its answer. The snippet does that round trip by hand once; an agent (next section) is simply this exchange in a loop.

```python
from langchain_core.tools import tool

@tool
def get_aks_version(cluster: str, resource_group: str) -> str:
    """Get the Kubernetes version of an AKS cluster."""
    import subprocess
    return subprocess.run(["az", "aks", "show", "-n", cluster, "-g", resource_group,
                           "--query", "kubernetesVersion", "-o", "tsv"],
                          capture_output=True, text=True).stdout.strip()

@tool
def list_upgrades(version: str) -> list[str]:
    """List Kubernetes versions an AKS cluster on `version` can upgrade to."""
    return ["1.31.2", "1.32.0"]

llm_tools = llm.bind_tools([get_aks_version, list_upgrades])
question = "Which versions can a cluster on Kubernetes 1.30.4 upgrade to?"
msg = llm_tools.invoke(question)
print(msg.tool_calls)   # [{'name': 'list_upgrades', 'args': {'version': '1.30.4'}, 'id': 'call_...', 'type': 'tool_call'}]

# Run each requested tool and hand the results back so the model can answer
from langchain_core.messages import HumanMessage, ToolMessage
tools_by_name = {"get_aks_version": get_aks_version, "list_upgrades": list_upgrades}
history = [HumanMessage(question), msg]
for call in msg.tool_calls:
    result = tools_by_name[call["name"]].invoke(call["args"])
    history.append(ToolMessage(content=str(result), tool_call_id=call["id"]))
print(llm_tools.invoke(history).content)   # e.g. A cluster on 1.30.4 can upgrade to 1.31.2 or 1.32.0.
```


# LangChain agents and RAG

## Agents with create_agent
@level intermediate
@tags langchain, agent, create_agent, react

`create_agent` builds a production-ready tool-calling agent loop (running on LangGraph under the hood): call the model, run the tools it asks for, feed the results back, and repeat until it answers without tool calls. Give it a model, tools and a system prompt.

Input and output are both a **state dict with a `messages` list**. The result contains the whole exchange, tool calls included, and the final answer is the last message.

By itself the agent is stateless: each `invoke` starts fresh. Add a **checkpointer** and pass a `thread_id` in the config, and the conversation is saved after every step and restored on the next call with the same thread ID. That is all "memory across turns" is. `InMemorySaver` forgets when the process exits; use a database-backed saver in production.

```python
from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver

agent = create_agent(
    model=llm,
    tools=[get_aks_version, list_upgrades],
    system_prompt="You help platform engineers plan AKS upgrades. Always check the current version first.",
    checkpointer=InMemorySaver(),
)

config = {"configurable": {"thread_id": "alex-aks-1"}}
result = agent.invoke({"messages": [{"role": "user", "content": "Can aks-prod (rg-aks) go to 1.32?"}]}, config)
print(result["messages"][-1].content)

# Same thread_id: the agent sees the earlier turns
followup = agent.invoke({"messages": [{"role": "user", "content": "And what about one minor version lower?"}]}, config)
print(followup["messages"][-1].content)

# See the steps it took: human -> ai (tool call) -> tool (result) -> ai (answer)
for m in result["messages"]:
    print(m.type, "|", (m.content or str(getattr(m, "tool_calls", "")))[:80])
```

## Streaming tokens, steps and custom events
@level intermediate
@tags langchain, langgraph, streaming, ux, events

Good agent UX shows progress. LangGraph-based agents stream in several **modes**: `updates` (state changes after each node), `messages` (LLM tokens as they're generated), `values` (full state), and `custom` (your own progress events). Combine modes to show tokens *and* "calling tool X..." indicators.

```python
from langgraph.config import get_stream_writer

@tool
def search_logs(query: str) -> str:
    """Search pipeline logs."""
    writer = get_stream_writer()
    writer({"progress": f"searching logs for '{query}'"})       # custom event
    return get_run_logs(1832)                                   # sample log from the starter template

agent = create_agent(llm, tools=[search_logs], system_prompt="Diagnose pipeline failures. Search the logs first.")

for mode, chunk in agent.stream({"messages": [("user", "Why did run 1832 fail?")]},
                                stream_mode=["messages", "updates", "custom"]):
    if mode == "messages":
        token, meta = chunk
        if token.content:
            print(token.content, end="", flush=True)
    elif mode == "custom":
        print(f"\n[{chunk['progress']}]")
    elif mode == "updates":
        for node, update in chunk.items():
            print(f"\n<{node} finished>")
# Typical output:
#   <model finished>                       the model decided to call search_logs
#   [searching logs for 'run 1832']        custom event from inside the tool
#   <tools finished>
#   Run 1832 failed because ...            the answer, printed token by token
#   <model finished>
```

## RAG with a retriever
@level intermediate
@tags langchain, rag, retriever, vector-store, embeddings

The RAG pipeline in LangChain has an indexing half and a query half:

1. **Load** documents (each becomes a `Document` with `page_content` and `metadata` such as the source file).
2. **Split** them into chunks small enough to retrieve precisely; the overlap keeps a sentence that straddles a boundary intact.
3. **Embed** each chunk and **store** the vectors.
4. At question time, a **retriever** embeds the question and returns the `k` most similar chunks, which are placed in the prompt.

In the chain below, the dict runs both branches on the same input: the question goes through the retriever and `format_docs` to become `context`, and passes through unchanged as `question`. Keeping the source in the context is what lets the model cite it. `InMemoryVectorStore` is great for demos; use Azure AI Search, pgvector or similar in production. The starter template includes a `runbooks/` folder to index.

```python
from langchain_community.document_loaders import DirectoryLoader, TextLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.vectorstores import InMemoryVectorStore
from langchain_openai import AzureOpenAIEmbeddings
from langchain_core.runnables import RunnablePassthrough
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

docs = DirectoryLoader("runbooks/", glob="**/*.md", loader_cls=TextLoader).load()
chunks = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=100).split_documents(docs)

store = InMemoryVectorStore.from_documents(chunks, AzureOpenAIEmbeddings(azure_deployment="text-embedding-3-small"))
retriever = store.as_retriever(search_kwargs={"k": 4})

rag_prompt = ChatPromptTemplate.from_template(
    "Answer using only this context. Cite the source file.\n\n{context}\n\nQuestion: {question}")

def format_docs(ds):
    return "\n\n".join(f"[{d.metadata['source']}]\n{d.page_content}" for d in ds)

rag = {"context": retriever | format_docs, "question": RunnablePassthrough()} | rag_prompt | llm | StrOutputParser()
print(rag.invoke("What should I do when a pod is OOMKilled?"))     # answered from runbooks/aks-oomkilled.md, with the file cited
print(rag.invoke("How do we rotate the SQL admin password?"))      # not in the runbooks: a good prompt makes it say so

for d in retriever.invoke("state lock"):                           # inspect what was retrieved: debug retrieval before the prompt
    print(d.metadata["source"], "|", d.page_content[:60])
```

## Middleware: customizing the agent loop
@level advanced
@tags langchain, middleware, create_agent, summarization, hitl

In LangChain 1.x, `create_agent` accepts **middleware**: hooks that run before/after model calls and around tool calls. This is where harness engineering lives in LangChain: summarizing long histories, requiring human approval for certain tools, swapping models dynamically, redacting PII, or enforcing call limits, without rewriting the loop.

```mermaid
flowchart LR
    I[Input] --> BM[before_model hooks<br/>e.g. summarize history]
    BM --> M[Model call<br/>wrap_model_call: pick model]
    M --> AM[after_model hooks<br/>e.g. HITL interrupt on risky tool]
    AM --> T[Tool calls<br/>wrap_tool_call: retries, limits]
    T --> BM
    AM -->|no tools| O[Output]
```

```python
from langchain.agents import create_agent
from langchain.agents.middleware import (SummarizationMiddleware, HumanInTheLoopMiddleware,
                                         ModelCallLimitMiddleware)
from langgraph.checkpoint.memory import InMemorySaver

agent = create_agent(
    model=llm,
    tools=[get_aks_version, list_upgrades, scale_deployment],
    system_prompt="You are a careful AKS operator.",
    checkpointer=InMemorySaver(),                       # required for interrupts
    middleware=[
        SummarizationMiddleware(model=llm, trigger=("tokens", 8000), keep=("messages", 10)),   # summarize past 8k tokens, keep the last 10 messages
        HumanInTheLoopMiddleware(interrupt_on={"scale_deployment": True}),   # pause before this tool
        ModelCallLimitMiddleware(run_limit=15),
    ],
)

cfg = {"configurable": {"thread_id": "ops-1"}}
out = agent.invoke({"messages": [("user", "Scale checkout in prod to 6 replicas")]}, cfg)
print(out["__interrupt__"])          # the run paused before scale_deployment: show this to a human

from langgraph.types import Command
out = agent.invoke(Command(resume={"decisions": [{"type": "approve"}]}), cfg)    # or {"type": "reject", "message": "..."}
print(out["messages"][-1].content)
```

```python Custom middleware
import re
from langchain.agents.middleware import before_model, wrap_tool_call

SECRETS = re.compile(r"(?i)(api[_-]?key|password|secret|token)\s*[:=]\s*\S+")
def audit_log(**event): print("[audit]", event)          # stand-in for your audit sink

@before_model
def redact_secrets(state, runtime):
    for m in state["messages"]:
        if isinstance(m.content, str):
            m.content = SECRETS.sub(r"\1=[REDACTED]", m.content)
    return None                                          # or a dict of state updates

@wrap_tool_call
def audit_tools(request, handler):
    result = handler(request)                            # run the tool
    audit_log(tool=request.tool_call["name"], args=request.tool_call["args"])
    return result

agent = create_agent(model=llm, tools=[get_aks_version, list_upgrades], middleware=[redact_secrets, audit_tools])
out = agent.invoke({"messages": [("user", "My password=example123. Which versions can 1.30.4 upgrade to?")]})
print(out["messages"][-1].content)       # and the console shows: [audit] {'tool': 'list_upgrades', 'args': {...}}
```

> Middleware names and options are evolving between releases. Older 1.0 builds spell the summarization options `max_tokens_before_summary` and `messages_to_keep`; check the version you install.


# LangGraph basics

## LangGraph core concepts
@level intermediate
@tags langgraph, state, nodes, edges, graph

LangGraph models a workflow or agent as a **graph** with three ingredients:

- **State**: a typed dict shared by the whole run. It is the single source of truth that every step reads from.
- **Nodes**: plain functions that receive the current state and return a **partial update**, only the keys they changed. LangGraph merges the update into the state.
- **Edges**: what runs next. A fixed edge always goes to the same node; a **conditional edge** calls a routing function that looks at the state and returns the name of the next node.

Cycles are allowed, which is what makes agent loops possible, and because every step is an explicit node you get persistence, streaming and human-in-the-loop at each boundary. Build the graph, `compile()` it, then `invoke` it with an initial state.

```mermaid
flowchart LR
    START((START)) --> classify
    classify -->|bug| triage
    classify -->|question| answer
    triage --> END((END))
    answer --> END
```

```python
from typing import TypedDict, Literal
from langgraph.graph import StateGraph, START, END

class State(TypedDict):
    text: str
    kind: str
    result: str

def classify(state: State) -> dict:
    kind = "bug" if "error" in state["text"].lower() else "question"
    return {"kind": kind}

def triage(state: State) -> dict:
    return {"result": f"Created bug for: {state['text']}"}

def answer(state: State) -> dict:
    return {"result": llm.invoke(state["text"]).content}

def route(state: State) -> Literal["triage", "answer"]:
    return "triage" if state["kind"] == "bug" else "answer"

g = StateGraph(State)
g.add_node("classify", classify)
g.add_node("triage", triage)
g.add_node("answer", answer)
g.add_edge(START, "classify")
g.add_conditional_edges("classify", route)
g.add_edge("triage", END)
g.add_edge("answer", END)
app = g.compile()

print(app.invoke({"text": "Error 500 on /checkout"})["result"])     # => Created bug for: Error 500 on /checkout
print(app.invoke({"text": "What is a readiness probe?"}))           # the full final state: text, kind='question', result=<answer>
print(app.get_graph().draw_mermaid())                               # the graph as a Mermaid diagram: handy in docs and PRs
```

## Tool-calling agent loop as a graph
@level intermediate
@tags langgraph, agent, toolnode, loop, messages

The classic agent as a graph, and what `create_agent` builds for you: an `agent` node calls the model; if the reply contains tool calls, the `tools` node runs them and control loops back to the model; if not, the run ends. `tools_condition` is the ready-made routing function for exactly that decision, and `ToolNode` executes the requested tools and returns `ToolMessage`s.

Normally a node's update **replaces** the value of a state key. A **reducer** changes how updates are merged. `MessagesState` declares its `messages` key with the `add_messages` reducer, so returning `{"messages": [new_message]}` **appends** to the history instead of overwriting it.

Build it by hand like this when you need to customise the loop, for example to add a validation node or route to a human.

```mermaid
flowchart LR
    START((START)) --> agent
    agent -->|tool_calls| tools
    tools --> agent
    agent -->|no tool calls| END((END))
```

```python
from langgraph.graph import StateGraph, MessagesState, START, END
from langgraph.prebuilt import ToolNode, tools_condition

tools = [get_aks_version, list_upgrades]
model = llm.bind_tools(tools)

def agent(state: MessagesState) -> dict:
    return {"messages": [model.invoke(state["messages"])]}

g = StateGraph(MessagesState)
g.add_node("agent", agent)
g.add_node("tools", ToolNode(tools))
g.add_edge(START, "agent")
g.add_conditional_edges("agent", tools_condition)     # -> "tools" or END
g.add_edge("tools", "agent")
graph = g.compile()

for step in graph.stream({"messages": [("user", "Plan an upgrade for aks-prod in rg-aks")]}, stream_mode="updates"):
    print(step)
```

## Persistence, memory and time travel
@level advanced
@tags langgraph, checkpointer, memory, persistence, thread

A **checkpointer** saves a snapshot of the state after every step, keyed by the `thread_id` you pass in the config. One mechanism gives you three features:

- **Conversation memory**: invoke again with the same `thread_id` and the graph continues from the saved state.
- **Crash recovery and pauses**: a run can stop (or be interrupted for a human) and resume later from its last checkpoint.
- **Time travel**: list every checkpoint, inspect the state at any step, and resume or fork from an earlier one. Invaluable for debugging.

Use `InMemorySaver` locally and a Postgres, SQLite or Cosmos-backed saver in production. A checkpointer remembers **within** a thread. A separate **store** holds long-term memory **across** threads, such as facts about a user. The graph `g` used here is the small chat graph from the starter template.

```python
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.store.memory import InMemoryStore

graph = g.compile(checkpointer=InMemorySaver(), store=InMemoryStore())
cfg = {"configurable": {"thread_id": "incident-4521"}}

graph.invoke({"messages": [("user", "aks-prod pods are OOMKilled")]}, cfg)
graph.invoke({"messages": [("user", "What did I report earlier?")]}, cfg)   # remembers

snapshot = graph.get_state(cfg)
print(snapshot.values["messages"][-1].content, snapshot.next)

history = list(graph.get_state_history(cfg))          # every checkpoint, newest first
earlier = history[2].config
graph.invoke(None, earlier)                           # resume / fork from an earlier point
```


# LangGraph patterns

## Human-in-the-loop with interrupt
@level advanced
@tags langgraph, interrupt, human-in-the-loop, approval, command

`interrupt(payload)` pauses the graph in the middle of a node. The state is checkpointed and `invoke` returns immediately, with the payload under `__interrupt__` for your app to show to a person. Nothing is waiting in memory, so the pause can last seconds or days and survive a restart.

To continue, call the graph again on the **same thread** with `Command(resume=value)`. The node **runs again from its first line**, and this time `interrupt()` returns `value` instead of pausing. Two rules follow: a checkpointer is required, and anything a node does *before* its `interrupt()` call is repeated on resume, so keep side effects after it or in a later node.

Perfect for approving risky tool calls.

```mermaid
sequenceDiagram
    participant App
    participant Graph
    participant Human
    App->>Graph: invoke(task, thread_id)
    Graph->>Graph: plan_scale node
    Graph-->>App: __interrupt__ {action, replicas}
    App->>Human: approve?
    Human-->>App: yes, 6 replicas
    App->>Graph: invoke(Command(resume={...}), thread_id)
    Graph->>Graph: execute with approved values
```

```python
from langgraph.types import interrupt, Command
from langgraph.checkpoint.memory import InMemorySaver
from typing import TypedDict

class S(TypedDict):
    deployment: str
    replicas: int
    status: str

def approve_scale(state: S) -> dict:
    decision = interrupt({"action": "scale", "deployment": state["deployment"], "replicas": state["replicas"]})
    if not decision["approved"]:
        return {"status": "rejected"}
    return {"replicas": decision.get("replicas", state["replicas"]), "status": "approved"}

def do_scale(state: S) -> dict:
    if state["status"] == "approved":
        print(f"kubectl scale deploy/{state['deployment']} --replicas={state['replicas']}")
    return {}

b = StateGraph(S)
b.add_node("approve_scale", approve_scale)
b.add_node("do_scale", do_scale)
b.add_edge(START, "approve_scale")
b.add_edge("approve_scale", "do_scale")
b.add_edge("do_scale", END)
graph = b.compile(checkpointer=InMemorySaver())

cfg = {"configurable": {"thread_id": "scale-1"}}
out = graph.invoke({"deployment": "api", "replicas": 10, "status": ""}, cfg)
print(out["__interrupt__"])                                       # shown to the human: (Interrupt(value={'action': 'scale', ...}),)
final = graph.invoke(Command(resume={"approved": True, "replicas": 6}), cfg)
# => kubectl scale deploy/api --replicas=6
print(final)                                                      # => {'deployment': 'api', 'replicas': 6, 'status': 'approved'}
```

## Map-reduce with Send
@level advanced
@tags langgraph, map-reduce, send, parallel, fan-out

When the number of parallel branches is only known at runtime (e.g. one branch per failed job), return a list of **`Send`** objects from a conditional edge. Each `Send` runs a node with its own input; results merge into state via a **reducer** (e.g. `operator.add`).

```mermaid
flowchart LR
    START((START)) --> plan[list failed jobs]
    plan -->|Send x N| analyze1[analyze job 1] & analyze2[analyze job 2] & analyzeN[analyze job N]
    analyze1 & analyze2 & analyzeN --> summarize
    summarize --> END((END))
```

```python
import operator
from typing import Annotated, TypedDict
from langgraph.types import Send
from langgraph.graph import StateGraph, START, END

class State(TypedDict):
    run_id: int
    jobs: list[str]
    findings: Annotated[list[str], operator.add]     # reducer: append from parallel branches
    summary: str

def plan(state: State) -> dict:
    return {"jobs": ["Build", "UnitTests", "Deploy_Dev"]}   # e.g. from the ADO timeline API

def fan_out(state: State) -> list[Send]:
    return [Send("analyze", {"run_id": state["run_id"], "job": j}) for j in state["jobs"]]

def analyze(item: dict) -> dict:
    text = llm.invoke(f"Analyze failure of job {item['job']} in run {item['run_id']}").content
    return {"findings": [f"{item['job']}: {text}"]}

def summarize(state: State) -> dict:
    return {"summary": llm.invoke("Summarize root causes:\n" + "\n".join(state["findings"])).content}

g = StateGraph(State)
g.add_node("plan", plan); g.add_node("analyze", analyze); g.add_node("summarize", summarize)
g.add_edge(START, "plan")
g.add_conditional_edges("plan", fan_out, ["analyze"])
g.add_edge("analyze", "summarize")
g.add_edge("summarize", END)
print(g.compile().invoke({"run_id": 1832, "findings": []})["summary"])
```

## Subgraphs and state boundaries
@level advanced
@tags langgraph, subgraphs, modularity, state

Large graphs become unmanageable. **Subgraphs** package a sub-workflow (e.g. "investigate logs") as a compiled graph you add as a node. A subgraph can share keys with the parent state or have its own private state, which keeps each part's context and complexity contained, the graph equivalent of a sub-agent.

```mermaid
flowchart LR
    subgraph Parent
      START((START)) --> triage --> investigate --> report --> END((END))
    end
    subgraph investigate[investigate subgraph]
      direction TB
      fetch[fetch logs] --> analyze --> verify
    end
```

```python
class InvestigateState(TypedDict):
    question: str          # shared with parent
    raw_logs: str          # private to the subgraph
    answer: str            # shared with parent

def fetch(s: InvestigateState): return {"raw_logs": get_run_logs(1832)}       # sample log from the starter template
def analyze(s: InvestigateState): return {"answer": llm.invoke(f"{s['question']}\n{s['raw_logs'][:20000]}").content}

sub = StateGraph(InvestigateState)
sub.add_node("fetch", fetch); sub.add_node("analyze", analyze)
sub.add_edge(START, "fetch"); sub.add_edge("fetch", "analyze"); sub.add_edge("analyze", END)
investigate = sub.compile()

class ParentState(TypedDict):
    question: str
    answer: str
    report: str

parent = StateGraph(ParentState)
parent.add_node("investigate", investigate)                  # compiled graph as a node
parent.add_node("report", lambda s: {"report": f"## Finding\n{s['answer']}"})
parent.add_edge(START, "investigate"); parent.add_edge("investigate", "report"); parent.add_edge("report", END)
app = parent.compile()

out = app.invoke({"question": "Why did run 1832 fail?"})
print(out["report"])
print(sorted(out))        # => ['answer', 'question', 'report']   raw_logs stayed inside the subgraph
```

## Multi-agent supervisor in LangGraph
@level advanced
@tags langgraph, multi-agent, supervisor, subgraphs, handoff

Each specialist is its own agent (or subgraph). A **supervisor** node decides who acts next, and specialists hand control back. Using `Command(goto=...)` a node can update state and route in one step.

```mermaid
flowchart TB
    START((START)) --> sup[supervisor]
    sup -->|goto| res[researcher agent]
    sup -->|goto| ops[ops agent]
    res --> sup
    ops --> sup
    sup -->|FINISH| END((END))
```

```python
from typing import Literal
from pydantic import BaseModel
from langgraph.types import Command
from langchain.agents import create_agent

researcher = create_agent(llm, tools=[search_docs], system_prompt="Research Azure docs. Be factual.")
ops = create_agent(llm, tools=[get_aks_version, list_upgrades], system_prompt="Run read-only cluster checks.")

class Next(BaseModel):
    next: Literal["researcher", "ops", "FINISH"]

def supervisor(state: MessagesState) -> Command[Literal["researcher", "ops", "__end__"]]:
    decision = llm.with_structured_output(Next).invoke(
        [("system", "Pick who should act next, or FINISH when the user's request is answered.")] + state["messages"])
    return Command(goto=END if decision.next == "FINISH" else decision.next)

def run_worker(agent, name):
    def node(state: MessagesState) -> Command[Literal["supervisor"]]:
        out = agent.invoke({"messages": state["messages"]})
        return Command(update={"messages": [("ai", f"[{name}] {out['messages'][-1].content}")]}, goto="supervisor")
    return node

g = StateGraph(MessagesState)
g.add_node("supervisor", supervisor)
g.add_node("researcher", run_worker(researcher, "researcher"))
g.add_node("ops", run_worker(ops, "ops"))
g.add_edge(START, "supervisor")
team = g.compile()

for step in team.stream({"messages": [("user", "Which version is aks-prod (rg-aks) on, and what can it upgrade to?")]},
                        {"recursion_limit": 12}, stream_mode="updates"):     # the limit stops endless hand-offs
    print(list(step))                                                         # e.g. ['supervisor'], ['ops'], ['supervisor']
```


# LangGraph in production

## Durable execution and deployment
@level advanced
@tags langgraph, deployment, durable, postgres, production

For production: use a **durable checkpointer** (Postgres, Redis, or a cloud store), give each conversation/job a `thread_id`, and run the graph behind an API. Long-running runs survive restarts and can be resumed after human approval. Options: self-host with FastAPI + Postgres (e.g. on Azure Container Apps with Azure Database for PostgreSQL), or LangGraph's managed platform.

```python
# pip install langgraph-checkpoint-postgres "psycopg[binary]" fastapi
import os
from fastapi import FastAPI
from langgraph.checkpoint.postgres import PostgresSaver
from langgraph.types import Command

DB_URI = os.environ["AGENT_DB_URI"]   # e.g. postgresql://<user>:<password>@<server>.postgres.database.azure.com:5432/agents?sslmode=require
api = FastAPI()

with PostgresSaver.from_conn_string(DB_URI) as saver:
    saver.setup()                                     # create tables once
    graph = g.compile(checkpointer=saver)             # g: your uncompiled StateGraph (the template has a small chat graph)

    @api.post("/runs/{thread_id}")
    def start(thread_id: str, body: dict):
        out = graph.invoke({"messages": [("user", body["message"])]}, {"configurable": {"thread_id": thread_id}})
        return {"interrupt": out.get("__interrupt__"), "last": out["messages"][-1].content}

    @api.post("/runs/{thread_id}/resume")
    def resume(thread_id: str, decision: dict):
        out = graph.invoke(Command(resume=decision), {"configurable": {"thread_id": thread_id}})
        return {"last": out["messages"][-1].content}
```


# LangSmith

## Tracing with LangSmith
@level beginner
@tags langsmith, tracing, observability, debugging

LangSmith records every run as a tree of steps: prompts, model outputs, tool calls, tokens, latency and errors. LangChain and LangGraph trace automatically once env vars are set; wrap your own functions with `@traceable`.

```bash
export LANGSMITH_TRACING=true
export LANGSMITH_API_KEY=<your-key>
export LANGSMITH_PROJECT=ops-agent-dev
```

```python
from langsmith import traceable
from langsmith.wrappers import wrap_openai
from openai import AzureOpenAI

client = wrap_openai(AzureOpenAI())        # raw SDK calls are traced too

@traceable(name="fetch_logs", run_type="tool")
def fetch_logs(run_id: int) -> str:
    return f"logs for {run_id}"

@traceable(name="diagnose_run", tags=["ado"], metadata={"team": "platform"})
def diagnose(run_id: int) -> str:
    logs = fetch_logs(run_id)
    r = client.chat.completions.create(model="gpt-4o-mini",
        messages=[{"role": "user", "content": f"Diagnose:\n{logs}"}])
    return r.choices[0].message.content

diagnose(1832)    # appears in the LangSmith project as a nested trace
```

## Debugging a bad run in LangSmith
@level intermediate
@tags langsmith, debugging, playground, workflow

A practical loop for fixing agent bugs with LangSmith:

```mermaid
flowchart LR
    A[Find bad run<br/>filter: feedback < 0, errors, high latency] --> B[Open trace tree<br/>find the step that went wrong]
    B --> C[Open that LLM call in Playground<br/>edit prompt / model, re-run]
    C --> D[Add the run's input to a dataset]
    D --> E[Run evaluate on the dataset<br/>compare to baseline experiment]
    E --> F[Ship the prompt change]
```

```python
from langsmith import Client

ls = Client()
# 1. Find recent failing or down-voted runs in a project
bad = ls.list_runs(project_name="ops-agent-prod", is_root=True, error=True, limit=20)
for run in bad:
    print(run.id, run.name, run.error and run.error[:120])

# 2. Turn interesting runs into regression examples
ds = ls.read_dataset(dataset_name="ops-agent-regressions")
for run in ls.list_runs(project_name="ops-agent-prod", is_root=True,
                        filter='and(eq(feedback_key, "user_score"), eq(feedback_score, 0))', limit=10):
    ls.create_example(inputs=run.inputs, outputs=None, dataset_id=ds.id, metadata={"source_run": str(run.id)})
```

## Datasets and evaluations in LangSmith
@level intermediate
@tags langsmith, evals, datasets, llm-as-judge, regression

Create a **dataset** of inputs and reference outputs, define **evaluators** (code or LLM-as-judge), then run `evaluate()` against your app. Each run becomes an **experiment** you can compare side by side when you change prompts or models.

```mermaid
flowchart LR
    D[(Dataset)] --> E[evaluate target]
    T[Target app] --> E
    EV[Evaluators] --> E
    E --> X[Experiment results] --> CMP[Compare experiments]
```

```python
from langsmith import Client

ls = Client()
ds = ls.create_dataset("pipeline-failures-v1")
ls.create_examples(dataset_id=ds.id, examples=[
    {"inputs": {"log": "Error acquiring the state lock"}, "outputs": {"category": "infra"}},
    {"inputs": {"log": "AADSTS700024 client assertion"}, "outputs": {"category": "auth"}},
])

def target(inputs: dict) -> dict:                       # the app under test: `extractor` from the "Structured output" entry
    return {"category": extractor.invoke(inputs["log"]).category}

def correct_category(outputs: dict, reference_outputs: dict) -> bool:
    return outputs["category"] == reference_outputs["category"]

results = ls.evaluate(target, data="pipeline-failures-v1", evaluators=[correct_category],
                      experiment_prefix="gpt-4o-mini-baseline", max_concurrency=4)
# Prints a link to the experiment in LangSmith. Change the prompt or model, run again with a new
# experiment_prefix, and compare the two experiments side by side to see which examples changed.
```

## LLM-as-judge evaluators with references
@level advanced
@tags langsmith, evaluators, llm-as-judge, openevals

Code evaluators work for exact answers; open-ended answers need an **LLM judge**. A good judge prompt compares against a **reference answer** and a crisp rubric, and returns a score plus reasoning you can audit. The `openevals` package provides ready-made judges that plug into `evaluate()`.

```python
# pip install openevals
from openevals.llm import create_llm_as_judge

CORRECTNESS = """You are grading an on-call assistant.
<input>{inputs}</input>
<answer>{outputs}</answer>
<reference>{reference_outputs}</reference>
Score true only if the answer identifies the same root cause as the reference
and proposes a fix that would work. Explain briefly, then score."""

correctness = create_llm_as_judge(prompt=CORRECTNESS, model="azure_openai:gpt-4o", feedback_key="correct")

def concise(outputs: dict) -> dict:
    return {"key": "concise", "score": len(outputs["answer"].split()) <= 150}

# `agent` is the agent under test (for example the one from "Agents with create_agent"); `ls` is the LangSmith client
ls.evaluate(lambda x: {"answer": agent.invoke({"messages": [("user", x["question"])]})["messages"][-1].content},
            data="ops-agent-regressions", evaluators=[correctness, concise],
            experiment_prefix="prompt-v14")
```

## Prompt hub and online monitoring
@level advanced
@tags langsmith, prompts, monitoring, feedback, production

In production, LangSmith helps you **version prompts** (pull a prompt by name and tag so you can change it without redeploying), collect **user feedback** on runs, and set up **online evaluators** and dashboards for latency, cost and error rates.

```python
from langsmith import Client, traceable, get_current_run_tree

ls = Client()
prompt = ls.pull_prompt("ops-diagnose:prod")      # versioned prompt, tag "prod"
chain = prompt | llm

@traceable
def handle(question: str) -> dict:
    answer = chain.invoke({"question": question}).content
    return {"answer": answer, "run_id": str(get_current_run_tree().id)}

out = handle("Why did the deploy fail?")
# Later, when the user clicks thumbs up/down in your UI:
ls.create_feedback(out["run_id"], key="user_score", score=1, comment="Correct fix")
```
