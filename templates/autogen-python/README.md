---
title: AutoGen AgentChat starter
summary: For AutoGen teams and group chats, with an Azure OpenAI model client ready as `model`.
---
# AutoGen AgentChat starter

For AutoGen teams and group chats, with an Azure OpenAI model client ready as `model`.

**Needs:** Python 3.10+ and an Azure OpenAI deployment.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Then set up your settings:

```bash
cp .env.example .env      # leave the key empty to use `az login`
```

1. Paste the snippet between the markers in `main.py`.
2. `model` (also called `model_client`) is ready-made. If the snippet creates its own `AzureOpenAIChatCompletionClient`, delete its version or keep it with your values.
3. Run `python main.py`. Snippets end with `asyncio.run(...)`, which starts the team.
