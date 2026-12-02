# Usage: ./deploy.ps1 -ResourceGroup rg-snippetlib -Location westeurope
param([string]$ResourceGroup = "rg-snippetlib", [string]$Location = "westeurope")
if (-not (Get-AzContext)) { Connect-AzAccount | Out-Null }
New-AzResourceGroup -Name $ResourceGroup -Location $Location -Force | Out-Null
New-AzResourceGroupDeployment -ResourceGroupName $ResourceGroup -TemplateFile ./azuredeploy.json `
  -TemplateParameterFile ./azuredeploy.parameters.json -WhatIf
if ((Read-Host "Deploy? [y/N]") -eq "y") {
  New-AzResourceGroupDeployment -ResourceGroupName $ResourceGroup -TemplateFile ./azuredeploy.json `
    -TemplateParameterFile ./azuredeploy.parameters.json
}
