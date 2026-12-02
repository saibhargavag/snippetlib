---
title: CrewAI starter
summary: For CrewAI agents, tasks, crews and flows, wired to Azure OpenAI.
---
# CrewAI starter

For CrewAI agents, tasks, crews and flows, wired to Azure OpenAI.

**Needs:** Python 3.10 to 3.13, and an Azure OpenAI deployment with its key.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Then set up your settings:

```bash
cp .env.example .env
```

1. Paste the snippet between the markers in `main.py`.
2. `llm` is ready-made from `MODEL` in `.env`. CrewAI uses LiteLLM, so Azure models are written `azure/<deployment-name>`.
3. Run `python main.py`. Crews print each agent's reasoning when `verbose=True`.
