---
id: field-engineering
title: Forward Deployed & AI Solutions Engineering
subtitle: How to do the job: discovery, scoping, solution design, prototyping, enterprise integration, customer deployments, go-live and adoption
icon: FDE
color: #0d9488
order: 11
template: python-script
---
> **Before you start:** this topic assumes the technical topics before it. It is about applying them **with a customer**: turning a vague business problem into a deployed, measurable, adopted AI solution.

Forward Deployed Engineers (FDE), Technical Deployment Leads (TDL) and AI Solutions Engineers (AI SE) all sit where engineering meets the customer. The work follows the same arc in every engagement:

```mermaid
flowchart LR
    D[Discover<br/>problem, users, data, constraints] --> S[Scope<br/>success metrics, POC plan]
    S --> P[Prototype<br/>demo on real data]
    P --> E[Evaluate<br/>evals vs success criteria]
    E --> B[Build & integrate<br/>auth, data, systems]
    B --> G[Deploy & go live<br/>customer environment]
    G --> A[Adopt & expand<br/>training, metrics, next use case]
    A -.feedback.-> D
```

# Understanding the roles

## FDE vs TDL vs AI Solutions Engineer
@level beginner
@tags career, fde, tdl, solutions-engineer, roles

The three roles overlap but weigh skills differently. Knowing the difference helps you prepare for the right interview and set expectations in the job.

| | Forward Deployed Engineer | Technical Deployment Lead | AI Solutions Engineer |
|---|---|---|---|
| **Core job** | Build and ship custom solutions inside the customer's environment | Own the end-to-end deployment: plan, coordinate, de-risk, go live | Design solutions and prove value pre-sale and early post-sale |
| **Typical output** | Production code, integrations, pipelines, agents | Deployment plan, cutover runbook, RAID log, stakeholder alignment | Discovery notes, architecture, demos, POCs, technical proposals |
| **Coding depth** | High (writes most of the code) | Medium (reviews, unblocks, scripts) | Medium to high (prototypes, demos) |
| **Customer time** | High, embedded with users | Very high, with leadership and many teams | Very high, with buyers and technical evaluators |
| **Success metric** | Working system in use, measurable impact | On-time, low-risk go-live, adoption | Technical win, POC success, smooth handover |
| **Key risk** | Building the wrong thing | Hidden dependencies, slipping dates | Overpromising, demos that don't survive reality |

```mermaid
flowchart LR
    subgraph Sales["Pre-sale"]
      SE[AI Solutions Engineer<br/>discovery · demo · POC]
    end
    subgraph Delivery["Post-sale delivery"]
      FDE[Forward Deployed Engineer<br/>build · integrate · iterate]
      TDL[Technical Deployment Lead<br/>plan · coordinate · go-live]
    end
    SE -->|handover: requirements, architecture, POC learnings| FDE
    SE -->|handover| TDL
    TDL <-->|plan & unblock| FDE
    FDE -->|feedback, reusable components| PROD[Product & platform teams]
```

## The skills map
@level beginner
@tags career, skills, competencies, growth

Interviewers and managers assess the same five areas. Use this as a self-assessment and a study plan; every row links back to topics in this library.

| Area | What "strong" looks like | Where to study here |
|---|---|---|
| **Engineering** | Writes clean, working code fast in Python (and often C#/TS); debugs unfamiliar systems | [C#](#/t/csharp), [Python](#/t/python), [Docker & K8s](#/t/containers), [Practical coding rounds](#/t/interview-playbook/how-to-approach-a-practical-coding-round) |
| **Cloud & DevOps** | Deploys securely into someone else's cloud: identity, networking, IaC, CI/CD | [Azure IaC](#/t/azure-infra), [Azure DevOps](#/t/azure-devops), [Deploying into the customer tenant](#/t/field-engineering/deploying-into-the-customer-s-tenant) |
| **AI systems** | Designs RAG/agents, measures quality with evals, controls cost and safety | [AI Foundations](#/t/ai-foundations), [Agent Engineering](#/t/agent-engineering), [LangChain](#/t/langchain), [Foundry](#/t/azure-ai-foundry), [Multi-Agent](#/t/multi-agent) |
| **Customer skills** | Runs discovery, translates business problems into technical plans, handles pushback | [Discovery](#/t/field-engineering/running-technical-discovery), [success criteria](#/t/field-engineering/writing-success-criteria-and-a-poc-plan), [difficult situations](#/t/field-engineering/handling-difficult-situations), [objections](#/t/interview-playbook/handling-objections-and-tough-questions) |
| **Ownership & communication** | Writes clear docs, makes trade-offs explicit, drives to outcomes without authority | [Design docs](#/t/field-engineering/writing-a-design-doc-customers-trust), [RAID logs](#/t/field-engineering/raid-logs-and-stakeholder-updates), [deployment plans](#/t/field-engineering/deployment-plans-raci-critical-path-and-waves), [Interview Playbook](#/t/interview-playbook) |

```python
# A simple self-assessment you can rerun monthly
SKILLS = {
    "Python fluency (APIs, data, async)": 3,
    "Azure identity & networking": 2,
    "IaC (Terraform/ARM)": 3,
    "RAG design + evals": 2,
    "Agent design (tools, guardrails, HITL)": 2,
    "Discovery & scoping": 2,
    "System design communication": 3,
    "Writing (design docs, exec summaries)": 3,
}  # 1 = aware, 2 = can do with help, 3 = independent, 4 = can teach

gaps = sorted(SKILLS.items(), key=lambda kv: kv[1])[:3]
print("Focus next on:", ", ".join(k for k, _ in gaps))
```

# Discovery and scoping
@template none

## Running technical discovery
@level beginner
@tags discovery, customer, requirements, questions

Discovery is where engagements are won or lost. The goal is to understand the **business problem**, the **users and workflow**, the **data**, and the **constraints**, before proposing anything. Talk less, ask better questions, and confirm what you heard.

```mermaid
flowchart TB
    B[Business: why now? cost of the problem? who sponsors it?] --> U[Users & workflow: who does what today? where does it hurt?]
    U --> DT[Data: what exists, where, how clean, who owns it, access rules?]
    DT --> C[Constraints: security, compliance, residency, budget, timeline, existing stack]
    C --> SC[Success: how will we know it worked? baseline numbers?]
```

```text Discovery question bank
BUSINESS
- What problem are we solving, and what does it cost today (time, money, risk)?
- Why now? What happens if nothing changes?
- Who sponsors this, and who has to approve going to production?

USERS & WORKFLOW
- Walk me through the last time someone did this task. What tools, what steps, how long?
- Where do errors or delays happen? What would "10x better" look like for them?

DATA
- Where does the needed information live (SharePoint, ServiceNow, SQL, PDFs)? How much? How current?
- Who owns it, and what permissions model must the solution respect?

CONSTRAINTS
- Cloud/tenant? Network restrictions (private endpoints only, no internet egress)?
- Compliance: data residency, PII, retention, model/provider approvals?
- Identity: Entra ID / SSO requirements? Which teams must sign off (security, legal, architecture)?

SUCCESS
- What metric moves if this works? What is the current baseline?
- What would make you say "this POC failed"?
```

## Writing success criteria and a POC plan
@level intermediate
@tags poc, success-criteria, scoping, planning

A POC without agreed success criteria becomes an endless demo. Write criteria that are **measurable, agreed in writing, tied to the business goal, and testable within the timebox**. Include what is explicitly **out of scope**.

| Weak | Strong |
|---|---|
| "The bot should answer questions well" | "On 150 real support questions, ≥ 85% judged correct and grounded by 2 SMEs; 0 answers leak restricted docs" |
| "It should be fast" | "p95 response < 6s for 20 concurrent users" ([how to test it](#/t/field-engineering/load-testing-an-ai-endpoint)) |
| "Integrate with ServiceNow" | "Creates a ServiceNow incident with correct category for ≥ 90% of 50 test cases" |

```markdown poc-plan.md
# POC: Support knowledge assistant (4 weeks)

## Business goal
Reduce average handle time for tier-1 IT tickets (baseline 14 min).

## Success criteria (agreed with: Head of IT Support, Security Architect)
1. Answer quality: >= 85% correct + grounded on a 150-question golden set (SME-judged)
2. Security: respects SharePoint permissions; 0 leaks in 30 adversarial tests
3. Latency: p95 < 6s; Cost: < $0.05 per answer
4. Pilot: 10 agents use it for 1 week; >= 70% say they'd keep it

## In scope / out of scope
In: IT KB + runbooks (SharePoint), Teams interface, Entra ID SSO
Out: ticket auto-resolution, non-English content, mobile

## Plan
W1 data access + ingestion | W2 RAG + evals | W3 Teams + SSO + security tests | W4 pilot + readout

## Risks & dependencies
- SharePoint app registration approval (owner: IT Security, due W1)
- Golden set written by SMEs (owner: Support lead, due end of W1)
```

## Estimating effort and de-risking early
@level intermediate
@tags estimation, risk, spikes, planning

Estimates fail on unknowns, not on coding. Identify the **riskiest assumptions** first and run short **spikes** to kill them in week one: data access, permissions, network paths, quality on real data. Present estimates as ranges with assumptions.

```mermaid
flowchart LR
    A[List assumptions] --> R[Rank by risk x impact]
    R --> S[Spike the top 3 in days, not weeks]
    S --> D{Assumption holds?}
    D -->|yes| P[Commit to estimate range]
    D -->|no| C[Change approach or scope; tell stakeholders now]
```

| Assumption | Risk | Spike (≤ 2 days) |
|---|---|---|
| We can get read access to SharePoint via Graph | High | Register app, request `Sites.Selected`, read one site |
| Docs are text, not scanned PDFs | Medium | Sample 50 docs, measure [OCR need](#/t/ai-foundations/document-parsing-and-structure-aware-chunking) |
| Quality is good enough with gpt-4o-mini | Medium | [30-question eval](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) on real docs |
| Private networking to Azure OpenAI works from their VNet | High | Deploy test VM, resolve + call [private endpoint](#/t/azure-infra/private-endpoints-and-network-isolation) |

# Solution design
@template none

## Reference architecture for an enterprise AI assistant
@level intermediate
@tags architecture, enterprise, rag, reference

Most customer AI deployments converge on a similar shape. Knowing it lets you design quickly and spot what's missing in a customer's own plan.

```mermaid
flowchart LR
    U[Users: Teams / web] --> FE[Front end<br/>Entra ID SSO]
    FE --> API[App API<br/>Container Apps / App Service]
    API --> GW[AI gateway<br/>APIM: quotas, logging]
    GW --> LLM[Azure OpenAI / Foundry models]
    API --> ORCH[Orchestrator / agent]
    ORCH --> SRCH[(Azure AI Search<br/>hybrid + security trimming)]
    ORCH --> TOOLS[Tools: ServiceNow, SAP, SQL APIs]
    ING[Ingestion jobs] --> SRCH
    SRC[(SharePoint, file shares, DBs)] --> ING
    API -.-> OBS[App Insights + eval jobs]
    KV[(Key Vault)] -.-> API
    PE[Private endpoints + managed identities] -.-> API
```

Checklist when reviewing any design: **identity end to end** (user identity propagated for [permission-aware retrieval](#/t/field-engineering/permission-aware-retrieval)), **network path** ([private endpoints](#/t/azure-infra/private-endpoints-and-network-isolation), egress), **data freshness** ([incremental ingestion](#/t/ai-foundations/incremental-ingestion-and-index-freshness)), **evaluation** ([golden set](#/t/agent-engineering/writing-an-eval-harness), [online scoring](#/t/agent-engineering/online-evaluation-and-a-b-testing)), **observability** ([traces](#/t/azure-ai-foundry/tracing-to-application-insights), [cost](#/t/ai-foundations/choosing-models-and-controlling-cost)), **safety** ([content filters](#/t/azure-ai-foundry/content-safety-and-prompt-shields), [injection defences](#/t/agent-engineering/prompt-injection-in-depth)), **ownership** ([who runs it after you leave](#/t/field-engineering/handover-enablement-and-feedback-to-product)).

## Build vs buy vs configure
@level intermediate
@tags architecture, decision, build-vs-buy, trade-offs

Customers often ask for custom builds when configuration of an existing product would do, or the reverse. Make the trade-off explicit.

| Option | When it fits | Watch out for |
|---|---|---|
| **Configure an existing product** (Copilot, Copilot Studio, vendor features) | Standard use case, fast time to value, low customization | Limits on data sources, UX, control |
| **Low-code + custom pieces** | Mostly standard, a few custom tools/data | Two worlds to maintain |
| **Custom build** ([Foundry](#/t/azure-ai-foundry/agent-service-concepts), [LangGraph](#/t/langchain/langgraph-core-concepts), [Agent Framework](#/t/multi-agent/microsoft-agent-framework-c-and-python)) | Differentiating workflow, deep integration, strict control | Ongoing ownership cost, needs a team |

```mermaid
flowchart TD
    A[Use case] --> B{Does an existing product cover >= 80%?}
    B -->|yes| C[Configure it; extend with connectors/plugins]
    B -->|no| D{Is the workflow a differentiator<br/>or deeply integrated?}
    D -->|no| E[Low-code platform + a few custom APIs]
    D -->|yes| F{Does the customer have a team to own it?}
    F -->|yes| G[Custom build with handover plan]
    F -->|no| H[Managed/partner-run, or simplify scope]
```

## Writing a design doc customers trust
@level intermediate
@tags writing, design-doc, communication, architecture

A short, clear design doc aligns engineering, security and business stakeholders. Lead with the problem and decision, show alternatives considered, and make risks and open questions visible.

```markdown design-doc-template.md
# <Solution name>: design (v0.3, 2026-11-30)
Owner: <you> | Reviewers: <security>, <architecture>, <business owner>

## 1. Problem and goals
One paragraph. Link to success criteria. Non-goals.

## 2. Proposed solution (one diagram)
Components, data flow, identities, network path.

## 3. Key decisions and alternatives
| Decision | Chosen | Alternatives | Why |
|---|---|---|---|
| Retrieval | Azure AI Search hybrid | pgvector, Cosmos vector | security trimming, semantic ranker |

## 4. Security & compliance
Data classification, residency, identity, secrets, logging/retention, threat model (incl. prompt injection).

## 5. Quality & evaluation
Golden set, metrics, thresholds, online monitoring.

## 6. Operations
Deployment, monitoring, on-call, cost estimate, runbooks, ownership after handover.

## 7. Risks, open questions, timeline
```

## Security and compliance reviews
@level advanced
@tags security, compliance, review, threat-model, data-protection

Enterprise deals stall in security review more than anywhere else. Prepare the answers before you're asked. Typical questions and how to answer them:

| Question | Answer with |
|---|---|
| Where is data processed and stored? | Region/data zone of model deployment, index, storage; retention settings |
| Is our data used to train models? | Provider terms (Azure OpenAI: customer data not used to train foundation models) |
| How is access controlled? | Entra ID SSO, [RBAC, managed identities](#/t/azure-infra/rbac-role-assignments-and-managed-identities), [permission-aware retrieval](#/t/field-engineering/permission-aware-retrieval) |
| How are secrets handled? | [Key Vault](#/t/python/blob-storage-and-key-vault), no secrets in code, [workload identity](#/t/containers/workload-identity-and-key-vault-secrets) |
| Network exposure? | [Private endpoints](#/t/azure-infra/private-endpoints-and-network-isolation), public access disabled, egress control |
| How do you prevent data leakage via the AI? | [Security trimming](#/t/field-engineering/permission-aware-retrieval), [output filters](#/t/agent-engineering/output-validation-and-grounding-checks), [prompt-injection defences](#/t/agent-engineering/prompt-injection-in-depth), [red-team results](#/t/azure-ai-foundry/red-teaming-your-agent) |
| Logging and audit? | What's logged (and redacted), where, retention, who can see it ([diagnostic settings](#/t/azure-infra/diagnostic-settings-for-everything)) |

```mermaid
flowchart LR
    subgraph Threats["Threat model (STRIDE-style, AI additions)"]
      T1[Prompt injection via documents] --> M1[Quarantine pattern, least-privilege tools]
      T2[Over-broad retrieval leaks docs] --> M2[Security trimming by user identity]
      T3[Sensitive data in logs] --> M3[Redaction + retention limits]
      T4[Costly abuse] --> M4[APIM quotas per user/app]
      T5[Unsafe actions by agent] --> M5[Approval gates, scoped identities]
    end
```

# Prototyping and demos
@template llm-python

## Rapid prototyping on customer data
@level intermediate
@tags prototype, poc, speed, streamlit, demo

The fastest way to build trust is a working prototype on **their** data within days. Optimize for learning speed: thin UI, real data sample, evals from day one, hard-coded where it doesn't matter, and clean seams where it will.

```mermaid
flowchart LR
    D1[Day 1-2: data sample + ingestion script] --> D2[Day 3: baseline RAG / agent]
    D2 --> D3[Day 4: 30-question eval with SME]
    D3 --> D4[Day 5: fix top failure modes]
    D4 --> D5[Day 6: thin UI + demo]
```

```python app.py
# pip install streamlit        run with: streamlit run app.py
import json, time
import streamlit as st

# Stand-ins so the UI runs on its own. Replace them with your retrieval and model calls.
def retrieve(question: str, k: int = 5) -> list[dict]:
    return [{"title": "VPN setup guide", "url": "https://intranet.contoso.com/kb/vpn", "content": "Install the client, then sign in with SSO."}][:k]

def grounded_answer(question: str, passages: list[str]) -> str:
    return "From the knowledge base: " + " ".join(passages)

def log_feedback(turn: dict, score: int) -> None:           # every rating becomes eval data for next week
    with open("feedback.jsonl", "a") as f:
        f.write(json.dumps({"ts": time.time(), "q": turn["q"], "a": turn["a"], "score": score}) + "\n")

st.set_page_config(page_title="IT Knowledge Assistant (POC)", layout="wide")
st.title("IT Knowledge Assistant: POC")
st.caption("Answers are generated from the IT knowledge base sample. Please rate every answer.")

if "history" not in st.session_state:
    st.session_state.history = []

question = st.chat_input("Ask an IT question")
if question:
    with st.spinner("Searching knowledge base..."):
        sources = retrieve(question, k=5)                 # your retrieval function
        answer = grounded_answer(question, [s["content"] for s in sources])
    st.session_state.history.append({"q": question, "a": answer, "sources": sources})

for i, turn in enumerate(reversed(st.session_state.history)):
    st.chat_message("user").write(turn["q"])
    with st.chat_message("assistant"):
        st.write(turn["a"])
        with st.expander("Sources"):
            for s in turn["sources"]:
                st.markdown(f"- [{s['title']}]({s['url']})")
        c1, c2 = st.columns(8)[:2]
        if c1.button("👍", key=f"up{i}"): log_feedback(turn, 1)
        if c2.button("👎", key=f"down{i}"): log_feedback(turn, 0)
```

## Demos that survive contact with reality
@level intermediate
@tags demo, presentation, storytelling, pre-sales

A good demo tells a story about the user's problem, not a tour of features. Structure it, rehearse failure, and never fake capabilities.

| Do | Don't |
|---|---|
| Start with the user's pain and the "before" workflow | Open with architecture slides |
| Use their data and their vocabulary | Use generic sample data unless unavoidable |
| Show one end-to-end flow, then one "wow" | Click through every feature |
| Show an honest failure and how it's handled (e.g. "I don't know" + citation) | Hide limitations; they surface later as distrust |
| Have a recorded backup and offline fallback | Depend on conference Wi-Fi |
| End with metrics from the eval and next steps | End with "any questions?" |

```text Demo script skeleton (12 minutes)
0:00  The problem: "Today an agent spends 14 min per ticket searching 6 systems" (1 slide, baseline number)
1:00  Live: agent asks a real question from last week's tickets -> grounded answer with citations
4:00  Live: follow-up question uses conversation context; opens the source doc
6:00  Live: question outside the KB -> assistant says it doesn't know and suggests escalation
7:30  Live: permission demo -> user without HR access asks HR question -> no restricted content
9:00  Results: eval scorecard (accuracy, groundedness, latency, cost per answer)
10:30 Architecture on one slide: identity, data flow, where data stays
11:30 Next steps: pilot plan, owners, dates
```

# Enterprise integration
@template python-azure

## Integrating with enterprise systems
@level intermediate
@tags integration, apis, graph, servicenow, enterprise

AI solutions create value when they connect to systems of record. Common integration surfaces and how to approach them:

| System | Typical integration | Gotchas |
|---|---|---|
| Microsoft 365 / SharePoint | Microsoft Graph API, app registration with least-privilege (`Sites.Selected`) | Throttling, [permission-aware retrieval](#/t/field-engineering/permission-aware-retrieval), large libraries |
| ServiceNow / Jira | REST APIs, OAuth, webhooks | Field mappings per customer, rate limits |
| SAP / ERP | OData APIs, integration platforms | Change control, test systems differ from prod |
| Databases | Read replicas, views, parameterized queries | Never give an LLM raw SQL write access |
| Legacy apps | Integration platform (Logic Apps), RPA as last resort | Brittle; wrap behind a stable API |

```python
# Microsoft Graph: list files in a SharePoint document library with an app identity
# pip install msgraph-sdk azure-identity
import asyncio
from azure.identity.aio import DefaultAzureCredential
from msgraph import GraphServiceClient

async def list_library(site_id: str, drive_id: str):
    cred = DefaultAzureCredential()                     # managed identity in Azure
    graph = GraphServiceClient(cred, scopes=["https://graph.microsoft.com/.default"])
    items = await graph.drives.by_drive_id(drive_id).items.by_drive_item_id("root").children.get()
    for item in items.value:
        print(item.name, item.last_modified_date_time, item.web_url)

asyncio.run(list_library("<site-id>", "<drive-id>"))
```

## Permission-aware retrieval
@level advanced
@tags security-trimming, permissions, rag, identity

The number one enterprise RAG requirement: users must only get answers from documents **they are allowed to see**. Store the allowed groups/users on each chunk at ingestion, and filter every query by the caller's identity (from their Entra ID token), never by what the model decides.

```mermaid
sequenceDiagram
    participant User
    participant API
    participant Entra as Entra ID
    participant Search as AI Search
    participant LLM
    User->>API: question + access token
    API->>Entra: validate token, get user's group IDs
    API->>Search: hybrid query + filter groups/any(g: search.in(g, 'ids'))
    Search-->>API: only permitted chunks
    API->>LLM: question + permitted chunks
    LLM-->>User: grounded answer
```

```python
from azure.search.documents import SearchClient

def search_for_user(search: SearchClient, question: str, user_group_ids: list[str], k: int = 5):
    groups = ",".join(user_group_ids)
    return list(search.search(
        search_text=question,
        filter=f"allowed_groups/any(g: search.in(g, '{groups}', ','))",   # enforced server-side
        top=k, select=["id", "title", "content", "url"]))

# At ingestion time, each chunk document carries the ACL from the source system:
# {"id": "...", "content": "...", "allowed_groups": ["<entra-group-id-1>", "<entra-group-id-2>"]}
```

# Deploying into customer environments
@template python-script, terraform-azure

## Deploying into the customer's tenant
@level advanced
@tags deployment, customer-tenant, landing-zone, iac, packaging

FDEs and TDLs often deploy into a cloud they don't control: strict policies, private networking only, change-approval boards, limited permissions. Make deployments **repeatable, parameterized and reviewable**: [IaC with a parameter file per customer](#/t/azure-infra/terraform-workflow-and-project-layout), [a pipeline they can run](#/t/azure-devops/environments-approvals-and-deployment-jobs), and a pre-flight check that validates prerequisites before anything is created.

```mermaid
flowchart LR
    PKG[Versioned package<br/>IaC + containers + config schema] --> PF[Pre-flight checks<br/>permissions, quotas, policies, DNS, network]
    PF --> WI[What-if / plan reviewed by customer]
    WI --> CAB{Change approval}
    CAB --> DEP[Deploy via customer's pipeline]
    DEP --> SMK[Smoke tests + eval subset]
    SMK --> HO[Handover: runbooks, dashboards, owners]
```

```powershell preflight.ps1
param([string]$SubscriptionId, [string]$Location = 'swedencentral', [string]$ResourceGroup)
$ErrorActionPreference = 'Stop'
Set-AzContext -Subscription $SubscriptionId | Out-Null
$checks = [ordered]@{}

$checks['Resource providers'] = ('Microsoft.CognitiveServices','Microsoft.Search','Microsoft.App','Microsoft.KeyVault' |
    ForEach-Object { (Get-AzResourceProvider -ProviderNamespace $_).RegistrationState | Select-Object -First 1 }) -notcontains 'NotRegistered'

$me = (Get-AzContext).Account.Id
$checks['Owner/UAA on RG (for role assignments)'] = [bool](Get-AzRoleAssignment -ResourceGroupName $ResourceGroup -SignInName $me -ErrorAction SilentlyContinue |
    Where-Object RoleDefinitionName -in 'Owner','User Access Administrator')

$usage = Get-AzCognitiveServicesUsage -Location $Location -ErrorAction SilentlyContinue
$checks['Model quota available'] = [bool]$usage

$checks['Policy denies public network (expect private endpoints)'] = [bool](Get-AzPolicyAssignment |
    Where-Object { $_.Properties.DisplayName -match 'public network' })

$checks.GetEnumerator() | ForEach-Object { '{0,-50} {1}' -f $_.Key, ($(if ($_.Value) {'OK'} else {'CHECK'})) }
```

## Deployment plans: RACI, critical path and waves
@level intermediate
@tags tdl, planning, raci, critical-path, rollout, waves

A deployment plan answers three questions: **who decides and who does what** (RACI), **what actually determines the date** (critical path), and **how risk is limited** (rollout waves with gates).

**RACI**: for each major decision or deliverable, exactly one person is **A**ccountable, one or more are **R**esponsible for doing it, some are **C**onsulted before and some **I**nformed after. Most "slipped" deployments had a step nobody was accountable for, typically security sign-off or production access.

**Critical path**: the longest chain of dependent tasks. In enterprise AI rollouts it is rarely coding; it is access approvals, security review, network changes and change-board slots. Start those in week one.

```mermaid
flowchart LR
    K[Kick-off] --> SR[Security review<br/>3 wks]
    K --> AC[Prod access + app registration<br/>2 wks]
    K --> B[Build + evals<br/>4 wks]
    AC --> N[Private network changes<br/>2 wks]
    SR --> CAB[Change board slot]
    N --> CAB
    B --> UAT[UAT with pilot users]
    CAB --> P[Pilot wave 1]
    UAT --> P
    P --> G{Go / no-go<br/>metrics met?}
    G -->|yes| W2[Waves 2-3]
    G -->|no| FIX[Fix + re-run pilot]
```

**Waves**: pilot (50 friendly users), then wider groups, each behind a go/no-go gate with explicit metrics (quality score, error rate, support tickets) and a rollback path via [feature flags](#/t/field-engineering/progressive-rollout-with-feature-flags). Track risks in a [RAID log](#/t/field-engineering/raid-logs-and-stakeholder-updates) and the day itself in the [cutover runbook](#/t/field-engineering/go-live-planning-and-cutover-runbook).

```markdown RACI table
| Deliverable              | Sponsor | TDL | FDE team | Customer IT | Security |
|--------------------------|---------|-----|----------|-------------|----------|
| Success criteria          | A       | R   | C        | C           | I        |
| Security review sign-off  | I       | R   | C        | C           | A        |
| Prod access + networking  | I       | R   | C        | A           | C        |
| Build + evals             | I       | A   | R        | I           | I        |
| Go / no-go per wave       | A       | R   | C        | C           | C        |
```

```python Compute the critical path
from functools import lru_cache

tasks = {   # name: (duration_weeks, [dependencies])
    "kickoff": (0, []), "security": (3, ["kickoff"]), "access": (2, ["kickoff"]),
    "network": (2, ["access"]), "build": (4, ["kickoff"]), "cab": (1, ["security", "network"]),
    "uat": (1, ["build"]), "pilot": (1, ["cab", "uat"]),
}

@lru_cache(None)
def finish(t):                     # earliest finish time of task t
    d, deps = tasks[t]
    return d + max((finish(x) for x in deps), default=0)

def critical_path(end):
    path = [end]
    while tasks[path[-1]][1]:
        path.append(max(tasks[path[-1]][1], key=finish))
    return path[::-1]

print(finish("pilot"), "weeks:", " -> ".join(critical_path("pilot")))
# 5 weeks: kickoff -> access -> network -> cab -> pilot   (not the build!)
```

## Load testing an AI endpoint
@level intermediate
@tags load-testing, performance, latency, quotas, locust

A success criterion like "p95 under 6 s for 20 concurrent users" needs a test. LLM endpoints behave differently from normal APIs: latency grows with **output tokens**, and the limit you hit first is usually the deployment's **tokens-per-minute quota** (HTTP 429), not CPU. Measure:

- **Time to first token** (what users feel when streaming) and **total latency**, at p50 and p95.
- **429 rate** and retry behaviour under load; tokens per minute actually consumed.
- Use **realistic prompts**: real question lengths, real retrieved context, realistic answer lengths. Tiny test prompts give flattering numbers.

```mermaid
flowchart LR
    U[Locust users<br/>ramp 1 to 20] --> API[Your RAG API]
    API --> S[(AI Search)]
    API --> M[Model deployment<br/>TPM quota]
    U --> R[Report: TTFT, p95, 429s]
```

Then size capacity: tokens per request x requests per minute at peak must fit the quota (with headroom), or plan PTU / multiple deployments behind a [gateway](#/t/azure-ai-foundry/ai-gateway-with-api-management). See [latency engineering](#/t/ai-foundations/latency-engineering) for ways to bring the numbers down.

```python locustfile.py
# pip install locust ; run: locust -f locustfile.py --host https://my-rag-api --users 20 --spawn-rate 2 --run-time 10m --headless
import json, random, time
from locust import HttpUser, task, between, events

QUESTIONS = [json.loads(l)["question"] for l in open("golden_set.jsonl")]   # real questions, real lengths

class ChatUser(HttpUser):
    wait_time = between(5, 15)          # think time between questions, like a real user

    @task
    def ask(self):
        start = time.perf_counter()
        with self.client.post("/chat", json={"question": random.choice(QUESTIONS)},
                              stream=True, catch_response=True, name="chat") as r:
            first = None
            for chunk in r.iter_content(chunk_size=None):
                if first is None:
                    first = time.perf_counter() - start
            if r.status_code == 429:
                r.failure("throttled (429)")
            elif first is not None:
                events.request.fire(request_type="TTFT", name="time_to_first_token",
                                    response_time=first * 1000, response_length=0, exception=None, context={})
```

## Progressive rollout with feature flags
@level intermediate
@tags feature-flags, rollout, rollback, app-configuration, go-live

Feature flags separate **deploying** code from **releasing** it. The new assistant (or a new model, prompt or tool) ships dark, then is switched on for a pilot group, then for a percentage of users, and is switched **off in seconds** if metrics degrade, with no redeploy. That makes the go/no-go gates in a [deployment plan](#/t/field-engineering/deployment-plans-raci-critical-path-and-waves) cheap to enforce.

Azure App Configuration holds flags with **targeting filters** (named users, groups, percentage rollout). Flag the things most likely to need a fast rollback: the whole feature, the model version, the prompt version and any write-capable tool.

```mermaid
flowchart LR
    D[Deploy, flag off] --> P[Pilot group on]
    P --> G1{Metrics OK?}
    G1 -->|yes| R10[10% of users]
    G1 -->|no| OFF[Flag off: instant rollback]
    R10 --> G2{Metrics OK?}
    G2 -->|yes| ALL[100%, then remove flag]
    G2 -->|no| OFF
```

```python
# pip install azure-appconfiguration-provider featuremanagement azure-identity
from azure.appconfiguration.provider import load
from azure.identity import DefaultAzureCredential
from featuremanagement import FeatureManager, TargetingContext

config = load(endpoint="https://<store>.azconfig.io", credential=DefaultAzureCredential(),
              feature_flag_enabled=True, feature_flag_refresh_enabled=True)
flags = FeatureManager(config)

def legacy_search(question): return f"(keyword search results for: {question})"            # the existing behaviour
def rag_answer(question, user, model): return f"({model} answer for: {question})"         # the new AI path

def handle(question: str, user):
    ctx = TargetingContext(user_id=user.id, groups=user.groups)   # targeting: pilot group, then % rollout
    config.refresh()                                              # pick up flag flips without redeploying
    if not flags.is_enabled("AiAssistant", ctx):
        return legacy_search(question)
    model = "gpt-4.1" if flags.is_enabled("AiAssistant.NewModel", ctx) else "gpt-4o"
    return rag_answer(question, user, model=model)
```

```json Flag definition (App Configuration)
{
  "id": "AiAssistant",
  "enabled": true,
  "conditions": { "client_filters": [ {
    "name": "Microsoft.Targeting",
    "parameters": { "Audience": {
      "Groups": [ { "Name": "pilot-users", "RolloutPercentage": 100 } ],
      "DefaultRolloutPercentage": 10
    } }
  } ] }
}
```

## Go-live planning and cutover runbook
@level intermediate
@tags go-live, cutover, runbook, tdl, rollback

The TDL's core artifact. A go-live plan makes every step, owner, check and rollback trigger explicit, so the day itself is boring.

```mermaid
gantt
    title Go-live week
    dateFormat YYYY-MM-DD
    section Readiness
    Security sign-off          :done, s1, 2026-12-01, 1d
    Load test + eval gate      :done, s2, 2026-12-01, 2d
    Go/no-go meeting           :milestone, m1, 2026-12-03, 0d
    section Cutover
    Deploy prod + smoke tests  :c1, 2026-12-04, 1d
    Pilot group (50 users)     :c2, after c1, 2d
    Full rollout               :c3, after c2, 1d
    section Hypercare
    Daily triage + metrics     :h1, after c1, 10d
```

```markdown cutover-runbook.md
| # | Time (CET) | Step | Owner | Verify | Rollback trigger |
|---|---|---|---|---|---|
| 1 | 08:00 | Freeze changes; confirm go decision in channel | TDL | Go/no-go recorded | n/a |
| 2 | 08:15 | Run release pipeline v1.4.0 to prod | FDE | Pipeline green, what-if matched | Any failed stage |
| 3 | 08:45 | Smoke tests + 20-question eval subset | FDE | >= 18/20 pass, p95 < 6s | < 16/20 or errors > 2% |
| 4 | 09:00 | Enable for pilot group (feature flag) | Customer IT | 5 test users confirm access | Auth failures |
| 5 | 09:00-17:00 | Monitor dashboard; triage feedback | Support + FDE | Error rate < 1%, cost within forecast | Error rate > 5% for 15 min |
| R | any | ROLLBACK: disable flag, redeploy v1.3.2 | FDE | Old version healthy | n/a |
```

## RAID logs and stakeholder updates
@level intermediate
@tags raid, risk, status-report, stakeholders, tdl

A **RAID log** (Risks, Assumptions, Issues, Dependencies) keeps a deployment honest. Pair it with a short weekly status update that leads with overall status and asks.

```text Weekly status (send every Friday)
Subject: [AI Assistant] Week 3 status: AMBER (security approval at risk)

Overall: AMBER. On track for pilot 12 Dec IF SharePoint app approval lands by Tue.

Done this week
- Eval: 87% correct+grounded on 150-question set (target 85%)
- Teams app + SSO working in test tenant

Next week
- Security tests (30 adversarial prompts), load test 20 users

Asks / decisions needed
- @IT Security: approve Graph Sites.Selected for app "kb-assistant" by Tue 3 Dec (blocks prod ingestion)

Top risks
- R1 Approval delay -> pilot slips 1 week (mitigation: escalated to CISO office, fallback: pilot on 2 sites)
```

```python raid.py
from dataclasses import dataclass
from datetime import date

@dataclass
class RaidItem:
    kind: str          # Risk | Assumption | Issue | Dependency
    title: str
    owner: str
    due: date
    impact: str        # low | medium | high
    status: str = "open"
    mitigation: str = ""

def overdue_or_high(items: list[RaidItem], today: date) -> list[RaidItem]:
    return [i for i in items if i.status == "open" and (i.due < today or i.impact == "high")]
```

# Adoption, value and growth
@template llm-python

## Measuring value and ROI
@level intermediate
@tags roi, metrics, value, adoption, business-case

Deployments get renewed and expanded when value is **measured and reported in the customer's language**. Agree metrics up front, capture the baseline, and instrument the system to report them automatically.

| Layer | Example metrics |
|---|---|
| **Adoption** | Weekly active users, % of target users, sessions per user, retention |
| **Quality** | Thumbs-up rate, [online groundedness score](#/t/agent-engineering/online-evaluation-and-a-b-testing), escalation rate |
| **Efficiency** | Handle time, time to resolution, tickets deflected |
| **Financial** | Hours saved x loaded cost, minus run cost |

```python
def monthly_roi(tickets: int, minutes_saved_per_ticket: float, loaded_cost_per_hour: float,
                monthly_run_cost: float) -> dict:
    hours_saved = tickets * minutes_saved_per_ticket / 60
    gross = hours_saved * loaded_cost_per_hour
    return {"hours_saved": round(hours_saved), "gross_value": round(gross),
            "net_value": round(gross - monthly_run_cost), "roi_x": round(gross / monthly_run_cost, 1)}

print(monthly_roi(tickets=12_000, minutes_saved_per_ticket=4.5, loaded_cost_per_hour=45, monthly_run_cost=6_500))
# {'hours_saved': 900, 'gross_value': 40500, 'net_value': 34000, 'roi_x': 6.2}
```

## Handover, enablement and feedback to product
@level intermediate
@tags handover, enablement, documentation, product-feedback

A forward-deployed engagement isn't done until the customer can **run it without you**, and the product team has learned from it. Plan handover from week one.

```mermaid
flowchart LR
    B[Build] --> DOC[Runbooks, architecture, eval set, dashboards]
    DOC --> TR[Train: users, admins, on-call]
    TR --> SH[Shadow -> reverse shadow -> handover]
    SH --> OWN[Customer owns operations]
    B --> FB[Field feedback: gaps, bugs, reusable components] --> PROD[Product roadmap]
```

```text Handover checklist
[ ] Architecture + design doc current (with decisions log)
[ ] Runbooks: deploy, rollback, rotate secrets, re-index, add data source, common incidents
[ ] Dashboards + alerts wired to customer's on-call
[ ] Golden eval set + how to run evals before every change
[ ] Cost dashboard + budget alerts
[ ] Admin training done; user guide published
[ ] Two incidents handled by customer team with you only observing (reverse shadow)
[ ] Product feedback filed: 3 feature gaps, 2 bugs, 1 reusable connector proposed
```

## Handling difficult situations
@level advanced
@tags stakeholders, escalation, conflict, scope-creep, communication

Customer-facing engineering is full of tricky moments. Have a playbook:

| Situation | What to do |
|---|---|
| **Scope creep** ("can it also do X?") | Acknowledge, capture in backlog, show impact on date/quality, let the sponsor prioritise |
| **The demo fails live** | Stay calm, explain what happened, switch to backup, follow up with root cause |
| **Model quality isn't good enough** | Show eval data, [isolate the failure mode](#/t/ai-foundations/evaluating-rag-retrieval-vs-generation) (retrieval vs generation vs data), propose options with trade-offs |
| **Security blocks go-live** | Get the specific concerns in writing, map each to a control, escalate with a plan, not a complaint |
| **Unrealistic expectations** ("100% accuracy") | Reframe on business outcome and [human-in-the-loop](#/t/agent-engineering/human-in-the-loop-design); agree on measurable thresholds |
| **Customer team disengaged** | Find the user pain champion, shorten feedback loops, make wins visible |

```text Saying no without saying no
"That's a great extension. Doing it in this phase would push the pilot by ~2 weeks and
put the security review at risk. I've added it to the phase-2 backlog with a rough estimate.
If it's more important than the pilot date, let's decide that with <sponsor> on Thursday."
```
