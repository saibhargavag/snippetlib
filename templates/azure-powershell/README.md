---
title: Azure PowerShell script
summary: Signs in, selects a subscription and runs the pasted Az PowerShell snippet.
---
# Azure PowerShell script

Signs in, selects a subscription and runs the pasted Az PowerShell snippet.

**Needs:** PowerShell 7+ (`pwsh`) and the Az modules:

```powershell
Install-Module Az -Scope CurrentUser -Repository PSGallery
Install-Module Az.ResourceGraph -Scope CurrentUser     # for Resource Graph snippets
```

1. Paste the snippet between the markers in `Run-Snippet.ps1`.
2. Run it:

```powershell
pwsh ./Run-Snippet.ps1 -SubscriptionId <subscription-id>
```

The script signs you in only if needed and stops on the first error.
