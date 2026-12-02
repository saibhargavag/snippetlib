---
title: Azure DevOps REST API starter (Python + PowerShell)
summary: Authenticated helpers for the Azure DevOps REST API, using a PAT or Entra ID, in Python and PowerShell.
---
# Azure DevOps REST API starter (Python + PowerShell)

Authenticated helpers for the Azure DevOps REST API, using a PAT or Entra ID, in Python and PowerShell.

**Needs:** Python 3.11+ and/or PowerShell 7+, and either a Personal Access Token (PAT) or the Azure CLI signed in to an account with access to the org.

```bash
cp .env.example .env      # set ADO_ORG_URL and ADO_PROJECT; ADO_PAT is optional
```

**Python:**

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

Paste the snippet into `main.py`. The helper `ado(method, path, **kwargs)` calls `{ADO_ORG_URL}/{path}` with auth and `api-version` already set, and `session`, `ORG_URL` and `PROJECT` are available too. Snippets that build full URLs themselves use `ORG`, `PROJECT` and `headers()`, which the helper also provides, so you can paste them without the authentication snippet. Run `python main.py`.

**PowerShell:** paste the snippet into `Run.ps1` and run `pwsh ./Run.ps1`. `$Headers`, `$OrgUrl`, `$Org` and `$Project` are set for you by `ado.ps1` (PowerShell variable names are not case-sensitive, so a snippet's `$headers`, `$org` and `$project` are the same variables).

If `ADO_PAT` is empty, both helpers get an Entra ID token from `az account get-access-token`, so no PAT is needed.
