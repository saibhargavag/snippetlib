---
title: Semantic Kernel + Microsoft Agent Framework (C# and Python)
summary: For Semantic Kernel and Microsoft Agent Framework snippets in either language.
---
# Semantic Kernel + Microsoft Agent Framework (C# and Python)

For Semantic Kernel and Microsoft Agent Framework snippets in either language.

**Needs:** the Azure CLI (`az login`) and an Azure OpenAI deployment. Your account needs the **Cognitive Services OpenAI User** role.

**Python** (`python/` folder, Python 3.10+):

```bash
cd python
python3 -m venv .venv && source .venv/bin/activate
pip install --pre -r requirements.txt        # Agent Framework is in preview
export AZURE_OPENAI_ENDPOINT=https://<resource>.openai.azure.com
export AZURE_OPENAI_CHAT_DEPLOYMENT_NAME=gpt-4o-mini
python main.py
```

**C#** (`dotnet/` folder, .NET 9 SDK):

```bash
cd dotnet
export AZURE_OPENAI_ENDPOINT=https://<resource>.openai.azure.com
export AZURE_OPENAI_DEPLOYMENT=gpt-4o-mini
dotnet run
```

Paste statements into `Program.cs` and plugin classes into `Snippet.cs`. Replace hard-coded endpoints in the snippet with the `endpoint` and `deployment` variables in `Program.cs`.
