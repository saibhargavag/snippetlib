---
title: Python LLM and agent starter
summary: For LLM, RAG, tool-calling, agent, guardrail, eval and feedback snippets. Gives you a ready client plus llm(), ask(), chat() and embed() helpers.
---
# Python LLM and agent starter

For LLM, RAG, tool-calling, agent, guardrail, eval and feedback snippets. Gives you a ready client plus llm(), ask(), chat() and embed() helpers.

**Needs:** Python 3.11+ and either an Azure OpenAI resource with a chat deployment and an embedding deployment, or an OpenAI API key.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Then set up your settings:

```bash
cp .env.example .env      # fill in endpoint + deployment names
az login                  # only for keyless Entra ID sign-in
```

1. Paste the snippet between the markers in `main.py`.
2. `helpers.py` already provides what most snippets assume:
   - `client` / `aoai` (sync) and `aclient` (async) OpenAI clients
   - `MODEL` and `EMBED_MODEL` deployment names
   - `chat(messages)`, `llm(prompt)` and `ask_sync(prompt)` return text; `await ask(prompt)` is the async version
   - `raw_llm(messages, tools=...)` returns the full response object (tool calls, usage). Pass it wherever an agent snippet takes an `llm` argument, for example `Harness(llm=raw_llm, ...)`
   - `embed(text)` returns a numpy vector; `cosine(a, b)` compares two vectors
   - `setup_tracing()` turns on OpenTelemetry
   - `@tool` and `REGISTRY` come from the Tool design section, so later tool snippets can use them
3. Where a snippet hard-codes `model="gpt-4o"`, use `model=MODEL` or name your deployment `gpt-4o`.
4. Run it with `python main.py`.

If a snippet defines its own `client = AzureOpenAI(...)`, that's fine: it simply replaces the helper's client. Names like `k8s`, `ado_client`, `runbooks`, `get_run_logs()`, `audit_log()`, `notify_teams()` or `feedback_store` stand for your own systems. `fakes.py` has small in-memory versions of them and `main.py` already imports them, so tool and agent snippets run as pasted; swap in real clients when you build for real. `fakes.py` also has `ListStore`, `TraceStore` and `DictIndex` for the feedback and ingestion snippets.
