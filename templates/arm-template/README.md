---
title: ARM template + deploy scripts
summary: A valid ARM template skeleton with what-if and deploy scripts in Bash and PowerShell.
---
# ARM template + deploy scripts

A valid ARM template skeleton with what-if and deploy scripts in Bash and PowerShell.

**Needs:** the Azure CLI (or Az PowerShell), plus a subscription where you can create a resource group.

1. Paste the snippet's `parameters`, `variables`, `resources` or `outputs` into the matching blocks of `azuredeploy.json`. A storage account is included as a working example, so delete it if the snippet replaces it.
2. Put parameter values in `azuredeploy.parameters.json`.
3. Preview the change, then deploy it:

```bash
az login
./deploy.sh rg-snippetlib westeurope            # runs what-if, asks, then deploys
# PowerShell: ./deploy.ps1 -ResourceGroup rg-snippetlib -Location westeurope
```

4. Clean up with `az group delete -n rg-snippetlib --yes --no-wait`.
