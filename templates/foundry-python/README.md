---
title: Azure AI Foundry starter (Python)
summary: For Foundry projects, Agent Service, AI Search grounding, evaluation, Content Safety and tracing snippets.
---
# Azure AI Foundry starter (Python)

For Foundry projects, Agent Service, AI Search grounding, evaluation, Content Safety and tracing snippets.

**Needs:** Python 3.11+, the Azure CLI, and an Azure AI Foundry project with a model deployment. Optionally an Azure AI Search index and a Content Safety resource.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Then set up your settings:

```bash
az login
cp .env.example .env      # Foundry project endpoint: Foundry portal > your project > Overview
```

1. Paste the snippet between the markers in `main.py` and run `python main.py`.
2. `helpers.py` provides `credential`, `project` (an `AIProjectClient`), `MODEL` and `PROJECT_ENDPOINT`.
3. Your account needs the **Azure AI User** role (or higher) on the Foundry project.
4. For C# Foundry snippets, use the C# console template and run `dotnet add package Azure.AI.OpenAI` and `dotnet add package Azure.Identity`.
