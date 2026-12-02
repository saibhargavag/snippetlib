---
title: LangChain / LangGraph / LangSmith starter
summary: For LangChain, LangGraph and LangSmith snippets, with Azure OpenAI chat and embedding models ready as `llm` and `embeddings`.
---
# LangChain / LangGraph / LangSmith starter

For LangChain, LangGraph and LangSmith snippets, with Azure OpenAI chat and embedding models ready as `llm` and `embeddings`.

**Needs:** Python 3.11+, an Azure OpenAI chat + embedding deployment (or an OpenAI key), and optionally a free [LangSmith](https://smith.langchain.com) API key for tracing.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Then set up your settings:

```bash
cp .env.example .env      # fill in Azure OpenAI + LangSmith values
```

1. Paste the snippet between the markers in `main.py` and run `python main.py`.
2. `helpers.py` gives you `llm` (also called `model`), a chat model, and `embeddings`. `shared.py` adds what later snippets build on: the common LangChain/LangGraph imports, the example tools (`get_aks_version`, `list_upgrades`, `search_docs`, `scale_deployment`), a sample log source `get_run_logs(run_id)`, a small chat graph `g`, a LangSmith client `ls` and a `runbooks/` folder for the RAG snippet. Snippets that call `init_chat_model("azure_openai:gpt-4o")` also work, because the helper exports the environment variables LangChain reads. Your deployment must be named `gpt-4o`, or you can change the string to your deployment name.
3. With `LANGSMITH_TRACING=true` every run shows up in your LangSmith project.
