---
title: Python + Azure SDK
summary: For Azure SDK snippets (identity, Blob Storage, Key Vault), plus an Azure Functions app.
---
# Python + Azure SDK

For Azure SDK snippets (identity, Blob Storage, Key Vault), plus an Azure Functions app.

**Needs:** Python 3.11+, the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli), and an Azure subscription.

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Then set up your settings:

```bash
az login                                  # DefaultAzureCredential picks this up locally
cp .env.example .env                      # then fill in your resource URLs
```

1. Paste the snippet between the markers in `main.py`, then run `python main.py`.
2. Your account needs data-plane roles on the resources, for example **Storage Blob Data Contributor** on the storage account and **Key Vault Secrets User** on the vault.

**Azure Functions snippets** go in the `functions/` folder. You'll also need [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local) v4:

```bash
cd functions
pip install -r requirements.txt
cp local.settings.json.example local.settings.json
func start
```
