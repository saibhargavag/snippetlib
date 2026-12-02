---
id: interview-playbook
title: Interview Playbook: FDE, TDL & AI SE
subtitle: How the interview loops work and how to prepare for each round: practical coding, AI system design, customer scenarios, debugging, behavioral and the take-home
icon: INT
color: #e11d48
order: 12
template: python-script
---
> **Before you start:** read **[Forward Deployed & AI Solutions Engineering](#/t/field-engineering)** first. Interviewers for these roles test whether you can *do that job*: build fast, design sensibly, and handle customers.

```mermaid
flowchart LR
    R[Recruiter screen] --> T[Technical screen<br/>practical coding]
    T --> O[Onsite / virtual loop]
    subgraph O[Interview loop]
      direction TB
      C[Practical coding / debugging]
      SD[AI system design]
      CS[Customer scenario / case]
      B[Behavioral + ownership]
      TH[Take-home or demo presentation]
    end
    O --> D[Debrief + decision]
```

# How the loops work

## What each role's loop emphasizes
@level beginner
@tags interview, loop, fde, tdl, solutions-engineer

The rounds look similar across companies; the **weighting** differs by role. Prepare in proportion.

| Round | FDE | TDL | AI Solutions Engineer |
|---|---|---|---|
| Practical coding (APIs, data wrangling, debugging) | ★★★ | ★ | ★★ |
| AI / system design | ★★★ | ★★ | ★★★ |
| Customer scenario / role-play | ★★ | ★★★ | ★★★ |
| Deployment / project planning case | ★ | ★★★ | ★ |
| Behavioral: ownership, ambiguity, conflict | ★★ | ★★★ | ★★ |
| Take-home / demo presentation | ★★ | ★ | ★★★ |

What interviewers are really scoring, in every round:

```mermaid
flowchart TB
    A[Can they build working things quickly?] --> S((Hire signal))
    B[Do they clarify before solving?] --> S
    C[Do they make trade-offs explicit?] --> S
    D[Can a customer trust them?] --> S
    E[Do they own outcomes end to end?] --> S
```

## A 6-week preparation plan
@level beginner
@tags interview, preparation, study-plan

A focused plan that maps to this library. Adjust weights to the role.

| Week | Focus | Practice |
|---|---|---|
| 1 | Python fluency: [APIs](#/t/python/http-and-rest-apis-with-retries), [JSON](#/t/python/files-paths-json-and-yaml), [async](#/t/python/asyncio-concurrent-i-o), [testing](#/t/python/testing-with-pytest) | 6 timed practical problems ([section 2 of this topic](#/t/interview-playbook/how-to-approach-a-practical-coding-round)) |
| 2 | AI foundations: [tokens](#/t/ai-foundations/tokens-and-the-context-window), [RAG](#/t/ai-foundations/rag-architecture-end-to-end), [tool calling](#/t/ai-foundations/how-tool-calling-works-under-the-hood), [evals](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) | Explain each concept out loud in 2 minutes |
| 3 | Agent engineering: [loop](#/t/agent-engineering/the-agent-loop), [tools](#/t/agent-engineering/designing-tools-for-agents), [guardrails](#/t/agent-engineering/layered-guardrails), [HITL](#/t/agent-engineering/human-in-the-loop-design), [tracing](#/t/agent-engineering/tracing-agents-with-opentelemetry) | Build a small agent with 3 tools + evals |
| 4 | System design: [4 AI designs end to end](#/t/interview-playbook/a-framework-for-ai-system-design-interviews) | Whiteboard each in 40 min, record yourself |
| 5 | Customer skills: [discovery](#/t/field-engineering/running-technical-discovery), [scoping](#/t/field-engineering/writing-success-criteria-and-a-poc-plan), [difficult conversations](#/t/field-engineering/handling-difficult-situations) | 3 role-plays with a friend |
| 6 | Stories + mock loops | 8 [STAR stories](#/t/interview-playbook/star-stories-for-customer-facing-engineering), 2 full mock loops |

```python
# Track practice like a backlog; review the weakest area every Sunday
practice = [
    {"area": "coding", "item": "rate-limited API client", "score": 3},
    {"area": "design", "item": "enterprise RAG assistant", "score": 2},
    {"area": "customer", "item": "discovery role-play", "score": 2},
    {"area": "behavioral", "item": "conflict story", "score": 4},
]
from collections import defaultdict
by_area = defaultdict(list)
for p in practice:
    by_area[p["area"]].append(p["score"])
print(min(by_area, key=lambda a: sum(by_area[a]) / len(by_area[a])), "needs the most work")
```

# Practical coding rounds
@template python-script, llm-python

## How to approach a practical coding round
@level beginner
@tags interview, coding, approach, communication

Practical rounds use realistic tasks (call an API, transform data, fix a bug) rather than puzzles. The approach matters as much as the code:

```mermaid
flowchart LR
    C[Clarify inputs, outputs, edge cases] --> P[Sketch the plan out loud] --> W[Write the simplest working version]
    W --> T[Test with examples + edge cases] --> I[Improve: errors, performance, structure]
    I --> X[Explain trade-offs and what you'd do with more time]
```

Habits that score well: talk while you think, write small functions, handle errors explicitly, test as you go, and say what you'd do in production ([retries](#/t/python/http-and-rest-apis-with-retries), [logging](#/t/python/logging-properly), [types](#/t/python/functions-type-hints-and-docstrings), [tests](#/t/python/testing-with-pytest)) even if you don't write it all.

## Problem: API client with pagination, retries and rate limits
@level intermediate
@tags interview, coding, api, pagination, retry, python

A classic FDE task: "Fetch all records from this paginated API, handle rate limits and transient errors, and return them." Show clean structure, backoff, and respect for `Retry-After`.

```python
import time, random
import requests

class ApiClient:
    def __init__(self, base_url: str, token: str, max_retries: int = 5, timeout: int = 15):
        self.base, self.max_retries, self.timeout = base_url.rstrip("/"), max_retries, timeout
        self.s = requests.Session()
        self.s.headers.update({"Authorization": f"Bearer {token}", "Accept": "application/json"})

    def _get(self, path: str, params: dict | None = None) -> dict:
        for attempt in range(self.max_retries + 1):
            try:
                r = self.s.get(f"{self.base}{path}", params=params, timeout=self.timeout)
            except (requests.ConnectionError, requests.Timeout):
                if attempt == self.max_retries: raise
                time.sleep(min(30, 2 ** attempt) + random.random()); continue
            if r.status_code == 429 or r.status_code >= 500:
                if attempt == self.max_retries: r.raise_for_status()
                wait = float(r.headers.get("Retry-After", min(30, 2 ** attempt)))
                time.sleep(wait + random.random()); continue
            r.raise_for_status()                     # 4xx other than 429: caller's bug, don't retry
            return r.json()
        raise RuntimeError("unreachable")

    def iter_all(self, path: str, page_size: int = 100):
        cursor = None
        while True:
            params = {"limit": page_size, **({"cursor": cursor} if cursor else {})}
            data = self._get(path, params)
            yield from data["items"]
            cursor = data.get("next_cursor")
            if not cursor:
                break

# Talking points: generator keeps memory flat; idempotent GETs are safe to retry;
# would add structured logging, metrics, and a circuit breaker in production.
```

## Problem: parse and summarize logs
@level intermediate
@tags interview, coding, parsing, logs, data

"Here's a log file. Find the top error types per service and the p95 latency per endpoint." Tests parsing robustness, data structures and clear output.

```python
import re, statistics
from collections import Counter, defaultdict

LINE = re.compile(r'(?P<ts>\S+) (?P<level>\w+) service=(?P<svc>\S+) path=(?P<path>\S+) '
                  r'status=(?P<status>\d{3}) latency_ms=(?P<lat>\d+)(?: error="(?P<err>[^"]*)")?')

def summarize(lines):
    errors = defaultdict(Counter)
    latencies = defaultdict(list)
    bad = 0
    for line in lines:
        m = LINE.match(line.strip())
        if not m:
            bad += 1; continue                       # be robust to malformed lines; count them
        latencies[m["path"]].append(int(m["lat"]))
        if m["err"]:
            errors[m["svc"]][m["err"]] += 1
    p95 = {p: (statistics.quantiles(v, n=100)[94] if len(v) >= 2 else v[0]) for p, v in latencies.items()}
    top_errors = {svc: c.most_common(3) for svc, c in errors.items()}
    return {"top_errors": top_errors, "p95_ms": p95, "malformed_lines": bad}

sample = [
    '2026-11-30T10:00:01Z ERROR service=api path=/orders status=500 latency_ms=812 error="db timeout"',
    '2026-11-30T10:00:02Z INFO service=api path=/orders status=200 latency_ms=95',
    'garbage line',
]
print(summarize(sample))
```

## Problem: build a minimal tool-calling agent
@level advanced
@tags interview, coding, agent, tool-calling, llm

Increasingly common for AI roles: "Build an agent that can answer questions using these two tools." Show the loop, schema validation, error handling and a step limit. Mention evals and guardrails even if time is short.

```python
import json

TOOLS = {
    "get_order": {"fn": lambda order_id: {"id": order_id, "status": "shipped", "eta": "2026-12-02"},
                  "schema": {"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]},
                  "description": "Look up an order by ID."},
    "refund_policy": {"fn": lambda: "Refunds within 30 days of delivery.",
                      "schema": {"type": "object", "properties": {}},
                      "description": "Return the refund policy text."},
}
SCHEMAS = [{"type": "function", "function": {"name": n, "description": t["description"], "parameters": t["schema"]}}
           for n, t in TOOLS.items()]

def run(question: str, max_steps: int = 6) -> str:
    msgs = [{"role": "system", "content": "Answer customer questions. Use tools; never invent order data."},
            {"role": "user", "content": question}]
    for _ in range(max_steps):
        msg = client.chat.completions.create(model="gpt-4o-mini", messages=msgs, tools=SCHEMAS).choices[0].message
        msgs.append(msg.model_dump(exclude_none=True))
        if not msg.tool_calls:
            return msg.content
        for call in msg.tool_calls:
            tool = TOOLS.get(call.function.name)
            try:
                result = tool["fn"](**json.loads(call.function.arguments or "{}")) if tool else "unknown tool"
            except Exception as e:
                result = f"ERROR: {e}"
            msgs.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result)})
    return "I couldn't complete this within the step limit; escalating to a human."

# Follow-ups to expect: "How would you test this?" (golden set + trajectory checks),
# "How do you stop it issuing refunds?" (no write tools / approval gate), "How do you trace it?" (OTel spans).
```

## Problem: debugging an unfamiliar codebase
@level intermediate
@tags interview, debugging, troubleshooting, method

Debugging rounds hand you a broken service or failing pipeline. Interviewers watch your **method**, not just the fix. Practise with the [Kubernetes troubleshooting flow](#/t/containers/troubleshooting-flow), [debugging a bad run in LangSmith](#/t/langchain/debugging-a-bad-run-in-langsmith) and [replay debugging from traces](#/t/agent-engineering/replay-debugging-from-traces).

```mermaid
flowchart TD
    R[Reproduce reliably] --> O[Observe: logs, error, recent changes]
    O --> H[Form 1-2 hypotheses]
    H --> T[Test the cheapest hypothesis first<br/>print, breakpoint, minimal input]
    T --> D{Confirmed?}
    D -->|no| H
    D -->|yes| F[Fix + add a test that fails without the fix]
    F --> E[Explain root cause and prevention]
```

```text Narrate like this
"Let me reproduce first... the test fails with KeyError 'items'. The API response is
logged just above; it's an error payload, not a list. So the bug is we don't check
the status code before parsing. Hypothesis: we're getting a 429. Checking the log...
yes, 429. Fix: raise_for_status plus retry with Retry-After. I'll add a test with a
mocked 429 followed by a 200 to lock it in."
```

# AI system design rounds
@template none

## A framework for AI system design interviews
@level intermediate
@tags interview, system-design, framework, ai

Use a consistent structure so you cover what interviewers look for in 40 minutes, and keep checking in with the interviewer.

```mermaid
flowchart LR
    R[1. Requirements<br/>users, use cases, scale, constraints] --> M[2. Success metrics<br/>quality, latency, cost, safety]
    M --> H[3. High-level design<br/>one diagram]
    H --> DD[4. Deep dives<br/>retrieval, agent loop, data, identity]
    DD --> E[5. Evaluation<br/>offline + online]
    E --> O[6. Operations<br/>scaling, monitoring, cost, failure modes]
    O --> T[7. Trade-offs + what next]
```

| Step | Time | Must mention |
|---|---|---|
| Requirements | 5 min | Who uses it, what data, how many users, latency target, compliance |
| Metrics | 3 min | How quality is measured, not just "accuracy" |
| High-level | 7 min | Components, data flow, identity, where models are called |
| Deep dives | 15 min | The 2 hardest parts (often retrieval quality and safety/permissions) |
| Evaluation | 4 min | [Golden set](#/t/agent-engineering/writing-an-eval-harness), [LLM judge calibration](#/t/agent-engineering/eval-driven-development-and-judge-calibration), [online signals](#/t/agent-engineering/online-evaluation-and-a-b-testing) |
| Operations | 4 min | [Cost per request](#/t/ai-foundations/choosing-models-and-controlling-cost), [scaling](#/t/field-engineering/load-testing-an-ai-endpoint), [quotas](#/t/azure-ai-foundry/deployment-types-quota-and-model-choice), [fallbacks](#/t/azure-ai-foundry/ai-gateway-with-api-management), [observability](#/t/agent-engineering/what-to-monitor-in-production) |
| Trade-offs | 2 min | What you'd simplify for v1 and add later |

## Design: enterprise knowledge assistant (RAG)
@level advanced
@tags interview, system-design, rag, enterprise

"Design an assistant that answers employee questions from 2 million internal documents across SharePoint and Confluence, respecting permissions."

```mermaid
flowchart LR
    SP[SharePoint /<br/>Confluence] --> CN[Connectors:<br/>delta sync + ACLs] --> PR[Parse, OCR,<br/>chunk by structure] --> EM[Embed<br/>in batches] --> IX[(Search index<br/>vectors + BM25 + ACLs)]
```
*Ingestion*

```mermaid
flowchart LR
    U[User via Teams] --> API[API validates<br/>Entra token] --> QR[Query<br/>rewrite] --> HS[Hybrid search<br/>filtered by groups] --> RR[Rerank<br/>50 to 5] --> GEN[LLM answer<br/>+ citations]
    IX[(Search index)] --> HS
    GEN -.-> EV[Evals, feedback,<br/>traces]
```
*Serving*

Key points to hit:

- **[Permissions](#/t/field-engineering/permission-aware-retrieval)**: ACLs captured at ingestion, filter by the user's groups at query time; re-sync ACL changes quickly.
- **[Freshness](#/t/ai-foundations/incremental-ingestion-and-index-freshness)**: incremental (delta) sync; track document versions; delete removed docs.
- **Quality**: [structure-aware chunking](#/t/ai-foundations/document-parsing-and-structure-aware-chunking), [hybrid + rerank](#/t/azure-ai-foundry/rag-with-azure-ai-search), [query rewriting for follow-ups](#/t/ai-foundations/rag-architecture-end-to-end), [citations, "I don't know"](#/t/ai-foundations/hallucination-why-it-happens-and-how-to-reduce-it).
- **Scale**: 2M docs ≈ tens of millions of chunks: batch embedding, index partitioning, cost estimate for embeddings.
- **Evaluation**: [retrieval recall@k](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) on a labeled set; groundedness and correctness by [calibrated judge](#/t/agent-engineering/eval-driven-development-and-judge-calibration); thumbs feedback.
- **Ops**: [cache frequent answers](#/t/ai-foundations/semantic-caching), [APIM quotas](#/t/azure-ai-foundry/ai-gateway-with-api-management), [p95 targets](#/t/field-engineering/load-testing-an-ai-endpoint), fallback model, dashboards for cost per answer.

## Design: an agent that takes actions in business systems
@level advanced
@tags interview, system-design, agents, actions, safety

"Design an agent that helps IT support engineers resolve tickets: it can read tickets and logs, search runbooks, and restart services or reset passwords."

```mermaid
flowchart TB
    T[Ticket created] --> TR[Triage agent<br/>classify, extract facts: quarantine untrusted text]
    TR --> INV[Investigator agent<br/>read-only tools: logs, monitoring, runbooks]
    INV --> PL[Proposed action plan]
    PL --> POL{Policy engine<br/>risk tier, environment, user role}
    POL -->|low risk| EX[Execute via scoped identity + audit log]
    POL -->|high risk| HU[Human approval card with impact + rollback]
    HU --> EX
    EX --> VER[Verify outcome] --> CL[Update ticket + learnings to memory]
```

Key points to hit:

- **Tool tiers**: read-only by default; writes are narrow, [idempotent, dry-run first](#/t/agent-engineering/idempotent-and-safe-side-effecting-tools), [approval-gated by risk](#/t/agent-engineering/tool-permissions-and-policy-enforcement).
- **Identity**: the agent has [its own identity with least privilege](#/t/azure-infra/rbac-role-assignments-and-managed-identities); act on behalf of the engineer where required.
- **[Injection](#/t/agent-engineering/prompt-injection-in-depth)**: ticket text is untrusted; extract structured fields with a tool-less model before the privileged agent sees it.
- **State & HITL**: [durable checkpoints](#/t/agent-engineering/scratchpads-and-state-checkpoints) so runs can [pause for approval and resume](#/t/langchain/human-in-the-loop-with-interrupt).
- **Evals**: [trajectory checks](#/t/agent-engineering/trajectory-evaluation) (no writes without approval, investigation before action), resolution rate, time to resolve.
- **Observability**: [one trace per ticket](#/t/agent-engineering/the-agent-trace-data-model) across agents; audit log for every action.

## Design: multi-tenant LLM gateway
@level advanced
@tags interview, system-design, gateway, multi-tenant, platform

"Many internal teams want to use LLMs. Design a shared platform that controls cost, security and reliability."

```mermaid
flowchart LR
    A1[Team A app] & A2[Team B agent] & A3[Team C batch job] --> GW[LLM gateway<br/>auth · quotas · routing · logging]
    GW --> PII[PII redaction / content safety]
    PII --> RT{Router}
    RT --> M1[Azure OpenAI region 1 PTU]
    RT --> M2[Azure OpenAI region 2 standard]
    RT --> M3[Other Foundry models]
    GW --> CH[(Cache)]
    GW --> MET[(Usage + cost per team)]
    MET --> BI[Chargeback dashboards + budget alerts]
```

Build it with an [AI gateway on API Management](#/t/azure-ai-foundry/ai-gateway-with-api-management). Key points: per-team keys or Entra app identities, **token quotas** and budgets, **routing** (by model, region, load; spillover on 429), [semantic/exact caching](#/t/ai-foundations/semantic-caching), central **[content safety](#/t/azure-ai-foundry/content-safety-and-prompt-shields)** and logging with redaction, model allow-lists, versioned model aliases so teams aren't broken by upgrades, and **chargeback** reporting.

# Customer scenario rounds
@template none

## The customer role-play round
@level intermediate
@tags interview, role-play, discovery, customer

The interviewer plays a customer ("We want to use AI in our support centre") and watches how you run the conversation. Don't jump to solutions. Show [structured discovery](#/t/field-engineering/running-technical-discovery), then a [crisp proposal](#/t/field-engineering/writing-success-criteria-and-a-poc-plan).

```mermaid
flowchart LR
    O[Open: agenda + goal of the call] --> DS[Discover: problem, users, data, constraints, success]
    DS --> SM[Summarize back: 'What I heard is...']
    SM --> PR[Propose: phased approach + POC with success criteria]
    PR --> RK[Risks & what you need from them]
    RK --> NS[Next steps with owners and dates]
```

```text Strong opening and close
OPEN:  "Thanks for the time. I'd like to spend most of today understanding your support
        workflow and where it hurts, then sketch a possible approach and agree next steps.
        Does that work? Anything you want to make sure we cover?"

CLOSE: "So: tier-1 agents spend ~14 minutes per ticket searching six systems, the KB lives
        in SharePoint with department permissions, and success means cutting handle time by
        25% without leaking restricted content. I'd propose a 4-week POC on IT tickets with
        those three success criteria. To start I need SharePoint app approval and two SMEs to
        write 150 test questions. Can we confirm owners for those by Friday?"
```

## Handling objections and tough questions
@level intermediate
@tags interview, objections, customer, communication

Customers (and interviewers playing them) push back. Acknowledge, clarify the real concern, answer with evidence, and agree a next step.

| Objection | Strong response pattern |
|---|---|
| "AI hallucinates; we can't trust it." | Agree it's a real risk; explain [grounding + citations + "I don't know"](#/t/ai-foundations/hallucination-why-it-happens-and-how-to-reduce-it); offer to [measure groundedness](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) on their data in the POC |
| "Our data can't leave our network." | Clarify requirement; describe [private endpoints](#/t/azure-infra/private-endpoints-and-network-isolation), data residency, no training on their data; offer the [security architecture review](#/t/field-engineering/security-and-compliance-reviews) |
| "Why not just use Copilot?" | Agree when it fits; explain the specific gap (data source, workflow, control) and [when a custom build is worth it](#/t/field-engineering/build-vs-buy-vs-configure) |
| "This is too expensive." | [Tie to value](#/t/field-engineering/measuring-value-and-roi): baseline cost of the problem vs run cost; show [cost levers](#/t/ai-foundations/choosing-models-and-controlling-cost) (smaller models, [caching](#/t/ai-foundations/semantic-caching)) |
| "We tried a chatbot before and it failed." | Ask what failed and why; show how this plan addresses each cause, with [measurable gates](#/t/field-engineering/writing-success-criteria-and-a-poc-plan) |

```text A pattern: Acknowledge, Ask, Answer, Agree (4A)
"That's a fair concern (Acknowledge). When you say it can't leave the network, is that
all data or specific classifications, and is Azure in-region acceptable? (Ask)
...For that requirement we'd deploy the model and index in your tenant in Sweden Central
with private endpoints and public access disabled; nothing is used to train models (Answer).
Shall I walk your security architect through the design on Thursday? (Agree)"
```

## Deployment planning case (TDL)
@level intermediate
@tags interview, tdl, planning, case, go-live

TDL loops often include: "You're leading the rollout of an AI assistant to 5,000 employees in 8 weeks. Walk me through your plan." Show structure, dependencies, risk management and communication.

```mermaid
gantt
    title 8-week rollout plan
    dateFormat YYYY-MM-DD
    section Mobilize
    Stakeholders, RACI, success metrics :a1, 2027-01-04, 5d
    Environment + access requests        :a2, 2027-01-04, 10d
    section Build & validate
    Integrations + ingestion             :b1, after a2, 15d
    Evals + security review              :b2, after b1, 10d
    section Pilot
    Pilot 100 users + feedback           :c1, after b2, 10d
    Go/no-go                             :milestone, after c1, 0d
    section Rollout
    Wave 1 (1,000) then wave 2 (4,000)   :d1, after c1, 7d
    Hypercare                            :d2, after d1, 10d
```

Points to cover: **[RACI](#/t/field-engineering/deployment-plans-raci-critical-path-and-waves)** (who decides what), **[critical path](#/t/field-engineering/deployment-plans-raci-critical-path-and-waves)** (access approvals and security review, not coding), **waves** with go/no-go gates and metrics, **rollback** via [feature flags](#/t/field-engineering/progressive-rollout-with-feature-flags), **comms and training** plan, **support model** (who answers user questions; see [handover and enablement](#/t/field-engineering/handover-enablement-and-feedback-to-product)), a **[RAID log](#/t/field-engineering/raid-logs-and-stakeholder-updates)** reviewed weekly, and the [cutover runbook](#/t/field-engineering/go-live-planning-and-cutover-runbook) for go-live day.

# Behavioral and ownership
@template none

## STAR stories for customer-facing engineering
@level beginner
@tags interview, behavioral, star, stories

Prepare 8 stories that cover the themes these roles test. Use **STAR** (Situation, Task, Action, Result), keep each to 2 minutes, put most time on **your actions**, and end with a measurable result and what you learned.

| Theme | Example prompt |
|---|---|
| Ambiguity | "Tell me about a time requirements were unclear." |
| Customer conflict | "A customer pushed back hard on your recommendation." |
| Ownership | "Something went wrong in production. What did you do?" |
| Speed vs quality | "You had to ship quickly. What did you cut and why?" |
| Influence without authority | "You needed another team to do something they didn't prioritise." |
| Technical depth | "The hardest technical problem you solved recently." |
| Failure | "A project that didn't go as planned." |
| Learning fast | "You had to get productive in an unfamiliar stack quickly." |

```text Example (Ownership), ~2 minutes
S: During a pilot of a support assistant, answers started citing outdated runbooks.
T: As the FDE I owned quality for the pilot; 40 agents were relying on it daily.
A: I pulled traces for the bad answers, found the delta sync had silently failed after a
   SharePoint permission change. I restored sync, added an alert on ingestion lag and a
   daily freshness eval, and sent the sponsor a short incident note the same day.
R: Fixed within 4 hours; no repeat in the next 3 months; the freshness check became part
   of the product's standard deployment.
L: I now treat data pipelines as production systems with their own SLOs from day one.
```

## Questions to ask your interviewers
@level beginner
@tags interview, questions, evaluation, role-fit

Good questions show you understand the job and help you judge the role.

```text
ROLE
- What does a typical engagement look like, from first meeting to handover? How long?
- How is success measured for this role in the first 6 months?
- How much time is spent coding vs with customers vs travelling?

TEAM & PRODUCT
- How does field feedback reach the product team? Example of something that shipped because of it?
- What reusable tooling exists for deployments (IaC modules, eval harnesses, connectors)?

CUSTOMERS
- What are the most common reasons deployments stall? How does the team handle them?
- Which industries/regions, and what compliance requirements come up most?

GROWTH
- What distinguishes the strongest people in this role?
- What paths do people take from here (architecture, product, leadership)?
```

## Your 30-60-90 day plan
@level intermediate
@tags interview, onboarding, plan, first-90-days

Often asked at the end of a loop ("How would you approach your first 90 days?"), and useful for actually starting the job.

```mermaid
flowchart LR
    D30["Days 1-30: Learn<br/>product deep dive · shadow 3 engagements · ship one small fix · build a demo"]
    D60["Days 31-60: Contribute<br/>co-own an engagement · run discovery · deliver a POC with evals"]
    D90["Days 61-90: Own<br/>lead an engagement end to end · contribute a reusable asset · share field feedback"]
    D30 --> D60 --> D90
```

```text
30: Understand the product, platform and deployment tooling deeply; shadow customer calls;
    rebuild the standard demo myself; fix one bug or doc gap.
60: Co-lead a customer engagement: run discovery, write success criteria, build the POC
    with an eval set; present results to the customer.
90: Lead an engagement end to end; contribute one reusable component (connector, IaC
    module, eval template); write up field learnings for product.
```
