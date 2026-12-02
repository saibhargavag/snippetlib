---
id: multi-agent
title: Multi-Agent Systems
subtitle: Orchestrating teams of agents with CrewAI, AutoGen, Semantic Kernel, Microsoft Agent Framework and Azure AI Foundry
icon: MAS
color: #f59e0b
order: 9
template: llm-python
---
> **Before you start:** read **AI Agent Engineering** first. Every agent in a team is a single agent (harness, tools, context, guardrails); this topic is about how they work together.

A multi-agent system splits work between specialized agents that coordinate through an orchestration pattern. This topic compares the main libraries and shows how to run such systems on Azure. Library APIs evolve fast; snippets show current shapes, so pin versions in real projects.

# Multi-agent basics

## Should this be multi-agent at all?
@level beginner
@tags multi-agent, design, decision, single-agent

Multi-agent designs are attractive but cost more tokens, add latency and create new failure modes. Use this decision path before splitting:

```mermaid
flowchart TD
    A[Task] --> B{Can one agent with good tools do it reliably?}
    B -->|yes| S[Single agent. Stop here.]
    B -->|no| C{Why not?}
    C -->|context too large / noisy| D[Sub-agents for isolated subtasks]
    C -->|needs different permissions or tools per part| E[Specialist agents with separate identities]
    C -->|independent parts could run in parallel| F[Concurrent workers + aggregator]
    C -->|quality needs critique| G[Generator + reviewer pair]
    C -->|different teams own different parts| H[Separate agents behind A2A/MCP]
```

Rules of thumb: start single-agent, measure, then split along a **real boundary** (context size, permissions, parallelism, ownership). Give each agent a narrow role, a small toolset and a typed contract. Keep **one** component responsible for side effects.

## Orchestration patterns compared
@level beginner
@tags multi-agent, patterns, sequential, hierarchical, group-chat, handoff

| Pattern | How it works | Good for | Watch out for |
|---|---|---|---|
| **Sequential** | A → B → C pipeline | Fixed processes (research → write → review) | Errors propagate |
| **Concurrent** | Fan out to many, aggregate | Independent analyses, voting | Merging conflicting outputs |
| **Supervisor / hierarchical** | Manager delegates and integrates | Open-ended tasks | Manager becomes a bottleneck |
| **Group chat** | Agents take turns in a shared conversation, a selector picks the speaker | Brainstorming, debate, review | Token cost, drifting chats |
| **Handoff** | Agent transfers control to a better-suited agent | Triage, customer support | Ping-pong between agents |
| **Magentic / planner** | Lead agent keeps a task ledger and dynamically assigns steps | Complex, multi-step research or ops | Needs strong limits |

```mermaid
flowchart LR
    subgraph Sequential
      direction LR
      a1[Research] --> a2[Write] --> a3[Review]
    end
    subgraph Concurrent
      direction TB
      c0[Dispatcher] --> c1[Security] & c2[Cost] & c3[Reliability] --> c4[Aggregator]
    end
    subgraph GroupChat[Group chat]
      direction TB
      g0((Selector)) --- g1[Planner] & g2[Coder] & g3[Critic]
    end
```

## Designing agent roles
@level intermediate
@tags multi-agent, roles, prompts, specialization

A well-designed agent role is like a good job description: **narrow responsibility, clear inputs and outputs, explicit boundaries, and the minimum tools** to do the job. Vague, overlapping roles ("helpful assistant", "expert") cause agents to duplicate work or argue.

| Element | Good example |
|---|---|
| Responsibility | "Determine the root cause of a failed pipeline run" |
| Inputs | Run ID, failed job names |
| Output contract | `RootCause{cause, evidence[], confidence}` |
| Tools | `get_run_logs`, `get_timeline`, `search_known_issues` (read-only) |
| Boundaries | "Never propose fixes; never call write tools; say 'unknown' if evidence is insufficient" |
| Done when | Evidence quotes at least one log line supporting the cause |

Writing roles as data, as below, keeps every agent's prompt in the same shape and makes the boundaries reviewable in a pull request.

```python
from dataclasses import dataclass, field
from pydantic import BaseModel

class RootCause(BaseModel):                 # the output contract
    cause: str
    evidence: list[str]
    confidence: float

def get_run_logs(run_id: int) -> str: return "ERROR: AADSTS700024 client assertion expired"     # sample read-only tools
def get_timeline(run_id: int) -> list[dict]: return [{"job": "Deploy_Dev", "result": "failed"}]

@dataclass
class Role:
    name: str
    responsibility: str
    output_schema: type
    tools: list
    boundaries: list[str] = field(default_factory=list)
    done_when: str = ""

    def system_prompt(self) -> str:
        rules = "\n".join(f"- {b}" for b in self.boundaries)
        return (f"You are the {self.name}.\nResponsibility: {self.responsibility}\n"
                f"Rules:\n{rules}\nYou are done when: {self.done_when}\n"
                f"Return JSON matching {self.output_schema.__name__}.")

investigator = Role("Investigator", "Determine the root cause of a failed pipeline run", RootCause,
                    tools=[get_run_logs, get_timeline],
                    boundaries=["Read-only", "Never propose fixes", "Say 'unknown' without evidence"],
                    done_when="cause is supported by at least one quoted log line")
print(investigator.system_prompt())
# You are the Investigator.
# Responsibility: Determine the root cause of a failed pipeline run
# Rules:
# - Read-only
# - Never propose fixes
# - Say 'unknown' without evidence
# You are done when: cause is supported by at least one quoted log line
# Return JSON matching RootCause.
```

## Handoff contracts between agents
@level advanced
@tags multi-agent, handoff, contracts, schemas

The most common multi-agent bug is **lost or bloated context at handoffs**. Define a **handoff contract**: a typed message containing the goal, what's known, constraints, and what the receiver must return. Receivers start with a clean context built from the contract, not the sender's whole transcript.

```mermaid
sequenceDiagram
    participant Triage
    participant Investigator
    participant Fixer
    Triage->>Investigator: Handoff{goal, symptoms, constraints, return: RootCause}
    Investigator-->>Triage: RootCause{cause, evidence, confidence}
    Triage->>Fixer: Handoff{goal: fix cause, evidence, constraints: no prod writes, return: ChangePlan}
    Fixer-->>Triage: ChangePlan{steps, risk, rollback}
```

```python
from pydantic import BaseModel
from typing import Generic, TypeVar

R = TypeVar("R", bound=BaseModel)

class Handoff(BaseModel, Generic[R]):
    goal: str
    known_facts: list[str]
    constraints: list[str]
    return_schema: str                    # name of the expected result type

class RootCause(BaseModel):
    cause: str
    evidence: list[str]
    confidence: float

def send(agent, handoff: Handoff, result_type: type[R]) -> R:
    prompt = (f"GOAL: {handoff.goal}\nKNOWN: {handoff.known_facts}\nCONSTRAINTS: {handoff.constraints}\n"
              f"Return a {handoff.return_schema}.")
    raw = agent.run(prompt)
    return result_type.model_validate_json(raw)
```

## Choosing a framework
@level beginner
@tags frameworks, crewai, autogen, semantic-kernel, agent-framework, langgraph

| Framework | Language | Mental model | Pick it when |
|---|---|---|---|
| **CrewAI** | Python | Role-playing crews with tasks; Flows for event-driven control | Fast prototypes of role-based teams |
| **LangGraph** | Python, JS | Explicit state graph | You want fine control, persistence, HITL |
| **AutoGen (AgentChat)** | Python, .NET | Conversational agents and teams | Group-chat style collaboration, research |
| **Semantic Kernel** | C#, Python, Java | Kernel + plugins + agents | Enterprise .NET apps, existing SK investment |
| **Microsoft Agent Framework** | C#, Python | Successor that unifies SK and AutoGen: agents + graph workflows | New Microsoft-stack projects |
| **Foundry Agent Service** | Any (REST/SDK) | Hosted agents, connected agents | Managed hosting, enterprise security on Azure |


# Advanced patterns

## Debate, voting and consensus
@level advanced
@tags multi-agent, debate, voting, self-consistency, quality

For high-stakes judgements (risk assessments, root cause with conflicting evidence), have several agents answer **independently**, then aggregate:

- **Voting / self-consistency**: N independent answers, take the majority. Cheap and effective for classification.
- **Debate**: agents see each other's answers and critique for a round or two, then a judge decides. Better for nuanced reasoning.
- **Diverse perspectives**: give each agent a different lens (security, cost, reliability) and combine.

```mermaid
flowchart LR
    Q[Question] --> A1[Agent A] & A2[Agent B] & A3[Agent C]
    A1 & A2 & A3 --> R1[Round 2: see others' answers, revise]
    R1 --> J[Judge: final decision + rationale]
```

```python
import asyncio
from collections import Counter

async def vote(question: str, n: int = 5) -> tuple[str, float]:
    answers = await asyncio.gather(*(ask(question + "\nAnswer with one word: low, medium or high.")
                                     for _ in range(n)))
    counts = Counter(a.strip().lower() for a in answers)
    label, c = counts.most_common(1)[0]
    return label, c / n                                  # answer + agreement as a confidence signal

async def debate(question: str, lenses=("security", "cost", "reliability"), rounds: int = 1) -> str:
    views = await asyncio.gather(*(ask(question, system=f"You assess changes from a {l} perspective.") for l in lenses))
    for _ in range(rounds):
        joined = "\n\n".join(f"[{l}] {v}" for l, v in zip(lenses, views))
        views = await asyncio.gather(*(ask(f"{question}\n\nOther views:\n{joined}\n\nRevise your view.",
                                           system=f"You are the {l} reviewer.") for l in lenses))
    final = "\n\n".join(f"[{l}] {v}" for l, v in zip(lenses, views))
    return await ask(f"As the change advisory board chair, decide and justify:\n{question}\n\n{final}")
```

## Magentic orchestration: a lead agent with a task ledger
@level advanced
@tags multi-agent, magentic, planner, ledger, dynamic

The **Magentic** pattern (from Microsoft's Magentic-One) uses a lead **orchestrator** that maintains two ledgers: a **task ledger** (facts, guesses, plan) and a **progress ledger** (is the task done? are we stuck? who should act next and with what instruction?). Each turn it updates the progress ledger, delegates one step to a specialist, and re-plans when progress stalls. It handles open-ended tasks better than fixed pipelines, at higher cost.

```mermaid
flowchart TB
    O[Orchestrator] --> TL[(Task ledger<br/>facts · guesses · plan)]
    O --> PL[(Progress ledger<br/>done? stuck? next speaker + instruction)]
    PL -->|instruction| W1[Web/docs agent] & W2[Coder agent] & W3[Ops agent]
    W1 & W2 & W3 -->|result| O
    PL -->|stuck N times| RP[Re-plan: update task ledger]
```

```python
from pydantic import BaseModel
from typing import Literal

class Progress(BaseModel):
    is_done: bool
    is_stuck: bool
    next_agent: Literal["docs", "coder", "ops", "none"]
    instruction: str
    final_answer: str = ""

def magentic(task: str, agents: dict, max_turns: int = 20, max_stalls: int = 3) -> str:
    ledger = ask_sync(f"Task: {task}\nList known facts, educated guesses and a step plan.")
    history, stalls = [], 0
    for _ in range(max_turns):
        p = client.beta.chat.completions.parse(model="gpt-4o", response_format=Progress, messages=[
            {"role": "system", "content": f"You orchestrate a team: {list(agents)}.\nTASK LEDGER:\n{ledger}"},
            {"role": "user", "content": f"History:\n{history[-8:]}\nUpdate progress and pick the next step."}]
        ).choices[0].message.parsed
        if p.is_done:
            return p.final_answer
        stalls = stalls + 1 if p.is_stuck else 0
        if stalls >= max_stalls:
            ledger = ask_sync(f"We are stuck.\nTask: {task}\nOld ledger:\n{ledger}\nHistory:\n{history[-8:]}\nWrite a new plan.")
            stalls = 0
            continue
        result = agents[p.next_agent].run(p.instruction)
        history.append({"agent": p.next_agent, "instruction": p.instruction, "result": result[:2000]})
    return "Stopped: turn limit reached. Partial findings:\n" + str(history[-3:])
```


# CrewAI
@template crewai-python

## CrewAI building blocks
@level beginner
@tags crewai, agents, tasks, crew, process

CrewAI models a team: **Agents** (role, goal, backstory, tools, LLM), **Tasks** (description, expected output, assigned agent, context from other tasks), and a **Crew** that runs tasks with a **Process** (sequential or hierarchical). Use `{placeholders}` and pass values at kickoff.

```mermaid
flowchart LR
    I[inputs] --> Crew
    subgraph Crew
      T1[Task: research<br/>agent: researcher] --> T2[Task: design<br/>agent: architect] --> T3[Task: review<br/>agent: security reviewer]
    end
    Crew --> O[Final output]
```

```python
# pip install crewai crewai-tools
from crewai import Agent, Task, Crew, Process, LLM

llm = LLM(model="azure/gpt-4o-mini")   # reads AZURE_API_KEY, AZURE_API_BASE, AZURE_API_VERSION

researcher = Agent(role="Azure researcher", goal="Collect accurate facts about {service}",
                   backstory="You read Azure docs and pricing pages carefully.", llm=llm)
architect = Agent(role="Cloud architect", goal="Design a production setup for {service}",
                  backstory="10 years designing Azure landing zones.", llm=llm)
reviewer = Agent(role="Security reviewer", goal="Find security gaps in the design",
                 backstory="Zero-trust advocate.", llm=llm)

research = Task(description="Research {service}: limits, SKUs, networking options.",
                expected_output="Bullet facts with sources", agent=researcher)
design = Task(description="Design a secure, highly available {service} deployment.",
              expected_output="Markdown design with a component list", agent=architect, context=[research])
review = Task(description="Review the design and list concrete fixes.",
              expected_output="Table of issues and fixes", agent=reviewer, context=[design],
              output_file="review.md")

crew = Crew(agents=[researcher, architect, reviewer], tasks=[research, design, review],
            process=Process.sequential, verbose=True)
result = crew.kickoff(inputs={"service": "Azure Container Apps"})
print(result.raw, result.token_usage)
```

## CrewAI tools and structured task output
@level intermediate
@tags crewai, tools, pydantic, structured-output

Give agents tools (built-in from `crewai_tools` or your own with `@tool`), and make task output machine-readable with `output_pydantic`.

```python
from crewai.tools import tool
from pydantic import BaseModel

@tool("Azure cost lookup")
def cost_lookup(resource_group: str) -> str:
    """Return last month's cost in USD for a resource group."""
    return {"rg-aks": "4200", "rg-data": "1300"}.get(resource_group, "0")

class Saving(BaseModel):
    resource_group: str
    monthly_cost: float
    recommendation: str
    estimated_saving: float

class SavingsReport(BaseModel):
    items: list[Saving]

finops = Agent(role="FinOps analyst", goal="Cut Azure spend safely", backstory="Pragmatic.",
               tools=[cost_lookup], llm=llm)
task = Task(description="Analyze rg-aks and rg-data and recommend savings.",
            expected_output="Savings report", agent=finops, output_pydantic=SavingsReport)

out = Crew(agents=[finops], tasks=[task]).kickoff()
report: SavingsReport = out.pydantic
for s in report.items:
    print(s.resource_group, s.estimated_saving)
```

## Hierarchical crews and Flows
@level advanced
@tags crewai, hierarchical, manager, flows, event-driven

In a **hierarchical** process, a manager LLM plans, delegates tasks to agents and validates results. **Flows** add deterministic, event-driven control around crews: steps decorated with `@start`, `@listen` and `@router`, with typed state. Use flows when you need branching and guaranteed ordering around autonomous crews.

```python
from crewai.flow.flow import Flow, start, listen, router
from pydantic import BaseModel

class IncidentState(BaseModel):
    alert: str = ""
    severity: str = ""
    report: str = ""

class IncidentFlow(Flow[IncidentState]):
    @start()
    def receive(self):
        self.state.alert = "checkout-api p95 latency 4s, error rate 7%"

    @router(receive)
    def classify(self):
        self.state.severity = "high" if "error rate" in self.state.alert else "low"
        return self.state.severity

    @listen("high")
    def investigate(self):
        crew = Crew(agents=[researcher, architect], tasks=[research, design],
                    process=Process.hierarchical, manager_llm=llm)
        self.state.report = crew.kickoff(inputs={"service": self.state.alert}).raw

    @listen("low")
    def ticket(self):
        self.state.report = "Logged a low-priority ticket."

flow = IncidentFlow()
flow.kickoff()
print(flow.state.report)
```


# AutoGen
@template autogen-python

## AutoGen AgentChat teams
@level intermediate
@tags autogen, agentchat, round-robin, team, termination

**AutoGen AgentChat** provides `AssistantAgent`s that collaborate in **teams**. `RoundRobinGroupChat` takes turns in order; **termination conditions** stop the chat (a keyword, max messages, or a combination).

```python
# pip install "autogen-agentchat" "autogen-ext[openai,azure]"
import asyncio
from autogen_agentchat.agents import AssistantAgent
from autogen_agentchat.teams import RoundRobinGroupChat
from autogen_agentchat.conditions import TextMentionTermination, MaxMessageTermination
from autogen_agentchat.ui import Console
from autogen_ext.models.openai import AzureOpenAIChatCompletionClient

model = AzureOpenAIChatCompletionClient(azure_deployment="gpt-4o-mini", model="gpt-4o-mini",
                                        api_version="2024-10-21", azure_endpoint="https://my-aoai.openai.azure.com")

writer = AssistantAgent("writer", model_client=model,
                        system_message="Write Terraform for the request. Revise based on feedback.")
critic = AssistantAgent("critic", model_client=model,
                        system_message="Review Terraform for security and correctness. Say APPROVE when it is good.")

team = RoundRobinGroupChat([writer, critic],
                           termination_condition=TextMentionTermination("APPROVE") | MaxMessageTermination(8))

asyncio.run(Console(team.run_stream(task="Storage account with private endpoint and no public access")))
```

## Selector group chat with tools
@level advanced
@tags autogen, selector, group-chat, tools, planner

`SelectorGroupChat` uses a model to choose the **next speaker** based on the conversation and each agent's description. Pair a planner with tool-equipped specialists for dynamic collaboration.

```python
from autogen_agentchat.teams import SelectorGroupChat

async def get_cluster_metrics(cluster: str) -> str:
    """CPU and memory utilisation for an AKS cluster."""
    return f"{cluster}: cpu 82%, memory 64%, pending pods 3"

async def get_monthly_cost(cluster: str) -> str:
    """Monthly cost of an AKS cluster in USD."""
    return f"{cluster}: 4,200 USD"

planner = AssistantAgent("planner", model_client=model, description="Breaks down the task and assigns work.",
    system_message="Plan steps and delegate. When all info is gathered, give the final answer and say TERMINATE.")
sre = AssistantAgent("sre", model_client=model, description="Checks cluster health metrics.",
                     tools=[get_cluster_metrics])
finops = AssistantAgent("finops", model_client=model, description="Checks costs.", tools=[get_monthly_cost])

team = SelectorGroupChat([planner, sre, finops], model_client=model,
                         termination_condition=TextMentionTermination("TERMINATE") | MaxMessageTermination(15))
asyncio.run(Console(team.run_stream(task="Should we add a node pool to aks-prod or optimise first?")))
```


# Semantic Kernel and Microsoft Agent Framework
@template agent-framework

## Semantic Kernel agents with plugins (C#)
@level intermediate
@tags semantic-kernel, csharp, plugins, chatcompletionagent

**Semantic Kernel** is Microsoft's SDK for adding LLMs to .NET (and Python or Java) apps. The **kernel** is a container that holds the model connection and your **plugins**: ordinary classes whose `[KernelFunction]` methods become tools. The method's `Description` attribute is what the model reads to decide when to call it.

A `ChatCompletionAgent` wraps a kernel with a name and instructions. Setting `FunctionChoiceBehavior.Auto()` turns on automatic function calling: the model picks a plugin method, Semantic Kernel runs it and feeds the result back, until the model answers. In the snippet the statements go first and the plugin class last, because C# top-level programs require type declarations after the statements.

```csharp
// dotnet add package Microsoft.SemanticKernel Microsoft.SemanticKernel.Agents.Core Azure.Identity
using System.ComponentModel;
using Azure.Identity;
using Microsoft.SemanticKernel;
using Microsoft.SemanticKernel.Agents;
using Microsoft.SemanticKernel.Connectors.OpenAI;

var builder = Kernel.CreateBuilder()
    .AddAzureOpenAIChatCompletion("gpt-4o-mini", "https://my-aoai.openai.azure.com/", new DefaultAzureCredential());
builder.Plugins.AddFromType<PipelinePlugin>();
var kernel = builder.Build();

ChatCompletionAgent agent = new()
{
    Name = "ReleaseHelper",
    Instructions = "Help engineers understand pipeline status. Use tools; never guess.",
    Kernel = kernel,
    Arguments = new KernelArguments(new OpenAIPromptExecutionSettings
        { FunctionChoiceBehavior = FunctionChoiceBehavior.Auto() })
};

await foreach (var response in agent.InvokeAsync("Is api-ci green on main?"))
    Console.WriteLine(response.Message.Content);     // e.g. Yes, the latest api-ci run on main succeeded.

public class PipelinePlugin
{
    [KernelFunction, Description("Get the latest run result for a pipeline on a branch")]
    public string GetLatestRun(string pipeline, string branch = "main") =>
        $"{{\"pipeline\":\"{pipeline}\",\"branch\":\"{branch}\",\"result\":\"succeeded\"}}";
}
```

## Microsoft Agent Framework (C# and Python)
@level intermediate
@tags agent-framework, microsoft, csharp, python, workflows

**Microsoft Agent Framework** is the successor to Semantic Kernel and AutoGen: one SDK that combines Semantic Kernel's enterprise features with AutoGen's multi-agent patterns. It has two layers:

- **Agents**: a chat client plus a name, instructions and tools. Plain functions become tools from their signature and docstring. `run()` executes the tool-calling loop and returns the answer.
- **Workflows**: graphs that connect agents and functions, with ready-made orchestrations (sequential, concurrent, handoff, group chat, Magentic), checkpointing and human-in-the-loop. See the next entry.

It targets both .NET and Python and integrates with Foundry, MCP and OpenTelemetry. It first shipped as a preview in late 2025 and some names changed between releases: older builds use `create_agent` (Python) and `CreateAIAgent` (C#) where current ones use `as_agent` and `AsAIAgent`. Check the version you install.

```python Python
# pip install agent-framework
import asyncio
from agent_framework.azure import AzureOpenAIChatClient
from azure.identity import AzureCliCredential

def get_pipeline_status(pipeline: str) -> str:
    """Latest run status for an Azure DevOps pipeline."""
    return f"{pipeline}: failed at Deploy_Dev"

async def main():
    # Reads AZURE_OPENAI_ENDPOINT and AZURE_OPENAI_CHAT_DEPLOYMENT_NAME from the environment
    agent = AzureOpenAIChatClient(credential=AzureCliCredential()).as_agent(
        name="ops", instructions="You investigate pipeline failures.", tools=[get_pipeline_status])
    result = await agent.run("What's wrong with api-ci?")
    print(result.text)        # e.g. The latest api-ci run failed at the Deploy_Dev stage.

asyncio.run(main())
```

```csharp C#
// dotnet add package Microsoft.Agents.AI.OpenAI --prerelease
using Azure.AI.OpenAI;
using Azure.Identity;
using Microsoft.Agents.AI;

AIAgent agent = new AzureOpenAIClient(new Uri("https://my-aoai.openai.azure.com/"), new AzureCliCredential())
    .GetChatClient("gpt-4o-mini")
    .AsAIAgent(name: "ops", instructions: "You investigate pipeline failures.");   // older previews: CreateAIAgent

Console.WriteLine(await agent.RunAsync("Summarize common causes of Terraform state lock errors."));
```

## Agent Framework workflows
@level advanced
@tags agent-framework, workflows, sequential, concurrent, orchestration

Workflows connect **executors** (agents or plain functions) with typed edges. Built-in orchestrations cover sequential, concurrent, handoff and group chat, so you choose a pattern instead of hand-writing the routing.

- **Sequential**: each participant sees the conversation so far and adds to it. Use it for pipelines such as draft then review.
- **Concurrent**: every participant gets the same input at the same time and the results are collected. Use it for independent opinions such as security and cost.

`run()` returns when the workflow finishes, and `get_outputs()` gives the final messages. Pass `stream=True` to receive events as each agent works, which is what you want for a UI or for debugging.

```python
from agent_framework.orchestrations import SequentialBuilder, ConcurrentBuilder

chat = AzureOpenAIChatClient(credential=AzureCliCredential())
writer = chat.as_agent(name="writer", instructions="Draft a short release note from the changes.")
reviewer = chat.as_agent(name="reviewer", instructions="Tighten the release note; fix tone and accuracy.")

sequential = SequentialBuilder(participants=[writer, reviewer]).build()        # writer, then reviewer

security = chat.as_agent(name="security", instructions="Assess security risks of the change.")
cost = chat.as_agent(name="cost", instructions="Assess cost impact of the change.")
concurrent = ConcurrentBuilder(participants=[security, cost]).build()          # both at once

async def main():
    async for event in sequential.run("Changes: added retry policy; upgraded AKS to 1.31", stream=True):
        print(event)                                   # progress events as each agent works
    result = await concurrent.run("Change: move logs to Basic tier Log Analytics")
    print(result.get_outputs())                        # the collected security and cost assessments

asyncio.run(main())
```


# Azure AI Foundry multi-agent
@template foundry-python

## Connected agents in Foundry
@level advanced
@tags foundry, connected-agents, multi-agent, agent-service

In the **Foundry Agent Service**, a main agent can call other agents as tools (**connected agents**). Each sub-agent keeps its own instructions, tools and knowledge, and the service handles the delegation, so you get a supervisor pattern without writing orchestration code.

The main agent decides when to delegate from each connected agent's **name and description**, exactly as it would for any other tool, so write them to say what the sub-agent is for. The sub-agent sees only the task it is handed, not the whole conversation. In the snippet, `project` comes from the starter template and the runbook expert uses file search over the template's sample runbook.

```mermaid
flowchart TB
    U[User] --> M[Main agent: incident commander]
    M -->|connected agent tool| L[Log analyst agent<br/>tool: Log Analytics]
    M -->|connected agent tool| R[Runbook agent<br/>tool: file search]
    M -->|connected agent tool| D[DevOps agent<br/>tool: ADO OpenAPI]
```

```python
from azure.ai.agents.models import ConnectedAgentTool, FileSearchTool, FilePurpose

with project:
    agents = project.agents
    logs = agents.create_agent(model="gpt-4o-mini", name="log-analyst",
                               instructions="Summarise the errors in the logs you are given.")   # add a Log Analytics tool here

    f = agents.files.upload_and_poll(file_path="runbooks/aks-upgrade.md", purpose=FilePurpose.AGENTS)
    store = agents.vector_stores.create_and_poll(file_ids=[f.id], name="runbooks")
    search = FileSearchTool(vector_store_ids=[store.id])
    runbooks = agents.create_agent(model="gpt-4o-mini", name="runbook-expert",
                                   instructions="Answer from runbooks only.", tools=search.definitions,
                                   tool_resources=search.resources)

    logs_tool = ConnectedAgentTool(id=logs.id, name="log_analyst", description="Investigates service logs")
    rb_tool = ConnectedAgentTool(id=runbooks.id, name="runbook_expert", description="Finds the right runbook steps")

    commander = agents.create_agent(model="gpt-4o", name="incident-commander",
        instructions="Coordinate the investigation. Use the log analyst and runbook expert, then give a plan.",
        tools=logs_tool.definitions + rb_tool.definitions)

    thread = agents.threads.create()
    agents.messages.create(thread_id=thread.id, role="user", content="checkout-api error rate is 7%")
    run = agents.runs.create_and_process(thread_id=thread.id, agent_id=commander.id)
    for m in agents.messages.list(thread_id=thread.id):
        if m.role == "assistant" and m.text_messages:
            print(m.text_messages[-1].text.value)                 # the commander's plan
    for step in agents.run_steps.list(thread_id=thread.id, run_id=run.id):
        print(step.type, step.status)                             # shows which connected agents were called
```

## Agent-to-agent (A2A) and MCP interoperability
@level advanced
@tags a2a, mcp, interoperability, protocols, multi-agent

Two open protocols let agents built with different frameworks work together:

- **MCP** (Model Context Protocol): agent ↔ **tools/data**. Expose capabilities once, use from any agent.
- **A2A** (Agent2Agent): agent ↔ **agent**. Each agent publishes an *Agent Card* at `/.well-known/agent-card.json` (early versions of the protocol used `agent.json`) describing what it can do, and agents exchange tasks and messages over HTTP.

They are complementary. With MCP the other side is a tool: it does exactly what it is asked and returns a result. With A2A the other side is an agent: you hand it a goal, it decides how to reach it, may take a long time, and can come back with questions. A client agent reads the card to discover an agent's **skills** and endpoint, much as a model reads a tool description, then sends it a task and follows the task's status until it completes.

```mermaid
flowchart LR
    subgraph Org A
      A1[LangGraph planner]
    end
    subgraph Org B
      B1[CrewAI research crew]
      B2[Agent Framework ops agent]
    end
    A1 <-->|A2A tasks| B1
    A1 <-->|A2A tasks| B2
    B2 <-->|MCP| T1[(ADO MCP server)]
    B1 <-->|MCP| T2[(Docs MCP server)]
```

```json agent-card.json (Agent Card)
{
  "name": "ops-agent",
  "description": "Investigates Azure DevOps pipeline failures and AKS incidents",
  "url": "https://ops-agent.contoso.com/a2a",
  "version": "1.0.0",
  "capabilities": { "streaming": true },
  "defaultInputModes": ["text"],
  "defaultOutputModes": ["text"],
  "skills": [
    { "id": "diagnose-pipeline", "name": "Diagnose pipeline", "description": "Root-cause a failed pipeline run",
      "examples": ["Why did api-ci fail on main?"] }
  ]
}
```


# Running on Azure

## Production architecture for multi-agent systems
@level advanced
@tags architecture, azure, container-apps, service-bus, cosmos-db, production

A robust pattern: an API receives requests, long-running agent work runs **asynchronously** via a queue, agents run in containers that scale on queue length, state and memory live in a database, and everything is traced. Identity, network isolation and approval flows wrap it all.

```mermaid
flowchart LR
    U[Users / Teams / ADO webhooks] --> API[API: Container Apps]
    API --> SB[(Service Bus queue)]
    SB --> W[Agent workers<br/>Container Apps + KEDA]
    W <--> AOAI[Azure OpenAI / Foundry models]
    W <--> MCP[MCP tool servers]
    W <--> DB[(Cosmos DB<br/>threads, checkpoints, memory)]
    W <--> AIS[(Azure AI Search<br/>knowledge)]
    W --> HITL[Approval: Teams / ADO]
    W -.OTel.-> AI[App Insights + Foundry tracing]
    KV[(Key Vault)] -.secrets.-> W
    MI[Managed identities + private endpoints] -.secures.-> W
```

```bash
# Worker that scales on queue depth (Azure Container Apps + KEDA scaler)
az containerapp create -g rg-agents -n agent-worker --environment cae-agents \
  --image acrsnippets.azurecr.io/agent-worker:1.0.0 \
  --user-assigned id-agent-worker --registry-identity id-agent-worker --registry-server acrsnippets.azurecr.io \
  --min-replicas 0 --max-replicas 20 \
  --scale-rule-name sb-queue --scale-rule-type azure-servicebus \
  --scale-rule-metadata queueName=agent-jobs namespace=sb-agents messageCount=5 \
  --scale-rule-identity id-agent-worker \
  --env-vars AZURE_CLIENT_ID=<client-id> FOUNDRY_PROJECT_ENDPOINT=https://aif-snippets.services.ai.azure.com/api/projects/ops-agent
```

## Shared state: blackboard and event-driven coordination
@level advanced
@tags multi-agent, blackboard, events, service-bus, state

Instead of agents messaging each other directly, they can coordinate through **shared state** (a "blackboard": a document in Cosmos DB with the case's facts and status) and **events** (Service Bus topics). Each agent subscribes to events it cares about, reads the blackboard, does its part, writes results and emits a new event. This decouples agents, survives restarts and scales independently.

Three details in the worker below make it safe to run several copies:

- The update passes the document's **ETag** with `IfNotModified`, so if another agent changed the case in the meantime the write fails instead of silently overwriting it (optimistic concurrency).
- The message is **completed only after** the work is saved. If the worker crashes halfway, Service Bus delivers the message again.
- Because of that redelivery, the work must be **idempotent**: doing it twice must leave the same result.

`investigate` is a stand-in for the agent's real work.

```mermaid
sequenceDiagram
    participant SB as Service Bus topic
    participant BB as Blackboard (Cosmos DB case doc)
    participant Inv as Investigator agent
    participant Fix as Fixer agent
    participant Hum as Human approver
    SB->>Inv: incident.created
    Inv->>BB: read case, write root_cause
    Inv->>SB: rootcause.found
    SB->>Fix: rootcause.found
    Fix->>BB: write change_plan
    Fix->>SB: approval.requested
    SB->>Hum: approval card
    Hum->>SB: approval.granted
```

```python
# pip install azure-servicebus azure-cosmos
import json
from azure.identity import DefaultAzureCredential
from azure.servicebus import ServiceBusClient, ServiceBusMessage
from azure.cosmos import CosmosClient

cred = DefaultAzureCredential()
cases = CosmosClient("https://cosmos-agents.documents.azure.com", cred).get_database_client("agents").get_container_client("cases")
bus = ServiceBusClient("sb-agents.servicebus.windows.net", cred)

def investigate(symptoms: str) -> dict:                      # stand-in: call your investigator agent here
    return {"cause": "unknown", "evidence": [], "confidence": 0.0}

def investigator_worker():
    with bus.get_subscription_receiver("agent-events", "investigator") as receiver:
        for msg in receiver:
            event = json.loads(str(msg))
            if event["type"] != "incident.created":
                receiver.complete_message(msg); continue
            case = cases.read_item(event["case_id"], partition_key=event["case_id"])
            case["root_cause"] = investigate(case["symptoms"])            # the agent's work
            cases.replace_item(case["id"], case, etag=case["_etag"], match_condition="IfNotModified")
            with bus.get_topic_sender("agent-events") as s:
                s.send_messages(ServiceBusMessage(json.dumps({"type": "rootcause.found", "case_id": case["id"]})))
            receiver.complete_message(msg)
```

## Multi-agent failure modes and safeguards
@level advanced
@tags reliability, safeguards, cost, loops, multi-agent

Multi-agent systems fail in specific ways. Design for them up front:

| Failure | Safeguard |
|---|---|
| Endless back-and-forth | Max turns, termination conditions, loop detection |
| Cost explosion | Per-run token/cost budget, cheaper models for workers |
| Lost context between agents | Explicit handoff payloads (goal, findings, constraints), shared state store |
| Conflicting actions | Single writer per resource, locks, orchestrator owns side effects |
| Prompt injection spreading across agents | Treat other agents' outputs as untrusted; enforce permissions per agent identity |
| Hard-to-debug behaviour | One trace per run spanning all agents; replayable checkpoints |

```python
from dataclasses import dataclass, field

@dataclass
class Handoff:
    """Explicit payload passed between agents instead of dumping the full chat."""
    goal: str
    findings: list[str] = field(default_factory=list)
    constraints: list[str] = field(default_factory=list)
    next_question: str = ""

@dataclass
class RunGuard:
    max_turns: int = 20
    max_cost_usd: float = 2.0
    turns: int = 0
    cost: float = 0.0

    def tick(self, tokens_in: int, tokens_out: int, price_in=0.15e-6, price_out=0.6e-6) -> None:
        self.turns += 1
        self.cost += tokens_in * price_in + tokens_out * price_out
        if self.turns > self.max_turns:
            raise RuntimeError(f"Stopped: exceeded {self.max_turns} turns")
        if self.cost > self.max_cost_usd:
            raise RuntimeError(f"Stopped: cost ${self.cost:.2f} over budget")
```

## Evaluating and observing multi-agent systems
@level advanced
@tags multi-agent, evals, tracing, metrics

Evaluate the **system** and each **agent**. System-level: task success, cost and latency per task, human escalation rate. Agent-level: did each agent fulfil its contract (schema valid, evidence present), how often was its output overridden or ignored. Trace the whole run as **one trace** with a span per agent turn, tagged with agent name and role, so you can see who did what and where time and tokens went.

| Metric | Why |
|---|---|
| Task success rate (end to end) | The only metric users care about |
| Turns and tokens per task, by agent | Finds chatty or looping agents |
| Handoff failures (contract validation errors) | Finds weak interfaces between agents |
| Rework rate (agent output rejected by reviewer/human) | Finds weak specialists |
| Cost per successful task | Compares against a single-agent baseline |

```python
from opentelemetry import trace
tracer = trace.get_tracer("mas")

def run_team(task: str, agents: dict) -> str:
    with tracer.start_as_current_span("invoke_team incident-team") as root:
        root.set_attribute("task.kind", "incident")
        result, turns = None, 0
        for name, agent in agents.items():
            with tracer.start_as_current_span(f"invoke_agent {name}") as span:
                span.set_attribute("gen_ai.agent.name", name)
                out = agent.run(task if result is None else result)
                span.set_attribute("agent.output_chars", len(out))
                try:
                    agent.output_schema.model_validate_json(out)
                    span.set_attribute("agent.contract_ok", True)
                except Exception:
                    span.set_attribute("agent.contract_ok", False)
                result, turns = out, turns + 1
        root.set_attribute("team.turns", turns)
        return result
```
