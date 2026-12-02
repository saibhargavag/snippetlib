#Requires -Version 7.0
#Requires -Modules Az.Accounts
param([string]$SubscriptionId)
$ErrorActionPreference = 'Stop'

if (-not (Get-AzContext)) { Connect-AzAccount | Out-Null }
if ($SubscriptionId) { Set-AzContext -Subscription $SubscriptionId | Out-Null }
Write-Host "Running in subscription: $((Get-AzContext).Subscription.Name)"

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====
