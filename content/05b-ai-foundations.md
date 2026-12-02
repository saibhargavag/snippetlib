---
id: ai-foundations
title: AI Engineering Foundations
subtitle: How LLMs actually work for engineers: tokens, sampling, embeddings, RAG, tool calling, caching, cost, model choice and fine-tuning
icon: LLM
color: #ec4899
order: 5.5
template: llm-python
---
Start here before the agent topics. Each entry builds the mental model you need to reason about *why* an AI system behaves the way it does, so the later patterns (harnesses, memory, guardrails, evals) feel obvious rather than magic.

```mermaid
flowchart LR
    A[Tokens & context window] --> B[Sampling & determinism]
    B --> C[Prompting & structured output]
    C --> D[Embeddings & retrieval]
    D --> E[RAG done well]
    E --> F[Tool calling]
    F --> G[Agents]
    G --> H[Cost, latency & model choice]
```

**The seven core AI engineering themes.** Each row lists its entries in reading order, across topics. They form a loop: you build with the first four, then measure and improve with the last three.

| Theme | The question it answers | Learn in this order |
|---|---|---|
| **1. RAG** | How do I give the model my data, with citations and permissions? | [Embeddings](#/t/ai-foundations/embeddings-and-semantic-similarity) → [Parsing & chunking](#/t/ai-foundations/document-parsing-and-structure-aware-chunking) → [Keeping the index fresh](#/t/ai-foundations/incremental-ingestion-and-index-freshness) → [RAG end to end](#/t/ai-foundations/rag-architecture-end-to-end) → [Advanced retrieval](#/t/ai-foundations/advanced-retrieval-techniques) → [Evaluating RAG](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) → [Azure AI Search](#/t/azure-ai-foundry/rag-with-azure-ai-search) → [LangChain RAG](#/t/langchain/rag-with-a-retriever) → [Permission-aware retrieval](#/t/field-engineering/permission-aware-retrieval) |
| **2. Fine-tuning** | When and how do I change the model's behaviour itself? | [Fine-tuning vs RAG vs prompting](#/t/ai-foundations/fine-tuning-vs-rag-vs-prompting) → [How it works](#/t/ai-foundations/fine-tuning-how-it-works-and-when-it-pays-off) → [Preparing data](#/t/ai-foundations/preparing-fine-tuning-data) → [On Azure AI Foundry](#/t/ai-foundations/fine-tuning-on-azure-ai-foundry) → [Open models with LoRA](#/t/ai-foundations/fine-tuning-open-models-with-lora) → [Evaluate & deploy](#/t/ai-foundations/evaluating-and-deploying-fine-tuned-models) |
| **3. Caching & memory** | How do I avoid repeat work and let agents remember? | [Prompt caching](#/t/ai-foundations/prompt-caching) → [Semantic caching](#/t/ai-foundations/semantic-caching) → [Types of memory](#/t/agent-engineering/types-of-agent-memory) → [Scratchpads & checkpoints](#/t/agent-engineering/scratchpads-and-state-checkpoints) → [Long-term memory store](#/t/agent-engineering/long-term-memory-store) → [Memory retrieval scoring](#/t/agent-engineering/memory-retrieval-scoring-relevance-recency-importance) → [Write policies & forgetting](#/t/agent-engineering/memory-write-policies-updates-and-forgetting) → [LangGraph persistence](#/t/langchain/persistence-memory-and-time-travel) |
| **4. Guardrails & security** | How do I keep it safe, private and within its permissions? | [Layered guardrails](#/t/agent-engineering/layered-guardrails) → [Tool permissions](#/t/agent-engineering/tool-permissions-and-policy-enforcement) → [Prompt injection](#/t/agent-engineering/prompt-injection-in-depth) → [Output validation](#/t/agent-engineering/output-validation-and-grounding-checks) → [Sandboxing](#/t/agent-engineering/sandboxing-code-execution) → [OWASP threat model](#/t/agent-engineering/security-threat-model-for-llm-apps-owasp-top-10) → [PII redaction](#/t/agent-engineering/pii-detection-and-redaction) → [Content Safety](#/t/azure-ai-foundry/content-safety-and-prompt-shields) → [Red teaming](#/t/azure-ai-foundry/red-teaming-your-agent) |
| **5. Feedback** | How do real users' reactions make the system better? | [Collecting feedback](#/t/agent-engineering/collecting-user-feedback) → [Feedback to evals & fixes](#/t/agent-engineering/closing-the-loop-from-feedback-to-evals-and-fixes) → [Learning from feedback](#/t/agent-engineering/learning-from-feedback-prompts-retrieval-and-preference-data) → [Human-in-the-loop](#/t/agent-engineering/human-in-the-loop-design) → [LangSmith feedback & monitoring](#/t/langchain/prompt-hub-and-online-monitoring) |
| **6. Evals** | How do I know it works, and that a change made it better? | [Eval strategy](#/t/agent-engineering/evaluation-strategy-for-agents) → [Eval harness](#/t/agent-engineering/writing-an-eval-harness) → [Trajectory evals](#/t/agent-engineering/trajectory-evaluation) → [Judge calibration](#/t/agent-engineering/eval-driven-development-and-judge-calibration) → [Online evals & A/B](#/t/agent-engineering/online-evaluation-and-a-b-testing) → [LangSmith datasets](#/t/langchain/datasets-and-evaluations-in-langsmith) → [LLM-as-judge](#/t/langchain/llm-as-judge-evaluators-with-references) → [Azure AI Evaluation SDK](#/t/azure-ai-foundry/evaluate-with-the-azure-ai-evaluation-sdk) → [Agent evaluators](#/t/azure-ai-foundry/agent-evaluators-intent-tool-accuracy-task-adherence) |
| **7. Observability** | What happened in production, and why did it fail? | [Tracing with OpenTelemetry](#/t/agent-engineering/tracing-agents-with-opentelemetry) → [Trace data model](#/t/agent-engineering/the-agent-trace-data-model) → [What to monitor](#/t/agent-engineering/what-to-monitor-in-production) → [Failure taxonomy](#/t/agent-engineering/why-agents-fail-the-failure-taxonomy) → [Replay debugging](#/t/agent-engineering/replay-debugging-from-traces) → [LangSmith tracing](#/t/langchain/tracing-with-langsmith) → [Application Insights](#/t/azure-ai-foundry/tracing-to-application-insights) |

```mermaid
flowchart LR
    R[1. RAG] --> F[2. Fine-tuning]
    F --> C[3. Caching & memory]
    C --> G[4. Guardrails & security]
    G --> S((Production))
    S --> FB[5. Feedback]
    S --> O[7. Observability]
    FB --> E[6. Evals]
    O --> E
    E --> I[Improve: retrieval, prompts, model]
    I --> R
```

# How LLMs work

## What an LLM call really is
@level beginner
@tags llm, tokens, next-token, stateless, mental-model

A large language model is a function that takes a sequence of **tokens** and predicts a probability distribution over the **next token**. Generation is a loop: sample one token, append it, predict again, until a stop token or limit. Three consequences matter enormously for engineering:

1. **The model is stateless.** It remembers nothing between calls. "Memory", "conversation" and "agents" are all things *your code* builds by re-sending context each time.
2. **Everything is context.** System prompt, chat history, retrieved documents, tool schemas and tool results are all just tokens in one window. The model can't tell "instructions" from "data" except by how you format them, which is why prompt injection exists.
3. **Output is sampled, not looked up.** The model produces *plausible* continuations. It is excellent at patterns and language, and it can be confidently wrong about facts it was never given, which is why grounding (RAG, tools) matters.

```mermaid
sequenceDiagram
    participant App as Your code
    participant LLM
    App->>LLM: [system, history..., user] as tokens
    loop until stop token or max_tokens
      LLM->>LLM: predict next-token probabilities
      LLM->>LLM: sample one token, append
    end
    LLM-->>App: completion + usage (input/output tokens)
    Note over App: To "continue the chat", send the whole history again
```

```python
# Statelessness made visible: the second call only "remembers" because we resend history.
history = [{"role": "system", "content": "You are concise."},
           {"role": "user", "content": "My cluster is called aks-prod."}]
r1 = client.chat.completions.create(model="gpt-4o-mini", messages=history)
history.append({"role": "assistant", "content": r1.choices[0].message.content})

history.append({"role": "user", "content": "What is my cluster called?"})
r2 = client.chat.completions.create(model="gpt-4o-mini", messages=history)   # knows: aks-prod

fresh = client.chat.completions.create(model="gpt-4o-mini",
    messages=[{"role": "user", "content": "What is my cluster called?"}])        # has no idea

print("with history:   ", r2.choices[0].message.content)      # e.g. Your cluster is called aks-prod.
print("without history:", fresh.choices[0].message.content)   # e.g. I don't have that information...
print("tokens sent on the 2nd call:", r2.usage.prompt_tokens) # the whole history is billed again on every turn
```

> **Key idea:** if a behaviour seems "remembered" or "forgotten", ask what tokens were actually in the window for that call. Tracing tools exist largely to answer this one question.

## Tokens and the context window
@level beginner
@tags tokens, tokenizer, context-window, tiktoken, cost

Models read **tokens**, not characters or words. In English a token is roughly 4 characters or ¾ of a word; code, JSON, non-English text and long numbers tokenize less efficiently. Tokens drive three things:

| Affects | Why |
|---|---|
| **Cost** | You pay per input token and (more) per output token |
| **Latency** | Output tokens are generated one at a time; input is processed in parallel but still costs time |
| **Limits** | Input + output must fit the **context window** (e.g. 128k or 1M tokens) |

A big window is not a free lunch. Models attend less reliably to information buried in the middle of very long contexts, and every extra token costs money and time. **Fit the right tokens, not the most tokens.**

```python
# pip install tiktoken
import tiktoken

enc = tiktoken.get_encoding("o200k_base")          # tokenizer used by GPT-4o family
samples = {
    "english": "Deploy the API to the production cluster.",
    "json": '{"resourceGroup":"rg-app-prod","location":"westeurope","sku":"P1v3"}',
    "guid": "3f2b9c1e-8d4a-4b7f-9e2c-1a5d6f7b8c9d",
}
for name, text in samples.items():
    print(f"{name:8} chars={len(text):3} tokens={len(enc.encode(text))}")

def estimate_cost(input_tokens: int, output_tokens: int, in_per_m=0.15, out_per_m=0.60) -> float:
    """USD estimate given per-million-token prices (check current pricing for your model)."""
    return input_tokens / 1e6 * in_per_m + output_tokens / 1e6 * out_per_m

print(f"${estimate_cost(50_000, 2_000):.4f} per call")
```

## Sampling: temperature, top_p and determinism
@level beginner
@tags temperature, top_p, sampling, determinism, seed

At each step the model outputs probabilities for every possible next token. **Sampling parameters** decide how to pick from them:

- **temperature**: sharpens (low) or flattens (high) the distribution. `0` ≈ always pick the most likely token.
- **top_p** (nucleus sampling): only sample from the smallest set of tokens whose probabilities add up to *p*.
- **max_tokens**: hard cap on output length (the response is cut off, `finish_reason="length"`).
- **stop**: strings that end generation early.

```mermaid
flowchart LR
    P["Next-token probabilities<br/>'Deploy' 0.55 · 'Run' 0.25 · 'Ship' 0.15 · 'Yeet' 0.05"]
    P -->|temperature 0| A["Always 'Deploy'"]
    P -->|temperature 0.7| B["Mostly 'Deploy', sometimes 'Run'/'Ship'"]
    P -->|temperature 1.5| C["Much more random, including 'Yeet'"]
```

| Task | Suggested |
|---|---|
| Extraction, classification, code, tool use | temperature 0 to 0.2 |
| Summaries, explanations | 0.3 to 0.7 |
| Brainstorming, creative variants | 0.8 to 1.0 |

Even at temperature 0, outputs are **not guaranteed identical** across calls (batching, hardware and model updates introduce variation). Design systems to tolerate variation: validate outputs, and evaluate over many samples, not one.

```python
resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Classify: 'pods OOMKilled after deploy' -> infra|app|network"}],
    temperature=0,        # predictable
    max_tokens=5,
    seed=42,              # best-effort reproducibility where supported
)
choice = resp.choices[0]
if choice.finish_reason == "length":
    print("Output was truncated: raise max_tokens or ask for shorter output")
print(choice.message.content)
```

> Reasoning models (o-series, GPT-5-style "thinking" models) often ignore or restrict temperature and instead expose a **reasoning effort** setting. They spend hidden "reasoning tokens" before answering, which you also pay for.

## Reasoning models vs chat models
@level intermediate
@tags reasoning, o-series, chain-of-thought, model-choice

**Reasoning models** are trained to "think" (generate internal reasoning tokens) before answering. They are much better at multi-step logic, math, planning and tricky code, but slower and more expensive per answer. **Chat models** answer immediately and are cheaper and faster.

| | Chat model (e.g. GPT-4o-mini, GPT-4.1) | Reasoning model (e.g. o3/o4-mini style) |
|---|---|---|
| Latency | Low | Higher (thinks first) |
| Cost | Low | Higher (reasoning tokens billed) |
| Best for | Extraction, routing, summarizing, simple tools | Planning, debugging, complex analysis, hard evals |
| Prompting | Benefits from "think step by step" | Give the goal and constraints; don't micromanage the reasoning |

A common architecture: a **reasoning model plans or judges**, cheaper **chat models execute** the many small steps.

```python
def pick_model(task_kind: str) -> dict:
    if task_kind in {"plan", "root_cause", "judge"}:
        return {"model": "o4-mini", "reasoning_effort": "medium"}
    return {"model": "gpt-4o-mini", "temperature": 0}

plan = client.chat.completions.create(messages=[{"role": "user", "content":
        "Plan a zero-downtime migration of our API from App Service to AKS. Constraints: ..."}],
        **pick_model("plan"))
```


# Prompting and outputs

## Prompting fundamentals that actually matter
@level beginner
@tags prompt-engineering, instructions, few-shot, delimiters

Prompting is writing a clear brief. What consistently moves quality:

1. **Be explicit about the goal and the audience.** "Summarize for an on-call engineer at 3 AM" beats "summarize".
2. **Give context the model can't know**: your conventions, environment, constraints.
3. **Separate instructions from data** with delimiters or tags so pasted content isn't mistaken for instructions.
4. **Show examples** (few-shot) when format or judgement is subtle. Examples are the strongest signal you can give.
5. **Specify the output format** precisely, ideally as a schema.
6. **Say what to do when unsure** ("If the log doesn't show the cause, say 'unknown'"). This reduces hallucination.
7. **Put stable content first, variable content last** (helps caching and attention).

```text Weak prompt
Look at this log and tell me what's wrong.
<log pasted>
```

```text Strong prompt
You are helping an on-call engineer diagnose an Azure DevOps pipeline failure.

<context>
Pipelines deploy Terraform (azurerm 4.x) using workload identity federation.
Common past causes: expired federated credential, state lock, provider version drift.
</context>

<log>
...pasted log...
</log>

Task: Identify the most likely root cause using only evidence in <log>.
If the log does not show the cause, set root_cause to "unknown" and say what extra log you need.
Respond as JSON: {"root_cause": str, "evidence_lines": [str], "fix": str, "confidence": "low|medium|high"}
```

## Structured outputs and JSON schema
@level intermediate
@tags structured-output, json-schema, validation, reliability

Any LLM output consumed by code should be **structured**. Modern APIs support **structured outputs**: you supply a JSON Schema and decoding is constrained so the response always matches it. This removes a whole class of parsing failures. Still validate business rules yourself (e.g. a referenced ID actually exists).

```mermaid
flowchart LR
    S[Pydantic model] --> J[JSON Schema] --> API[LLM with constrained decoding] --> R[Valid JSON] --> V[Pydantic validation + business rules] --> C[Your code]
    V -->|fails| RT[Retry with error message]
```

```python
from pydantic import BaseModel, Field, field_validator
from typing import Literal

class ChangeRisk(BaseModel):
    risk: Literal["low", "medium", "high"]
    affected_services: list[str] = Field(min_length=1)
    needs_cab_approval: bool
    rationale: str = Field(max_length=400)

    @field_validator("affected_services")
    @classmethod
    def known_services(cls, v):
        unknown = set(v) - {"api", "web", "worker", "db"}
        if unknown:
            raise ValueError(f"unknown services: {unknown}")
        return v

def assess(change: str, retries: int = 2) -> ChangeRisk:
    messages = [{"role": "user", "content": f"Assess this change:\n{change}"}]
    for attempt in range(retries + 1):
        r = client.beta.chat.completions.parse(model="gpt-4o-mini", messages=messages, response_format=ChangeRisk)
        try:
            return ChangeRisk.model_validate(r.choices[0].message.parsed.model_dump())
        except Exception as e:     # schema ok, business rule failed: tell the model why
            messages += [{"role": "assistant", "content": r.choices[0].message.content},
                         {"role": "user", "content": f"Invalid: {e}. Fix and answer again."}]
    raise ValueError("Could not get a valid assessment")
```

## Hallucination: why it happens and how to reduce it
@level intermediate
@tags hallucination, grounding, citations, reliability

A **hallucination** is fluent output that isn't supported by facts. It happens because the model generates plausible text, and plausibility is not truth, especially for specifics it never saw (your internal hostnames, last week's incident, exact API versions).

Mitigations, from most to least effective:

| Technique | Why it works |
|---|---|
| **Ground with retrieval or tools** | The facts are in the context, so the model copies rather than invents |
| **Require citations** to provided sources | Makes unsupported claims visible and checkable |
| **Allow "I don't know"** explicitly | Removes pressure to always produce an answer |
| **Constrain output** (enums, schemas) | Fewer places to invent things |
| **Verify** with code or a second pass | Check IDs exist, commands parse, numbers add up |
| **Evaluate groundedness** | Measure it, so you know if a change made it worse |

```python
GROUNDED_SYSTEM = """Answer ONLY from the sources below.
Cite sources as [S1], [S2] after each claim.
If the sources do not contain the answer, reply exactly: "Not in the provided sources."
"""

def grounded_answer(question: str, sources: list[str]) -> str:
    src = "\n\n".join(f"[S{i+1}]\n{s}" for i, s in enumerate(sources))
    r = client.chat.completions.create(model="gpt-4o-mini", temperature=0, messages=[
        {"role": "system", "content": GROUNDED_SYSTEM + "\n<sources>\n" + src + "\n</sources>"},
        {"role": "user", "content": question}])
    answer = r.choices[0].message.content
    import re
    cited = {int(n) for n in re.findall(r"\[S(\d+)\]", answer)}
    if answer != "Not in the provided sources." and (not cited or max(cited) > len(sources)):
        raise ValueError("Answer lacks valid citations; treat as ungrounded")
    return answer
```


# Tool calling

## How tool calling works under the hood
@level beginner
@tags tool-calling, function-calling, json, agents

**Tool (function) calling** lets the model ask your code to do something. The model never executes anything itself: it emits a structured request (tool name + JSON arguments), *your code* runs it, and you send the result back as a new message. Every agent is built on this exchange.

```mermaid
sequenceDiagram
    participant App
    participant LLM
    participant Tool as get_pipeline_status()
    App->>LLM: messages + tool schemas
    LLM-->>App: tool_call: get_pipeline_status({"pipeline":"api-ci"})
    App->>Tool: run with validated args
    Tool-->>App: {"result":"failed","stage":"Deploy_Dev"}
    App->>LLM: messages + assistant tool_call + tool result
    LLM-->>App: "api-ci failed in Deploy_Dev because ..."
```

Important implications:

- **The model chooses** whether and which tool to call based on names, descriptions and schemas. Bad descriptions → wrong tool choices.
- **Your code is the security boundary.** Validate arguments and permissions before executing; the model can be tricked.
- Models can request **several tool calls in parallel**; execute independent ones concurrently.
- `tool_choice` can force a specific tool, require *some* tool, or disable tools.

```python
import json

tools = [{"type": "function", "function": {
    "name": "get_pipeline_status",
    "description": "Get the latest run result of an Azure DevOps pipeline. Use for any question about whether a pipeline passed or failed.",
    "parameters": {"type": "object", "properties": {
        "pipeline": {"type": "string", "description": "Pipeline name, e.g. api-ci"},
        "branch": {"type": "string", "default": "main"}},
        "required": ["pipeline"], "additionalProperties": False}}}]

def get_pipeline_status(pipeline: str, branch: str = "main") -> dict:
    return {"pipeline": pipeline, "branch": branch, "result": "failed", "stage": "Deploy_Dev"}

messages = [{"role": "user", "content": "Is api-ci green?"}]
r = client.chat.completions.create(model="gpt-4o-mini", messages=messages, tools=tools)
msg = r.choices[0].message
messages.append(msg.model_dump(exclude_none=True))
for call in msg.tool_calls or []:
    result = get_pipeline_status(**json.loads(call.function.arguments))
    messages.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result)})
final = client.chat.completions.create(model="gpt-4o-mini", messages=messages, tools=tools)
print(final.choices[0].message.content)
```


# Embeddings and RAG

## Embeddings and semantic similarity
@level beginner
@tags embeddings, vectors, cosine-similarity, semantic-search

An **embedding** maps text to a vector (e.g. 1,536 numbers) so that texts with similar *meaning* end up close together, even with no shared words ("pod keeps restarting" ≈ "CrashLoopBackOff"). Similarity is usually **cosine similarity**. Embeddings power semantic search, RAG, clustering, deduplication, classification and memory retrieval.

```mermaid
flowchart LR
    T1["'pod keeps restarting'"] --> E[Embedding model] --> V1["[0.12, -0.40, ...]"]
    T2["'CrashLoopBackOff'"] --> E --> V2["[0.10, -0.38, ...]"]
    T3["'invoice overdue'"] --> E --> V3["[-0.55, 0.21, ...]"]
    V1 -. "cos 0.89 (close)" .- V2
    V1 -. "cos 0.08 (far)" .- V3
```

Practical notes: always embed queries and documents **with the same model**; normalize vectors so dot product = cosine; store the model name/version with vectors, because changing models means re-embedding everything.

```python
import numpy as np

def embed(texts: list[str]) -> np.ndarray:
    r = client.embeddings.create(model="text-embedding-3-small", input=texts)
    v = np.array([d.embedding for d in r.data])
    return v / np.linalg.norm(v, axis=1, keepdims=True)      # normalize once

v = embed(["pod keeps restarting", "CrashLoopBackOff", "invoice overdue"])
print("restart vs crashloop:", round(float(v[0] @ v[1]), 2))   # clearly the higher of the two
print("restart vs invoice:  ", round(float(v[0] @ v[2]), 2))   # clearly lower
```

> Read scores **relative to each other**, not as absolute truth: the exact numbers depend on the embedding model (many models rarely go below 0.1 or above 0.8 for ordinary text), so pick thresholds by testing on your own data.

## Document parsing and structure-aware chunking
@level intermediate
@tags rag, chunking, parsing, ocr, document-intelligence, ingestion

Retrieval can only be as good as the chunks you index. Two steps decide chunk quality:

1. **Parsing**: turn PDFs, Word, HTML and scans into clean text *with structure* (headings, tables, page numbers). Scanned PDFs and images need **OCR**; Azure AI **Document Intelligence** (the `prebuilt-layout` model) returns text, tables and headings as Markdown, which is ideal input for chunking.
2. **Chunking**: split along the document's own structure (sections, then paragraphs) instead of every N characters. Keep chunks around 300 to 800 tokens with a small overlap, and **prepend the heading path** ("HR Policy > Leave > Parental leave") so each chunk makes sense on its own.

```mermaid
flowchart LR
    F[PDF / DOCX / scan] --> P{Has a text layer?}
    P -->|yes| T[Extract text + layout]
    P -->|no| O[OCR with Document Intelligence]
    T --> M[Markdown with headings + tables]
    O --> M
    M --> C[Split by heading, then paragraph]
    C --> E[Chunk + heading path + metadata]
```

Keep tables intact in one chunk (a split table is useless), store `source`, `page`, `section` and ACL metadata on each chunk for citations and [permission-aware retrieval](#/t/field-engineering/permission-aware-retrieval), and measure the effect with [retrieval evals](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) instead of guessing chunk sizes.

```python Parse with Document Intelligence
# pip install azure-ai-documentintelligence azure-identity
from azure.ai.documentintelligence import DocumentIntelligenceClient
from azure.ai.documentintelligence.models import AnalyzeDocumentRequest, DocumentContentFormat
from azure.identity import DefaultAzureCredential

client = DocumentIntelligenceClient("https://<resource>.cognitiveservices.azure.com", DefaultAzureCredential())
with open("policy.pdf", "rb") as f:
    poller = client.begin_analyze_document(
        "prebuilt-layout", body=f, output_content_format=DocumentContentFormat.MARKDOWN)
markdown = poller.result().content          # headings as '#', tables as Markdown tables, works on scans too
```

```python Structure-aware chunking
import re

def chunk_markdown(md: str, source: str, max_chars: int = 2500, overlap: int = 200):
    """Split on headings, keep the heading path, then pack paragraphs up to max_chars."""
    path, chunks = [], []
    for block in re.split(r"(?m)^(?=#{1,4} )", md):
        m = re.match(r"(#{1,4}) (.+)", block)
        if m:
            level = len(m.group(1))
            path = path[: level - 1] + [m.group(2).strip()]
        header = " > ".join(path)
        buf = ""
        for para in re.split(r"\n\s*\n", block):
            if len(buf) + len(para) > max_chars and buf:
                chunks.append({"text": f"{header}\n\n{buf.strip()}", "section": header, "source": source})
                buf = buf[-overlap:]                     # small overlap keeps context across the cut
            buf += para + "\n\n"
        if buf.strip():
            chunks.append({"text": f"{header}\n\n{buf.strip()}", "section": header, "source": source})
    return chunks
```

## Incremental ingestion and index freshness
@level intermediate
@tags rag, ingestion, freshness, delta-sync, indexing

A RAG index is a copy of the source systems, and copies go stale. Users lose trust the first time the assistant quotes a policy that was changed last week, or returns a document that was deleted. Production pipelines run **incrementally**:

- **Detect changes** with the source's delta mechanism (Microsoft Graph delta queries, `lastModified` filters, change feeds, webhooks) instead of re-reading everything.
- **Hash content** so a metadata-only change doesn't trigger re-embedding (embeddings cost money).
- **Upsert by stable ids** (`docId#chunkNo`) and **delete** chunks for removed documents, plus leftover chunks when a document shrinks.
- **Re-sync permissions** separately and more often than content: an ACL change must take effect in minutes, not at the next nightly run.
- **Track lag** (source change to searchable) as a metric and alert on it.

```mermaid
flowchart LR
    S[Source change feed / delta query] --> D{Change type}
    D -->|new or edited| H{Content hash changed?}
    H -->|yes| R[Parse, chunk, embed, upsert]
    H -->|no| A[Update metadata + ACLs only]
    D -->|deleted| X[Delete all chunks for doc]
    R --> I[(Search index)]
    A --> I
    X --> I
```

```python
import hashlib

def sync(changes, index, state):
    """changes: [{'id', 'op', 'content', 'acl', 'modified'}] from a delta query; state: docId -> {hash, n_chunks}."""
    for ch in changes:
        doc_id = ch["id"]
        if ch["op"] == "deleted":
            index.delete([f"{doc_id}#{i}" for i in range(state.pop(doc_id, {}).get("n_chunks", 0))])
            continue
        digest = hashlib.sha256(ch["content"].encode()).hexdigest()
        old = state.get(doc_id, {})
        if old.get("hash") == digest:                    # content unchanged: cheap ACL / metadata update
            index.merge([{"id": f"{doc_id}#{i}", "acl": ch["acl"]} for i in range(old["n_chunks"])])
            continue
        chunks = chunk_markdown(ch["content"], source=doc_id)
        index.upsert([{"id": f"{doc_id}#{i}", "acl": ch["acl"], **c} for i, c in enumerate(chunks)])  # embed in upsert
        stale = range(len(chunks), old.get("n_chunks", 0))   # document got shorter: remove the tail
        if stale:
            index.delete([f"{doc_id}#{i}" for i in stale])
        state[doc_id] = {"hash": digest, "n_chunks": len(chunks)}

# Try it: paste chunk_markdown from the previous entry above this, then use the in-memory index from fakes.py
from fakes import DictIndex
index, state = DictIndex(), {}
sync([{"id": "leave-policy", "op": "upsert", "content": "# Leave\n\n25 days per year.", "acl": ["all-staff"]}], index, state)
sync([{"id": "leave-policy", "op": "upsert", "content": "# Leave\n\n25 days per year.", "acl": ["hr-only"]}], index, state)   # same text: ACL-only update
print(index.docs["leave-policy#0"]["acl"], state["leave-policy"]["n_chunks"])   # => ['hr-only'] 1
sync([{"id": "leave-policy", "op": "deleted"}], index, state)
print(index.docs)                                                               # => {}
```


## RAG architecture end to end
@level intermediate
@tags rag, retrieval, chunking, reranking, architecture

**Retrieval-Augmented Generation** answers questions using your documents: retrieve relevant passages, then generate an answer grounded in them. Quality is decided far more by the **retrieval** half than by the model. The pipeline:

```mermaid
flowchart LR
    S[Sources: wiki, runbooks, PDFs, tickets] --> X[Extract text + metadata] --> C[Chunk 300-800 tokens<br/>keep headings] --> E[Embed chunks] --> I[(Index: vectors +<br/>keywords + metadata)]
```
*Ingestion (offline, repeatable)*

```mermaid
flowchart LR
    Q[Question] --> RW[Rewrite query] --> H[Hybrid search<br/>+ filters] --> RR[Rerank<br/>50 to 5] --> P[Prompt with<br/>sources] --> L[LLM] --> A[Answer +<br/>citations]
    I[(Index)] --> H
```
*Query (online)*

The levers that matter most:

| Lever | Guidance |
|---|---|
| **Chunking** | Split on structure (headings, sections), keep chunks self-contained, prepend the doc title/heading path |
| **Metadata** | Store source, date, product, access level; filter by them (and enforce permissions!) |
| **Hybrid search** | Vectors catch meaning, keywords catch exact terms (error codes, resource names); combine both |
| **Reranking** | A cross-encoder/semantic reranker reorders candidates much more accurately than raw similarity |
| **Query rewriting** | Turn chatty follow-ups ("what about prod?") into standalone queries |
| **Evaluation** | Measure retrieval (did the right chunk appear in top-k?) separately from answer quality |

```python
def chunk_markdown(doc: str, title: str, max_chars: int = 2500) -> list[dict]:
    """Split on headings, keep the heading path for context."""
    chunks, path, buf = [], [title], []
    def flush():
        if buf:
            chunks.append({"text": f"{' > '.join(path)}\n\n" + "\n".join(buf).strip(), "path": list(path)})
            buf.clear()
    for line in doc.splitlines():
        if line.startswith("#"):
            flush()
            level = len(line) - len(line.lstrip("#"))
            path[:] = path[:level] + [line.lstrip("# ").strip()]
        else:
            buf.append(line)
            if sum(len(b) for b in buf) > max_chars:
                flush()
    flush()
    return chunks

def rewrite_query(history: list[dict], question: str) -> str:
    r = client.chat.completions.create(model="gpt-4o-mini", temperature=0, messages=history[-6:] + [
        {"role": "user", "content": f"Rewrite as a standalone search query, no explanation: {question}"}])
    return r.choices[0].message.content
```

## Advanced retrieval techniques
@level advanced
@tags rag, hybrid-search, reranking, hyde, multi-query, graphrag, retrieval

When basic vector search misses the right chunk, the fix is almost always in retrieval, not in the prompt. These techniques stack; add them one at a time and keep the ones your [retrieval evals](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) prove useful.

| Technique | Problem it fixes | How |
|---|---|---|
| **Hybrid search** | Vectors miss exact terms (error codes, product names, ids) | Run keyword (BM25) and vector search, merge with Reciprocal Rank Fusion |
| **Reranking** | The right chunk is in the top 50 but not the top 5 | A cross-encoder (semantic ranker, Cohere rerank) re-scores the top 50 against the question |
| **Query rewriting** | Follow-ups like "what about prod?" have no meaning alone | An LLM turns the chat into a standalone query first |
| **Multi-query** | One phrasing misses documents written differently | Generate 3 to 5 paraphrases, search each, fuse results |
| **HyDE** | Short questions don't look like long answers in vector space | Generate a hypothetical answer, embed *that*, search with it |
| **Parent-child (small-to-big)** | Small chunks match well but lack context | Search small chunks, return their parent section to the model |
| **Contextual chunks** | A chunk says "it increased 5%" but not *what* | Prepend a one-line LLM summary of where the chunk sits in its document before embedding |
| **Metadata filters** | Results from the wrong product, region or year | Extract filters from the question and apply them in the search |
| **GraphRAG** | "What are the main themes across all reports?" needs the whole corpus | Build an entity graph + community summaries; query summaries for global questions |

```mermaid
flowchart LR
    Q[Chat history + question] --> RW[Rewrite to standalone query]
    RW --> MQ[Multi-query / HyDE]
    MQ --> K[Keyword search]
    MQ --> V[Vector search]
    K --> F[RRF fusion]
    V --> F
    F --> RR[Rerank top 50]
    RR --> P[Expand to parent sections]
    P --> L[Top 5 to the LLM]
```

```python Hybrid search with RRF
def rrf(result_lists: list[list[str]], k: int = 60) -> list[str]:
    """Reciprocal Rank Fusion: robust way to merge rankings from different retrievers."""
    scores: dict[str, float] = {}
    for results in result_lists:
        for rank, doc_id in enumerate(results):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank + 1)
    return sorted(scores, key=scores.get, reverse=True)

def hybrid(question, bm25_search, vector_search, top=50):
    return rrf([bm25_search(question, top), vector_search(question, top)])[:top]
```

```python Rewrite, multi-query and HyDE
def standalone_query(llm, history: list[dict], question: str) -> str:
    convo = "\n".join(f'{m["role"]}: {m["content"]}' for m in history[-6:])
    return llm(f"Rewrite the last question as a standalone search query.\n{convo}\nuser: {question}\nQuery:")

def multi_query(llm, query: str, n: int = 3) -> list[str]:
    out = llm(f"Write {n} different search queries that would find documents answering: {query}\nOne per line.")
    return [query, *[l.strip("- ").strip() for l in out.splitlines() if l.strip()][:n]]

def hyde_vector(llm, embed, query: str):
    fake_answer = llm(f"Write a short, plausible passage that answers: {query}")
    return embed(fake_answer)             # search with the answer's embedding, not the question's

def retrieve(llm, embed, history, question, bm25, vec, rerank):
    q = standalone_query(llm, history, question)
    lists = []
    for sub in multi_query(llm, q):
        lists += [bm25(sub, 30), vec(embed(sub), 30)]
    lists.append(vec(hyde_vector(llm, embed, q), 30))
    candidates = rrf(lists)[:50]
    return rerank(q, candidates)[:5]       # cross-encoder / semantic ranker decides the final order
```

```python Parent-child retrieval
# Index small chunks for precise matching, but give the model the surrounding section.
def small_to_big(vec_search, parents: dict[str, str], query_vector, k=5):
    hits = vec_search(query_vector, top=20)                 # each hit carries parent_id
    seen, context = set(), []
    for h in hits:
        if h["parent_id"] not in seen:
            seen.add(h["parent_id"])
            context.append(parents[h["parent_id"]])           # full section text
        if len(context) == k:
            break
    return context
```


## Evaluating RAG: retrieval vs generation
@level advanced
@tags rag, evaluation, recall, groundedness, metrics

When a RAG answer is wrong, you need to know **which half failed**. Evaluate them separately:

| Stage | Metric | Question |
|---|---|---|
| Retrieval | **Recall@k / hit rate** | Did the chunk containing the answer appear in the top k? |
| Retrieval | **MRR** | How high did the right chunk rank? |
| Generation | **Groundedness / faithfulness** | Is every claim supported by retrieved text? |
| Generation | **Relevance / completeness** | Does it answer the question that was asked? |
| End to end | **Correctness** vs a reference answer | Is it right? |

If recall is low, fix chunking, hybrid search or reranking; no prompt will save it. If recall is high but answers are wrong, fix the prompt, citations or model.

```python
def recall_at_k(dataset: list[dict], search, k: int = 5) -> float:
    """dataset items: {"question": str, "relevant_ids": set[str]}"""
    hits = 0
    for item in dataset:
        ids = {d["id"] for d in search(item["question"], top=k)}
        hits += bool(ids & item["relevant_ids"])
    return hits / len(dataset)

def mrr(dataset: list[dict], search, k: int = 10) -> float:
    total = 0.0
    for item in dataset:
        for rank, d in enumerate(search(item["question"], top=k), start=1):
            if d["id"] in item["relevant_ids"]:
                total += 1 / rank
                break
    return total / len(dataset)
```


# Cost, latency and model choice

## Prompt caching
@level intermediate
@tags caching, prompt-caching, cost, latency

Providers cache the **processed prefix** of a prompt. When a new request starts with the same tokens (system prompt, tool definitions, long documents), that part is cheaper and faster. Azure OpenAI applies it automatically for prompts over ~1,024 tokens; some providers need explicit cache markers.

To benefit, **order your context from most stable to most volatile** and never put timestamps or request IDs at the start.

```mermaid
flowchart LR
    subgraph Good["Cache-friendly order"]
      direction LR
      g1[System prompt] --> g2[Tool schemas] --> g3[Reference docs] --> g4[History] --> g5[New question]
    end
    subgraph Bad["Cache-hostile order"]
      direction LR
      b1["'Current time: 10:42:07'"] --> b2[System prompt] --> b3[Tools] --> b4[Question]
    end
```

```python
SYSTEM = open("prompts/ops_agent_system.md").read()      # stable, large -> cached
TOOLS = [{"type": "function", "function": {                # stable -> cached (keep tool schemas identical between calls)
    "name": "get_pod_status", "description": "Ready/total replicas for an app label in a namespace.",
    "parameters": {"type": "object", "properties": {"namespace": {"type": "string"}, "app": {"type": "string"}},
                   "required": ["namespace", "app"]}}}]

def ask(history: list[dict], question: str, now: str):
    messages = [{"role": "system", "content": SYSTEM}] + history + [
        {"role": "user", "content": f"(time: {now})\n{question}"}]        # volatile bits LAST
    r = client.chat.completions.create(model="gpt-4o-mini", messages=messages, tools=TOOLS)
    cached = getattr(r.usage.prompt_tokens_details, "cached_tokens", 0)
    print(f"input={r.usage.prompt_tokens} cached={cached}")
    return r

ask([], "Is checkout healthy in prod?", "2026-11-30T10:00Z")
ask([], "And in staging?", "2026-11-30T10:01Z")    # 2nd call: the long system prompt + tools prefix is cached
```

## Semantic caching
@level intermediate
@tags caching, semantic-cache, cost, latency, embeddings

[Prompt caching](#/t/ai-foundations/prompt-caching) reuses the *prefix* of a request inside the model provider. A **semantic cache** sits in front of the model and returns a *stored answer* when a new question means the same as one already answered ("how many vacation days do I get?" vs "what's my annual leave allowance?"). It cuts cost and latency to near zero for repeated questions, which are common in support and HR assistants.

How it works: embed the question, search the cache for the nearest previous question, and return its answer if similarity is above a threshold; otherwise call the model and store the result.

```mermaid
flowchart LR
    Q[User question] --> E[Embed question]
    E --> S{Similar cached question?<br/>cosine >= 0.92}
    S -->|hit| A[Return cached answer]
    S -->|miss| L[Call RAG + LLM]
    L --> W[Store question vector + answer + TTL]
    W --> A2[Return fresh answer]
```

Rules that keep it safe:

- **Partition by permission scope** (tenant, user group) so one user never gets an answer built from documents another user can see.
- **Expire entries** (TTL) and invalidate when the underlying documents change ([incremental ingestion](#/t/ai-foundations/incremental-ingestion-and-index-freshness) can emit those events).
- **Tune the threshold on real data**: too low returns wrong answers for different questions; only cache answers that were grounded and not thumbs-down.
- Don't cache personalised or time-sensitive questions ("what's the status of my ticket?").

Azure API Management offers this as a policy (`azure-openai-semantic-cache-lookup` / `-store`) backed by Redis; see the [AI gateway entry](#/t/azure-ai-foundry/ai-gateway-with-api-management).

```python
import numpy as np, time

class SemanticCache:
    def __init__(self, embed, threshold=0.92, ttl_s=24 * 3600):
        self.embed, self.threshold, self.ttl = embed, threshold, ttl_s
        self.rows = []                               # (scope, unit_vector, answer, expires); use a vector DB in prod

    def get(self, question: str, scope: str):
        v = self._unit(self.embed(question))
        now = time.time()
        best = max(((float(v @ r[1]), r) for r in self.rows if r[0] == scope and r[3] > now),
                   default=(0.0, None), key=lambda x: x[0])
        return best[1][2] if best[0] >= self.threshold else None

    def put(self, question: str, scope: str, answer: str):
        self.rows.append((scope, self._unit(self.embed(question)), answer, time.time() + self.ttl))

    @staticmethod
    def _unit(x):
        x = np.asarray(x, dtype=np.float32)
        return x / np.linalg.norm(x)

def answer(question, user, cache, rag):
    scope = user.permission_scope                    # e.g. hash of the user's group ids
    if (hit := cache.get(question, scope)) is not None:
        return hit
    result = rag(question, user)
    if result.grounded:                              # only cache answers that passed the grounding check
        cache.put(question, scope, result.text)
    return result.text
```

## Latency engineering
@level intermediate
@tags latency, streaming, parallel, performance, ux

Users feel latency more than anything else. Where time goes in an LLM app: network + queueing, **input processing**, and **output generation** (roughly linear in output tokens). Techniques:

| Technique | Effect |
|---|---|
| **Stream** responses | First words in < 1s even if the full answer takes 10s |
| **Ask for shorter output** | Output tokens dominate generation time |
| **Smaller/faster model** for simple steps | Routing, classification, extraction rarely need the biggest model |
| **Parallelize** independent calls and tool calls | Wall time = slowest call, not the sum |
| **Cache** prompts and results | Skip repeated work |
| **Fewer round trips** | Combine steps when quality allows; every agent step is another full call |

```python
import asyncio, time

async def timed(coro, label):
    t = time.perf_counter(); r = await coro
    print(f"{label}: {time.perf_counter() - t:.2f}s"); return r

# Stand-ins for three independent lookups (an API call, a Git query, a search)
async def fetch_logs(run_id: int):           await asyncio.sleep(0.8); return f"logs for {run_id}"
async def fetch_recent_commits(run_id: int): await asyncio.sleep(0.5); return ["a1b2c3 bump terraform"]
async def search_incidents(run_id: int):     await asyncio.sleep(0.6); return ["INC-204 state lock"]

async def gather_context(run_id: int):
    # Independent lookups in parallel instead of one after another
    logs, changes, incidents = await asyncio.gather(
        timed(fetch_logs(run_id), "logs"),
        timed(fetch_recent_commits(run_id), "commits"),
        timed(search_incidents(run_id), "incidents"))
    return logs, changes, incidents

start = time.perf_counter()
asyncio.run(gather_context(1832))
print(f"total: {time.perf_counter() - start:.2f}s")
# => commits: 0.50s / incidents: 0.60s / logs: 0.80s
# => total: 0.80s     (the slowest call, not the 1.90s sum)
```

```python Streaming: measure time to first token
import time

start = time.perf_counter()
first = None
stream = client.chat.completions.create(model="gpt-4o-mini", stream=True,
    messages=[{"role": "user", "content": "Explain a Kubernetes readiness probe in 120 words."}])
for chunk in stream:
    if chunk.choices and chunk.choices[0].delta.content:
        first = first or time.perf_counter() - start        # time to first token: what the user feels
        print(chunk.choices[0].delta.content, end="", flush=True)
print(f"\nfirst token after {first:.2f}s, full answer after {time.perf_counter() - start:.2f}s")
```

## Choosing models and controlling cost
@level intermediate
@tags model-choice, cost, routing, finops, slm

There is no single best model. Choose per step, using evals to confirm a cheaper model is good enough. A cost-aware architecture typically combines:

```mermaid
flowchart LR
    Q[Request] --> R{Router<br/>small model or rules}
    R -->|simple / FAQ| S["Small model (mini / SLM)<br/>cheap, fast"]
    R -->|needs tools| M["Mid model<br/>tool calling"]
    R -->|hard reasoning| L["Reasoning model<br/>expensive, used sparingly"]
    S & M & L --> C[(Response cache)]
```

| Lever | Typical saving |
|---|---|
| Route easy requests to small models | Large (often most traffic is easy) |
| Trim context (RAG top-k, compaction, concise tool output) | Large on long conversations |
| Prompt caching | Significant on repeated prefixes |
| Batch API for offline jobs | Lower price for non-interactive work |
| Cap `max_tokens`, ask for concise output | Moderate |
| Cache final answers for repeated questions | Large for FAQ-style traffic |

```python
from dataclasses import dataclass

@dataclass
class Usage:
    model: str
    input_tokens: int
    output_tokens: int

PRICES = {  # USD per 1M tokens (illustrative: check current Azure pricing)
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4o": (2.50, 10.00),
}

class CostMeter:
    def __init__(self, budget_usd: float):
        self.budget, self.spent = budget_usd, 0.0
    def add(self, u: Usage) -> None:
        pin, pout = PRICES[u.model]
        self.spent += u.input_tokens / 1e6 * pin + u.output_tokens / 1e6 * pout
        if self.spent > self.budget:
            raise RuntimeError(f"Budget exceeded: ${self.spent:.3f} > ${self.budget}")

meter = CostMeter(budget_usd=0.05)
meter.add(Usage("gpt-4o-mini", input_tokens=50_000, output_tokens=2_000))    # one agent step with a big context
print(f"${meter.spent:.4f}")                                                  # => $0.0087
try:
    meter.add(Usage("gpt-4o", input_tokens=50_000, output_tokens=2_000))     # same step on the larger model: ~17x the price
except RuntimeError as e:
    print(e)                                                                  # => Budget exceeded: $0.154 > $0.05
```

# Fine-tuning and model adaptation


## Fine-tuning vs RAG vs prompting
@level advanced
@tags fine-tuning, rag, prompting, decision

Three ways to adapt a model, often confused:

| Approach | Changes | Use when | Not for |
|---|---|---|---|
| **Prompting** (+ few-shot) | The instructions | Always start here | Large knowledge bases |
| **RAG** | The knowledge available per call | Facts that change, private docs, citations needed | Teaching style or format alone |
| **Fine-tuning** | The model's weights / behaviour | Consistent format/style/tone, narrow classification at scale, distilling a big model into a small one | Adding fresh facts (they go stale, and it can't cite) |

```mermaid
flowchart TD
    A[Quality problem] --> B{Missing knowledge?}
    B -->|yes| R[RAG / tools]
    B -->|no| C{Instructions unclear or inconsistent?}
    C -->|yes| P[Improve prompt + examples]
    C -->|no| D{Need same behaviour cheaper/faster at scale?}
    D -->|yes| F[Fine-tune / distill a smaller model]
    D -->|no| E[Try a stronger model, then evaluate]
```

```jsonl train.jsonl (chat fine-tuning format, one example per line)
{"messages":[{"role":"system","content":"Classify pipeline failures."},{"role":"user","content":"Error acquiring the state lock"},{"role":"assistant","content":"infra"}]}
{"messages":[{"role":"system","content":"Classify pipeline failures."},{"role":"user","content":"AADSTS700024 client assertion"},{"role":"assistant","content":"auth"}]}
```

## Fine-tuning: how it works and when it pays off
@level advanced
@tags fine-tuning, sft, lora, dpo, distillation, concepts

Fine-tuning continues training a model on your examples so the *behaviour* you want becomes the default, without long prompts. It changes **how** the model responds (format, tone, decision boundaries, tool-call style), not **what it knows** (use [RAG](#/t/ai-foundations/rag-architecture-end-to-end) for facts; see [Fine-tuning vs RAG vs prompting](#/t/ai-foundations/fine-tuning-vs-rag-vs-prompting) for the decision).

The main methods:

| Method | Training data | What it teaches | Typical use |
|---|---|---|---|
| **SFT** (supervised fine-tuning) | Prompt + ideal response | "Answer like this" | Fixed output format, classification, house style |
| **LoRA / PEFT** | Same as SFT | Same, but trains small adapter matrices (~0.1-1% of weights) | Open models on one GPU; many adapters per base model |
| **DPO** (preference optimization) | Prompt + preferred + rejected response | "Prefer this over that" | Tone, helpfulness, learning from [user feedback](#/t/agent-engineering/learning-from-feedback-prompts-retrieval-and-preference-data) |
| **RFT** (reinforcement fine-tuning) | Prompt + a grader that scores answers | Reasoning toward checkable answers | Domain reasoning where correctness is gradable |
| **Distillation** | Big model's outputs on your traffic | Copy a big model's behaviour into a small, cheap one | Cut cost and latency at scale |

```mermaid
flowchart LR
    B[Base model] --> S[SFT on curated examples]
    S --> D[DPO on preference pairs]
    D --> E{Beats base + prompt<br/>on held-out evals?}
    E -->|yes| DEP[Deploy behind a flag]
    E -->|no| FIX[Fix data, not hyperparameters]
    FIX --> S
```

**When it pays off**: you've already pushed prompting and RAG, you have hundreds to thousands of high-quality examples, the task is narrow and stable, and you run it at enough volume that a smaller fine-tuned model saves real money or latency. **When it doesn't**: knowledge that changes, tasks you can't evaluate, or "the model isn't smart enough" (try a stronger model first).

**Costs to remember**: training cost, hosting cost (fine-tuned deployments often bill per hour while deployed), and the ongoing cost of re-tuning when the base model is retired.

```python Minimal mental model of LoRA
import numpy as np

d, r = 4096, 16                    # hidden size, LoRA rank
W = np.random.randn(d, d)          # frozen pretrained weight: 16.7M params
A = np.random.randn(r, d) * 0.01   # trainable: r x d
B = np.zeros((d, r))               # trainable: d x r, starts at zero so training starts from the base model
alpha = 32

def lora_forward(x):
    return x @ W.T + (alpha / r) * (x @ A.T @ B.T)   # base output + low-rank correction

print(f"trainable {A.size + B.size:,} vs full {W.size:,} ({(A.size + B.size) / W.size:.2%})")
# trainable 131,072 vs full 16,777,216 (0.78%)
```

## Preparing fine-tuning data
@level advanced
@tags fine-tuning, data, jsonl, validation, dataset

Data quality decides the result far more than hyperparameters. Rules that hold across providers:

- **Start small and clean**: 50 to 100 excellent examples show whether it works; 500 to 5,000 is typical for production. Ten noisy examples hurt more than ten good ones help.
- **Match production exactly**: same system prompt, same input shape, same tool definitions the model will see when deployed.
- **Cover the distribution**: include edge cases, refusals and "I don't know" cases in realistic proportions, or the model forgets how to do them.
- **Hold out a test set** (10 to 20%) that is never trained on, and **deduplicate** across splits so the test isn't leaking.
- **Source**: SME-written answers, corrected production outputs (from [feedback triage](#/t/agent-engineering/closing-the-loop-from-feedback-to-evals-and-fixes)), or filtered outputs of a stronger model (distillation).

```jsonl SFT format (chat)
{"messages":[{"role":"system","content":"Classify the pipeline failure. Reply with one label: infra, auth, test, code, config."},{"role":"user","content":"Error acquiring the state lock: ConditionalCheckFailedException"},{"role":"assistant","content":"infra"}]}
{"messages":[{"role":"system","content":"Classify the pipeline failure. Reply with one label: infra, auth, test, code, config."},{"role":"user","content":"AADSTS700024: Client assertion is not within its valid time range"},{"role":"assistant","content":"auth"}]}
```

```jsonl DPO format (preference pairs)
{"input":{"messages":[{"role":"user","content":"Why did my deploy fail?"}]},"preferred_output":[{"role":"assistant","content":"The AKS deploy step failed because the image tag `api:4512` doesn't exist in ACR. Re-run the build stage or fix the tag variable."}],"non_preferred_output":[{"role":"assistant","content":"Deployments can fail for many reasons, such as network issues or configuration problems."}]}
```

```python Validate and split before uploading
import json, random, hashlib, collections

def load(path):
    rows = [json.loads(l) for l in open(path, encoding="utf-8") if l.strip()]
    for i, r in enumerate(rows):
        msgs = r["messages"]
        assert msgs[-1]["role"] == "assistant", f"row {i}: last message must be the assistant answer"
        assert all(m.get("content") for m in msgs), f"row {i}: empty content"
    return rows

def key(r):  # dedupe on the user input, so near-identical prompts can't sit in both train and test
    return hashlib.sha1(r["messages"][-2]["content"].strip().lower().encode()).hexdigest()

rows = list({key(r): r for r in load("all.jsonl")}.values())
random.seed(7); random.shuffle(rows)
cut = int(len(rows) * 0.85)
for name, part in [("train.jsonl", rows[:cut]), ("test.jsonl", rows[cut:])]:
    with open(name, "w", encoding="utf-8") as f:
        f.writelines(json.dumps(r, ensure_ascii=False) + "\n" for r in part)

labels = collections.Counter(r["messages"][-1]["content"] for r in rows)
print(len(rows), "examples; label balance:", labels.most_common())   # check nothing is starved
```

## Fine-tuning on Azure AI Foundry
@level advanced
@tags fine-tuning, azure-openai, foundry, deployment, dpo

Azure OpenAI in Foundry supports **SFT**, **DPO** and **RFT** on selected models (for example `gpt-4.1-mini`, `gpt-4o-mini`; check the current model list for your region). The flow: upload JSONL files, create a job, watch training and validation loss, then **deploy** the resulting model like any other deployment and [evaluate it](#/t/ai-foundations/evaluating-and-deploying-fine-tuned-models) against the base model.

```mermaid
flowchart LR
    U[Upload train + validation JSONL] --> J[Create fine-tuning job]
    J --> M[Monitor loss + events]
    M --> C[Fine-tuned model id<br/>ft:gpt-4.1-mini:...]
    C --> DEP[Create deployment]
    DEP --> EV[Eval vs base on test set]
```

```python Create and run the job
# pip install openai azure-identity
import time
from openai import AzureOpenAI
from azure.identity import DefaultAzureCredential, get_bearer_token_provider

client = AzureOpenAI(
    azure_endpoint="https://<resource>.openai.azure.com",
    azure_ad_token_provider=get_bearer_token_provider(DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default"),
    api_version="2025-04-01-preview",
)
train = client.files.create(file=open("train.jsonl", "rb"), purpose="fine-tune")
valid = client.files.create(file=open("test.jsonl", "rb"), purpose="fine-tune")

job = client.fine_tuning.jobs.create(
    model="gpt-4.1-mini-2025-04-14",
    training_file=train.id, validation_file=valid.id,
    suffix="pipeline-triage",                       # shows up in the model name
    hyperparameters={"n_epochs": 3},                 # start with defaults; change data before knobs
)
while (job := client.fine_tuning.jobs.retrieve(job.id)).status not in ("succeeded", "failed", "cancelled"):
    time.sleep(60)
    for ev in client.fine_tuning.jobs.list_events(job.id, limit=3).data:
        print(ev.message)                           # step, train loss, valid loss
print(job.status, job.fine_tuned_model)
```

```python DPO job
job = client.fine_tuning.jobs.create(
    model="gpt-4.1-mini-2025-04-14",
    training_file=client.files.create(file=open("prefs.jsonl", "rb"), purpose="fine-tune").id,
    method={"type": "dpo", "dpo": {"hyperparameters": {"beta": 0.1}}},   # beta: how far to move from the base
    suffix="support-tone",
)
```

```bash Deploy the fine-tuned model
az cognitiveservices account deployment create \
  --resource-group rg-ai --name my-openai \
  --deployment-name triage-ft-v1 \
  --model-name "ft:gpt-4.1-mini-2025-04-14:my-org:pipeline-triage:abc123" \
  --model-version 1 --model-format OpenAI \
  --sku-name Standard --sku-capacity 1
# Then call it like any deployment: client.chat.completions.create(model="triage-ft-v1", ...)
```

## Fine-tuning open models with LoRA
@level advanced
@tags fine-tuning, lora, peft, trl, hugging-face, open-models

For open-weight models (Llama, Qwen, Phi, Mistral) use Hugging Face **TRL** with **PEFT/LoRA**. LoRA freezes the base model and trains small adapters, so a 7B model fits on one 24 to 80 GB GPU (QLoRA loads the base in 4-bit to go smaller). You can run this on Azure ML or Foundry managed compute, then serve the merged model with vLLM or a managed endpoint.

Key knobs: **rank `r`** (8 to 64; higher = more capacity), **learning rate** (around 1e-4 to 2e-4 for LoRA), **epochs** (1 to 3; more usually overfits), and **max sequence length** (fit your real inputs).

```python train_lora.py
# pip install trl peft transformers datasets accelerate
from datasets import load_dataset
from peft import LoraConfig
from trl import SFTConfig, SFTTrainer

data = load_dataset("json", data_files={"train": "train.jsonl", "test": "test.jsonl"})  # 'messages' format

trainer = SFTTrainer(
    model="Qwen/Qwen2.5-1.5B-Instruct",
    train_dataset=data["train"],
    eval_dataset=data["test"],
    peft_config=LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05,
                           target_modules="all-linear", task_type="CAUSAL_LM"),
    args=SFTConfig(
        output_dir="out/triage-lora",
        num_train_epochs=2, learning_rate=2e-4,
        per_device_train_batch_size=4, gradient_accumulation_steps=4,
        eval_strategy="epoch", logging_steps=10,
        bf16=True, max_length=1024,
    ),
)
trainer.train()
trainer.save_model("out/triage-lora")            # saves only the adapter (a few MB)
```

```python Load, merge and generate
from peft import AutoPeftModelForCausalLM
from transformers import AutoTokenizer

model = AutoPeftModelForCausalLM.from_pretrained("out/triage-lora", torch_dtype="auto", device_map="auto")
tok = AutoTokenizer.from_pretrained("Qwen/Qwen2.5-1.5B-Instruct")
merged = model.merge_and_unload()                 # bake the adapter into the weights for serving
merged.save_pretrained("out/triage-merged"); tok.save_pretrained("out/triage-merged")

msgs = [{"role": "system", "content": "Classify the pipeline failure. Reply with one label: infra, auth, test, code, config."},
        {"role": "user", "content": "terraform: Error acquiring the state lock"}]
ids = tok.apply_chat_template(msgs, add_generation_prompt=True, return_tensors="pt").to(merged.device)
print(tok.decode(merged.generate(ids, max_new_tokens=5)[0][ids.shape[1]:], skip_special_tokens=True))
```

## Evaluating and deploying fine-tuned models
@level advanced
@tags fine-tuning, evaluation, distillation, regression, deployment

A fine-tuned model is only better if it **beats the baseline on held-out data**: the base model with your best prompt (and RAG, if used). Compare on the task metric *and* on things fine-tuning can quietly break: refusals, safety, instruction following on inputs unlike the training set.

**Read the loss curves**: validation loss falling with training loss is healthy; validation loss rising while training loss keeps falling is overfitting (fewer epochs, more varied data).

**Distillation** is the most common production win: run a strong model on real traffic, keep only outputs that pass your judge or human review, fine-tune a small model on them, and route traffic to the small model once evals match.

```mermaid
flowchart LR
    T[Real traffic] --> BIG[Strong model answers]
    BIG --> J{Judge / review passes?}
    J -->|yes| DS[Distillation dataset]
    J -->|no| DROP[Discard]
    DS --> FT[Fine-tune small model]
    FT --> EV{Matches big model<br/>on held-out evals?}
    EV -->|yes| R[Route traffic via flag]
    EV -->|no| MORE[Collect more / better data]
```

Roll out behind a [feature flag](#/t/field-engineering/progressive-rollout-with-feature-flags), keep the base deployment as fallback, version the dataset with the model (`triage-ft-v3` = dataset v3), and schedule re-tuning before the base model's retirement date.

```python Compare base vs fine-tuned on the test set
import json
from statistics import mean

SYSTEM = "Classify the pipeline failure. Reply with one label: infra, auth, test, code, config."

def accuracy(client, deployment, rows, system=SYSTEM):
    hits = []
    for r in rows:
        user = r["messages"][-2]["content"]; gold = r["messages"][-1]["content"].strip()
        out = client.chat.completions.create(model=deployment, temperature=0,
              messages=[{"role": "system", "content": system}, {"role": "user", "content": user}])
        hits.append(out.choices[0].message.content.strip().lower() == gold)
    return mean(hits)

test = [json.loads(l) for l in open("test.jsonl")]
base_prompt = SYSTEM + "\nExamples:\nstate lock -> infra\nAADSTS error -> auth\nassert failed -> test"
results = {
    "base + few-shot (gpt-4.1-mini)": accuracy(client, "gpt-4.1-mini", test, system=base_prompt),
    "fine-tuned (triage-ft-v1)": accuracy(client, "triage-ft-v1", test),
}
for k, v in results.items():
    print(f"{k:34s} {v:.1%}")
# Ship only if the fine-tuned model wins by a margin that matters AND safety/refusal evals don't regress.
```
