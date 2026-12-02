---
id: azure-infra
title: Azure Infrastructure as Code
subtitle: ARM templates, Terraform and Azure PowerShell for repeatable, secure Azure environments
icon: Az
color: #0078d4
order: 4
template: terraform-azure
---
Infrastructure as Code (IaC) describes cloud resources in files you version, review and deploy through pipelines. This topic shows the same ideas in **ARM templates** (Azure native JSON), **Terraform** (multi-cloud HCL) and **Azure PowerShell** (imperative automation).

# Foundations
@template none

## Azure resource hierarchy and IaC workflow
@level beginner
@tags azure, management-groups, subscriptions, resource-groups, iac

Azure organizes resources as **Management groups → Subscriptions → Resource groups → Resources**. Each level has a job: management groups apply policy and access to many subscriptions at once, a subscription is a billing and quota boundary, and a resource group holds resources that share a lifecycle (deployed and deleted together). Policy and RBAC assigned at a level are **inherited** by everything below it.

**Infrastructure as Code** means the files in Git are the source of truth for what exists. Good IaC is **declarative** (you describe the end state, not the steps) and **idempotent** (running it twice changes nothing the second time), which is what makes it safe to run from a pipeline on every merge. The workflow in the second diagram is the same whichever tool you use: review the change, preview it against the real environment, approve, deploy, and check regularly for **drift** (changes made outside the code).

```mermaid
flowchart TB
    T[Tenant root group] --> MG1[MG: Platform] & MG2[MG: Landing zones]
    MG2 --> S1[Sub: prod] & S2[Sub: dev]
    S1 --> RG1[rg-app-prod] --> R1[App Service] & R2[SQL DB] & R3[Key Vault]
    S2 --> RG2[rg-app-dev]
```

```mermaid
flowchart LR
    C[Code: ARM / TF] --> PR[Pull request + review] --> V[Validate / plan / what-if] --> A{Approve} --> D[Deploy] --> M[Drift check]
```

## ARM vs Bicep vs Terraform
@level beginner
@tags arm, bicep, terraform, comparison

| | ARM JSON | Bicep | Terraform |
|---|---|---|---|
| Language | JSON | DSL that compiles to ARM | HCL |
| State | Azure is the state | Azure is the state | State file (store remotely) |
| Preview | `what-if` | `what-if` | `plan` |
| Scope | Azure only | Azure only | Multi-cloud + SaaS providers |
| New Azure features | Day 0 | Day 0 | Via azurerm/azapi provider |

Many teams pick **Terraform** for multi-cloud estates and **ARM/Bicep** for Azure-only teams. Know how to read ARM regardless: every Azure deployment, portal export and Bicep file ends up as ARM JSON.

The **State** row is the difference with the most day-to-day impact. ARM and Bicep compare your template with what Azure reports right now. Terraform compares your configuration with its own **state file**, a record of what it created. That makes Terraform's plan precise and lets it delete what you remove from the code, but the state file must be stored remotely, locked during runs and protected, because it can contain secrets.


# ARM templates
@template arm-template

## ARM template anatomy
@level beginner
@tags arm, template, parameters, variables, outputs

An ARM template is a JSON document with four main parts: `parameters` (inputs that differ per environment), `variables` (values computed once and reused), `resources` (what to deploy) and `outputs` (values handed back to the caller, such as an ID or endpoint).

Anything in square brackets is an **expression** evaluated at deployment time: `"[parameters('sku')]"` reads a parameter, `resourceGroup().location` returns the target group's region, and `uniqueString(resourceGroup().id)` produces a short hash that is the same on every run for the same resource group. That last one is how the template below gets a storage account name that is globally unique yet stable, so redeploying updates the same account instead of creating a new one.

Every resource needs a `type`, an `apiVersion` (which version of that resource's schema you are using), a `name` and usually a `location`. Constrain inputs with `allowedValues`, `minLength` and `maxLength` so mistakes fail before anything is deployed.

```json storage.json
{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "prefix": { "type": "string", "maxLength": 11 },
    "sku": { "type": "string", "defaultValue": "Standard_LRS", "allowedValues": ["Standard_LRS", "Standard_ZRS"] },
    "location": { "type": "string", "defaultValue": "[resourceGroup().location]" }
  },
  "variables": {
    "storageName": "[toLower(concat(parameters('prefix'), uniqueString(resourceGroup().id)))]"
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2023-05-01",
      "name": "[variables('storageName')]",
      "location": "[parameters('location')]",
      "sku": { "name": "[parameters('sku')]" },
      "kind": "StorageV2",
      "properties": {
        "minimumTlsVersion": "TLS1_2",
        "allowBlobPublicAccess": false,
        "supportsHttpsTrafficOnly": true
      }
    }
  ],
  "outputs": {
    "storageId": { "type": "string", "value": "[resourceId('Microsoft.Storage/storageAccounts', variables('storageName'))]" }
  }
}
```

## Deploy ARM with what-if
@level beginner
@tags arm, deploy, what-if, cli, powershell

Always preview with **what-if** before deploying. It compares the template with what exists and lists what would be created (`+`), modified (`~`), deleted (`-`) or left alone, without changing anything.

Two deployment modes exist. `Incremental` (the default) adds and updates what is in the template and leaves everything else in the resource group alone. `Complete` also **deletes** resources that are in the group but not in the template, so use it only when the template truly describes the whole group.

Keep one template and a **parameter file per environment**, so dev and prod differ only in values. Give each deployment a unique name: the history under the resource group's *Deployments* blade then shows every run and its outputs.

```json storage.parameters.prod.json
{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#",
  "contentVersion": "1.0.0.0",
  "parameters": { "prefix": { "value": "stprod" }, "sku": { "value": "Standard_ZRS" } }
}
```

```bash Azure CLI
az group create -n rg-app-prod -l westeurope
az deployment group what-if -g rg-app-prod -f storage.json -p @storage.parameters.prod.json
az deployment group create -g rg-app-prod -f storage.json -p @storage.parameters.prod.json \
  --name "storage-$(date +%Y%m%d%H%M)"
```

```powershell Azure PowerShell
New-AzResourceGroup -Name rg-app-prod -Location westeurope -Force
$params = @{ ResourceGroupName = 'rg-app-prod'; TemplateFile = 'storage.json'; TemplateParameterFile = 'storage.parameters.prod.json' }
Get-AzResourceGroupDeploymentWhatIfResult @params
New-AzResourceGroupDeployment @params -Name "storage-$(Get-Date -Format yyyyMMddHHmm)"
```

## Dependencies, copy loops and conditions
@level intermediate
@tags arm, dependson, copy, loops, condition

Three constructs turn a flat list of resources into something flexible:

- **`dependsOn`** controls order. ARM deploys resources in parallel unless one depends on another. Referencing a resource in the same template with `reference()` creates the dependency implicitly; otherwise declare it.
- **`copy`** is ARM's loop: it creates N copies of a resource, or of a property inside a resource as below, where one array parameter becomes the VNet's subnets. `copyIndex('subnets')` is the current position.
- **`condition`** deploys a resource only when the expression is true: one template, optional parts.

The snippet shows the `parameters` and `resources` parts of a template; paste them into the matching blocks of `azuredeploy.json` in the ARM starter.

```json
{
  "parameters": {
    "subnets": { "type": "array", "defaultValue": [ { "name": "app", "prefix": "10.0.1.0/24" }, { "name": "data", "prefix": "10.0.2.0/24" } ] },
    "deployBastion": { "type": "bool", "defaultValue": false }
  },
  "resources": [
    {
      "type": "Microsoft.Network/virtualNetworks",
      "apiVersion": "2024-01-01",
      "name": "vnet-app",
      "location": "[resourceGroup().location]",
      "properties": {
        "addressSpace": { "addressPrefixes": ["10.0.0.0/16"] },
        "copy": [
          {
            "name": "subnets",
            "count": "[length(parameters('subnets'))]",
            "input": {
              "name": "[parameters('subnets')[copyIndex('subnets')].name]",
              "properties": { "addressPrefix": "[parameters('subnets')[copyIndex('subnets')].prefix]" }
            }
          }
        ]
      }
    },
    {
      "condition": "[parameters('deployBastion')]",
      "type": "Microsoft.Network/publicIPAddresses",
      "apiVersion": "2024-01-01",
      "name": "pip-bastion",
      "location": "[resourceGroup().location]",
      "sku": { "name": "Standard" },
      "properties": { "publicIPAllocationMethod": "Static" },
      "dependsOn": [ "[resourceId('Microsoft.Network/virtualNetworks', 'vnet-app')]" ]
    }
  ]
}
```

## Linked templates and Key Vault references
@level advanced
@tags arm, modules, linked-templates, keyvault, secrets

Split large templates into **linked templates** (modules): a parent template contains a `Microsoft.Resources/deployments` resource that deploys a child template and passes it parameters. Teams can then own and version their module separately.

Never put secrets in parameter files or pipeline variables that end up in logs. Pass a **Key Vault reference** instead, as below: at deploy time ARM reads the secret from the vault and hands it to the child template's `securestring` parameter, so the value never appears in your repo or deployment history. Two prerequisites: the vault has `enabledForTemplateDeployment` set, and the identity running the deployment is allowed to read the secret.

```json main.json (excerpt)
{
  "type": "Microsoft.Resources/deployments",
  "apiVersion": "2022-09-01",
  "name": "sqlModule",
  "properties": {
    "mode": "Incremental",
    "templateLink": { "relativePath": "modules/sql.json" },
    "parameters": {
      "adminLogin": { "value": "sqladmin" },
      "adminPassword": {
        "reference": {
          "keyVault": { "id": "/subscriptions/<sub>/resourceGroups/rg-sec/providers/Microsoft.KeyVault/vaults/kv-snippets" },
          "secretName": "sql-admin-password"
        }
      }
    }
  }
}
```

> **Template specs** (`az ts create`) let you publish versioned ARM templates inside Azure and share them through RBAC, a simple internal module registry.


# Terraform

## Terraform workflow and project layout
@level beginner
@tags terraform, workflow, init, plan, apply

Terraform compares three things: your **configuration** (the `.tf` files: what you want), its **state** (what it created last time) and the **real resources** (refreshed from Azure). The difference becomes a **plan**, which lists every create (`+`), in-place update (`~`), destroy (`-`) and replace (`-/+`) before anything happens.

The core loop:

1. `terraform init` downloads providers and modules and connects to the backend. Run it again whenever those change.
2. `terraform plan -out=tfplan` previews and saves the plan. **Read it**, especially any destroy or replace.
3. `terraform apply tfplan` applies exactly the plan you reviewed, not a fresh one.

Keep environments separate (one state per environment), either as one root module with a `.tfvars` file per environment, as below, or as a folder per environment. Commit `.terraform.lock.hcl` so everyone uses the same provider versions; never commit `.terraform/` or state files.

```mermaid
flowchart LR
    W[Write .tf] --> I[terraform init] --> F[fmt + validate] --> P[terraform plan] --> R{Review} --> A[terraform apply] --> S[(Remote state)]
    S -.refresh.-> P
```

```text Layout
infra/
  main.tf          # resources / module calls
  variables.tf     # inputs
  outputs.tf       # outputs
  providers.tf     # provider + backend
  envs/
    dev.tfvars
    prod.tfvars
  modules/
    network/
```

```bash
terraform init
terraform fmt -recursive && terraform validate
terraform plan -var-file=envs/dev.tfvars -out=tfplan
terraform apply tfplan
terraform output -json
terraform destroy -var-file=envs/dev.tfvars     # tear down (careful!)
```

## Provider, backend and first resources
@level beginner
@tags terraform, azurerm, backend, state, resource-group

A **provider** is the plugin that knows how to talk to a platform's API; `azurerm` covers Azure. Pin its version (`~> 4.0` accepts 4.x but not 5.0) so an upgrade is a deliberate change, not a surprise.

The **backend** decides where state lives. The default is a local file, which works for one person on one laptop and nothing else. A **remote backend** in Azure Storage gives the team one shared state, takes a blob lease as a **lock** so two runs cannot corrupt it, and keeps state (which can contain secrets) out of Git. With `use_azuread_auth` the backend uses your Entra identity (needs *Storage Blob Data Contributor* on the container) instead of a storage key. The state storage account must exist first; create it once with the CLI.

Resources reference each other by attribute, as in `azurerm_resource_group.app.name`. Terraform derives the creation order from those references, so you rarely need `depends_on`.

```hcl providers.tf
terraform {
  required_version = ">= 1.9"
  required_providers {
    azurerm = { source = "hashicorp/azurerm", version = "~> 4.0" }
  }
  backend "azurerm" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "sttfstate001"
    container_name       = "tfstate"
    key                  = "app/dev.tfstate"
    use_azuread_auth     = true
  }
}

provider "azurerm" {
  features {}
  subscription_id = var.subscription_id
}
```

```hcl main.tf
resource "azurerm_resource_group" "app" {
  name     = "rg-${var.app}-${var.env}"
  location = var.location
  tags     = local.tags
}

resource "azurerm_storage_account" "data" {
  name                            = "st${var.app}${var.env}001"
  resource_group_name             = azurerm_resource_group.app.name
  location                        = azurerm_resource_group.app.location
  account_tier                    = "Standard"
  account_replication_type        = "ZRS"
  min_tls_version                 = "TLS1_2"
  allow_nested_items_to_be_public = false
  tags                            = local.tags
}
```

## Variables, locals and outputs
@level beginner
@tags terraform, variables, locals, outputs, validation

**Variables** are a module's inputs, **locals** are named expressions you reuse inside it, and **outputs** are the values it hands back to a caller or pipeline. Think function parameters, local variables and return values.

Give every variable a `type`, and add `validation` where only certain values make sense, so a typo fails at plan time with your message instead of halfway through an apply with Azure's. Values come from, in increasing priority: the `default`, `terraform.tfvars`, `-var-file`, `-var` and `TF_VAR_name` environment variables.

`sensitive = true` hides a value in plan and apply output. It is still stored in plain text in the state file, which is one more reason to protect the state.

```hcl variables.tf
variable "subscription_id" { type = string }
variable "app"      { type = string }
variable "env" {
  type = string
  validation {
    condition     = contains(["dev", "test", "prod"], var.env)
    error_message = "env must be dev, test or prod."
  }
}
variable "location" {
  type    = string
  default = "westeurope"
}

locals {
  tags = { app = var.app, env = var.env, managedBy = "terraform" }
}
```

```hcl outputs.tf
output "storage_account_id" { value = azurerm_storage_account.data.id }
output "primary_key" {
  value     = azurerm_storage_account.data.primary_access_key
  sensitive = true
}
```

```hcl envs/prod.tfvars
app      = "snip"
env      = "prod"
location = "westeurope"
```

## Loops and conditionals: count, for_each, dynamic
@level intermediate
@tags terraform, for_each, count, dynamic, conditionals

Three constructs remove copy-paste:

- **`for_each`** creates one instance per item of a map or set. Instances are addressed by **key** (`azurerm_subnet.this["app"]`), so adding or removing one item touches only that item.
- **`count`** creates N instances addressed by **index** (`[0]`, `[1]`). Removing an item from the middle of a list shifts every later index, and Terraform then destroys and recreates resources you never meant to touch. Keep `count` for the on/off case: `count = condition ? 1 : 0`.
- **`dynamic`** generates repeated *nested blocks* inside a resource, such as the security rules below.

The snippet assumes a virtual network named `azurerm_virtual_network.app` exists in your configuration.

```hcl
variable "subnets" {
  default = {
    app  = { prefix = "10.0.1.0/24", service_endpoints = ["Microsoft.Storage"] }
    data = { prefix = "10.0.2.0/24", service_endpoints = [] }
  }
}

resource "azurerm_subnet" "this" {
  for_each             = var.subnets
  name                 = "snet-${each.key}"
  resource_group_name  = azurerm_resource_group.app.name
  virtual_network_name = azurerm_virtual_network.app.name
  address_prefixes     = [each.value.prefix]
  service_endpoints    = each.value.service_endpoints
}

resource "azurerm_public_ip" "bastion" {
  count               = var.env == "prod" ? 1 : 0      # conditional resource
  name                = "pip-bastion"
  resource_group_name = azurerm_resource_group.app.name
  location            = var.location
  allocation_method   = "Static"
  sku                 = "Standard"
}

resource "azurerm_network_security_group" "app" {
  name                = "nsg-app"
  resource_group_name = azurerm_resource_group.app.name
  location            = var.location
  dynamic "security_rule" {
    for_each = { https = 443, http = 80 }
    content {
      name                       = "allow-${security_rule.key}"
      priority                   = 100 + security_rule.value
      direction                  = "Inbound"
      access                     = "Allow"
      protocol                   = "Tcp"
      source_port_range          = "*"
      destination_port_range     = tostring(security_rule.value)
      source_address_prefix      = "*"
      destination_address_prefix = "*"
    }
  }
}
```

## Modules
@level intermediate
@tags terraform, modules, reuse, registry

A **module** is a folder of `.tf` files with inputs (variables) and outputs: Terraform's unit of reuse. The folder you run `terraform` in is the *root module*; it calls *child modules* with a `module` block and reads their outputs as `module.<name>.<output>`.

Wrap your organization's standards (naming, tags, diagnostics, private endpoints) in modules so teams get secure defaults without knowing every setting. Keep modules small and focused, expose only the inputs callers really need, and **pin versions** when the source is a registry or Git repository (`version = "~> 1.2"` or `?ref=v1.2.0`) so a module change cannot alter every environment at once. Azure Verified Modules (AVM) are Microsoft-maintained modules worth checking before you write your own.

The second tab assumes a Key Vault named `azurerm_key_vault.app` in your configuration.

```hcl modules/webapp/main.tf
variable "name" {}
variable "resource_group_name" {}
variable "location" {}
variable "sku" { default = "P1v3" }

resource "azurerm_service_plan" "this" {
  name                = "asp-${var.name}"
  resource_group_name = var.resource_group_name
  location            = var.location
  os_type             = "Linux"
  sku_name            = var.sku
}

resource "azurerm_linux_web_app" "this" {
  name                = "app-${var.name}"
  resource_group_name = var.resource_group_name
  location            = var.location
  service_plan_id     = azurerm_service_plan.this.id
  https_only          = true
  identity { type = "SystemAssigned" }
  site_config {
    application_stack { python_version = "3.12" }
    minimum_tls_version = "1.2"
  }
}

output "principal_id" { value = azurerm_linux_web_app.this.identity[0].principal_id }
```

```hcl main.tf
module "api" {
  source              = "./modules/webapp"
  name                = "snip-api-${var.env}"
  resource_group_name = azurerm_resource_group.app.name
  location            = var.location
}

resource "azurerm_role_assignment" "api_kv" {
  scope                = azurerm_key_vault.app.id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = module.api.principal_id
}
```

## State operations, import and drift
@level advanced
@tags terraform, state, import, moved, drift

State maps each resource address in your code (`azurerm_storage_account.data`) to a real Azure resource ID. Three situations need you to manage that mapping deliberately:

- **Adopting existing resources.** An `import` block tells Terraform "this address is that existing resource", so it is managed from now on instead of being created a second time. `plan -generate-config-out` even drafts the matching configuration.
- **Refactoring.** Renaming a resource or moving it into a module changes its address, and Terraform would destroy the old one and create a new one. A `moved` block records the rename so nothing is touched.
- **Drift.** Someone changes a resource in the portal. A scheduled `terraform plan -detailed-exitcode` detects it: exit code 0 means no changes, 2 means the real world differs from the code.

`lifecycle` settings guard special cases: `prevent_destroy` makes any plan that would delete the resource fail, and `ignore_changes` stops Terraform from reverting a field that something else legitimately manages. Avoid editing state by hand; prefer these blocks, which are reviewed like any other code.

```hcl
import {
  to = azurerm_resource_group.legacy
  id = "/subscriptions/<sub>/resourceGroups/rg-legacy"
}

moved {
  from = azurerm_storage_account.data
  to   = module.storage.azurerm_storage_account.this
}

resource "azurerm_key_vault" "app" {
  # ...
  lifecycle {
    prevent_destroy = true          # guard critical resources
    ignore_changes  = [tags["lastUpdated"]]
  }
}
```

```bash
terraform state list
terraform state show azurerm_storage_account.data
terraform plan -generate-config-out=generated.tf     # write config for import blocks
terraform plan -detailed-exitcode -var-file=envs/prod.tfvars; echo "exit=$?"   # 2 = drift
```

## AKS cluster with Terraform
@level advanced
@tags terraform, aks, kubernetes, log-analytics

A production-leaning AKS definition. What each choice buys you:

| Setting | Why |
|---|---|
| `identity { type = "SystemAssigned" }` | The cluster manages Azure resources with a managed identity, with no service principal secret to rotate |
| `oidc_issuer_enabled` + `workload_identity_enabled` | Pods can get Entra ID tokens without stored secrets |
| `auto_scaling_enabled`, `min_count`, `max_count` | Nodes are added when pods can't be scheduled and removed when idle |
| `zones = ["1", "2", "3"]` | Nodes are spread over availability zones, so one zone failing does not take the cluster down |
| `network_plugin_mode = "overlay"` | Pods get IPs from a private overlay range instead of consuming VNet addresses |
| `oms_agent` | Container logs and metrics flow to Log Analytics |
| `AcrPull` role assignment | The kubelet identity can pull images from your registry without image pull secrets |

The snippet assumes `azurerm_container_registry.acr` exists in your configuration.

```hcl
resource "azurerm_log_analytics_workspace" "aks" {
  name                = "log-aks-${var.env}"
  resource_group_name = azurerm_resource_group.app.name
  location            = var.location
  retention_in_days   = 30
}

resource "azurerm_kubernetes_cluster" "aks" {
  name                      = "aks-${var.app}-${var.env}"
  resource_group_name       = azurerm_resource_group.app.name
  location                  = var.location
  dns_prefix                = "aks-${var.app}-${var.env}"
  oidc_issuer_enabled       = true
  workload_identity_enabled = true

  default_node_pool {
    name                 = "system"
    vm_size              = "Standard_D4s_v5"
    auto_scaling_enabled = true
    min_count            = 2
    max_count            = 5
    zones                = ["1", "2", "3"]
  }

  identity { type = "SystemAssigned" }

  network_profile {
    network_plugin      = "azure"
    network_plugin_mode = "overlay"
  }

  oms_agent { log_analytics_workspace_id = azurerm_log_analytics_workspace.aks.id }
}

resource "azurerm_role_assignment" "acr_pull" {
  scope                = azurerm_container_registry.acr.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_kubernetes_cluster.aks.kubelet_identity[0].object_id
}
```


# Azure PowerShell automation
@template azure-powershell

## Az PowerShell essentials
@level beginner
@tags powershell, az-module, login, context

The **Az** module manages Azure from PowerShell. Its big advantage over text-based CLIs is that cmdlets return **objects**, not strings: you filter with `Where-Object`, pick properties with `Select-Object`, sort, group and export, all without parsing text.

Every cmdlet runs against the current **context** (the signed-in account plus the selected subscription). Check it with `Get-AzContext` before running anything that changes resources; being in the wrong subscription is the classic mistake. Add `-WhatIf` to a changing cmdlet to see what it would do without doing it.

```powershell
Install-Module Az -Scope CurrentUser -Repository PSGallery
Connect-AzAccount                                  # interactive; -Identity inside Azure
Set-AzContext -Subscription 'Production'
Get-AzContext

Get-AzResourceGroup | Select-Object ResourceGroupName, Location | Sort-Object Location
Get-AzVM -Status | Where-Object PowerState -eq 'VM running' |
    Select-Object Name, ResourceGroupName, @{n='Size';e={$_.HardwareProfile.VmSize}}

Get-AzResource -ResourceType 'Microsoft.Storage/storageAccounts' |
    Export-Csv storage-accounts.csv -NoTypeInformation
```

## Tag governance report
@level intermediate
@tags powershell, tags, governance, report

Tags are key/value labels on resources. They drive cost allocation ("which team pays for this?"), ownership and automation, but only if they are applied consistently. This script reports every resource missing a required tag, then shows how to add a default without disturbing existing tags.

`Update-AzTag -Operation Merge` adds or updates the given tags and keeps the rest; `Replace` would wipe the others. Tags are **not inherited** from the resource group, so each resource needs its own (or use Azure Policy to inherit or require them, see *Azure Policy as code*).

```powershell
$required = 'owner', 'costCenter', 'env'

$missing = Get-AzResource | ForEach-Object {
    $tags = $_.Tags ?? @{}
    $absent = $required | Where-Object { -not $tags.ContainsKey($_) }
    if ($absent) {
        [pscustomobject]@{ Name = $_.Name; Type = $_.ResourceType; Group = $_.ResourceGroupName; Missing = $absent -join ',' }
    }
}
$missing | Format-Table -AutoSize
$missing | Export-Csv missing-tags.csv -NoTypeInformation

# Merge default tags onto one resource group's resources
Get-AzResource -ResourceGroupName rg-app-dev | ForEach-Object {
    Update-AzTag -ResourceId $_.ResourceId -Tag @{ env = 'dev' } -Operation Merge | Out-Null
}
```

## Start and stop VMs on a schedule
@level intermediate
@tags powershell, automation, runbook, vm, cost, managed-identity

Stopping dev VMs out of hours is an easy cost win. Run this as an **Azure Automation runbook** (or a Function) on a schedule, under a **managed identity** that has *Virtual Machine Contributor* on the target scope, so no credentials are stored anywhere.

Only a **deallocated** VM stops compute billing. `Stop-AzVM` deallocates by default; shutting down from inside the guest OS leaves the VM allocated and billed. The script opts VMs in by tag, runs in parallel with a throttle, and uses `-NoWait` so it does not block on each VM. `$using:Action` is how a variable from the outer script is read inside a `-Parallel` block.

```powershell
param(
    [ValidateSet('Start','Stop')] [string] $Action = 'Stop',
    [string] $TagName = 'autoShutdown',
    [string] $TagValue = 'true'
)

Connect-AzAccount -Identity | Out-Null

$vms = Get-AzVM -Status | Where-Object { $_.Tags -and $_.Tags[$TagName] -eq $TagValue }   # untagged VMs have no Tags
$vms | ForEach-Object -Parallel {
    if ($using:Action -eq 'Stop' -and $_.PowerState -eq 'VM running') {
        Stop-AzVM -Name $_.Name -ResourceGroupName $_.ResourceGroupName -Force -NoWait
        "Stopping $($_.Name)"
    }
    elseif ($using:Action -eq 'Start' -and $_.PowerState -ne 'VM running') {
        Start-AzVM -Name $_.Name -ResourceGroupName $_.ResourceGroupName -NoWait
        "Starting $($_.Name)"
    }
} -ThrottleLimit 10
```

## Query everything with Resource Graph
@level intermediate
@tags resource-graph, kql, inventory, powershell, cli

**Azure Resource Graph** is an index of all your resources that you query with KQL. One query spans every subscription you can read and returns in seconds, where looping over subscriptions with `Get-AzResource` takes minutes. Ideal for inventory, compliance and cost hunting (unattached disks, public IPs with nothing attached, resources without tags).

A KQL query reads top to bottom as a pipeline: start from a table (`Resources`), then `where` filters rows, `project` picks columns, `summarize` aggregates and `order by` sorts. Use `=~` for case-insensitive comparison, since resource types are stored in mixed case.

```powershell
# Install-Module Az.ResourceGraph
$query = @"
Resources
| where type =~ 'microsoft.compute/disks'
| where properties.diskState == 'Unattached'
| project name, resourceGroup, subscriptionId, sizeGB = properties.diskSizeGB, sku = sku.name
"@
Search-AzGraph -Query $query -First 1000 | Format-Table
```

```bash Azure CLI
az graph query -q "Resources | summarize count() by type | order by count_ desc | take 10" -o table
```


# Identity, networking and governance
@template terraform-azure, azure-powershell

## RBAC role assignments and managed identities
@level intermediate
@tags rbac, managed-identity, least-privilege, security

A role assignment has three parts: **who** (a principal: user, group or managed identity), **what** (a role definition: a set of allowed actions) and **where** (a scope: management group, subscription, resource group or a single resource). Least privilege means the narrowest role at the narrowest scope that still works.

Prefer **managed identities** over secrets: Azure creates and rotates the credential, and your code never sees it. A *system-assigned* identity belongs to one resource and is deleted with it; a *user-assigned* identity is a resource of its own that several apps can share and that survives redeployments.

Control plane and data plane are separate. *Contributor* lets an identity manage a storage account but **not read its blobs**; that needs a data role such as *Storage Blob Data Reader*. Role assignments can take a few minutes to take effect.

```hcl Terraform
resource "azurerm_user_assigned_identity" "app" {
  name                = "id-${var.app}-${var.env}"
  resource_group_name = azurerm_resource_group.app.name
  location            = var.location
}

resource "azurerm_role_assignment" "blob_reader" {
  scope                = azurerm_storage_account.data.id
  role_definition_name = "Storage Blob Data Reader"
  principal_id         = azurerm_user_assigned_identity.app.principal_id
}
```

```powershell PowerShell
$id = New-AzUserAssignedIdentity -ResourceGroupName rg-app-dev -Name id-app-dev -Location westeurope
$st = Get-AzStorageAccount -ResourceGroupName rg-app-dev -Name stsnipdev001
New-AzRoleAssignment -ObjectId $id.PrincipalId -RoleDefinitionName 'Storage Blob Data Reader' -Scope $st.Id
```

## Private endpoints and network isolation
@level advanced
@tags private-endpoint, networking, private-dns, security

By default a PaaS service (Storage, Key Vault, SQL, Azure OpenAI) is reached over its public endpoint. A **private endpoint** gives it a network interface with a private IP inside your VNet, so traffic never leaves your network.

The part people miss is **DNS**. Clients keep using the normal hostname (`kv-snippets.vault.azure.net`), so that name must now resolve to the private IP. A **private DNS zone** (`privatelink.vaultcore.azure.net`) linked to the VNet does that, and the `private_dns_zone_group` block registers the endpoint's record in it automatically. Each service has its own zone name and sub-resource (`vault`, `blob`, `sqlServer`...).

Finally, disable public network access on the service; otherwise the private endpoint is an extra door, not the only one. If a client still gets a public IP from `nslookup`, the zone is not linked to that client's VNet.

```mermaid
flowchart LR
    subgraph VNet["VNet 10.0.0.0/16"]
      App[App / AKS] -->|kv-snippets.vault.azure.net| DNS[Private DNS zone<br/>privatelink.vaultcore.azure.net]
      DNS -->|10.0.2.5| PE[Private endpoint]
    end
    PE --> KV[(Key Vault<br/>public access: disabled)]
```

```hcl
resource "azurerm_private_dns_zone" "kv" {
  name                = "privatelink.vaultcore.azure.net"
  resource_group_name = azurerm_resource_group.app.name
}

resource "azurerm_private_dns_zone_virtual_network_link" "kv" {
  name                  = "kv-link"
  resource_group_name   = azurerm_resource_group.app.name
  private_dns_zone_name = azurerm_private_dns_zone.kv.name
  virtual_network_id    = azurerm_virtual_network.app.id
}

resource "azurerm_private_endpoint" "kv" {
  name                = "pe-kv"
  resource_group_name = azurerm_resource_group.app.name
  location            = var.location
  subnet_id           = azurerm_subnet.this["data"].id
  private_service_connection {
    name                           = "kv"
    private_connection_resource_id = azurerm_key_vault.app.id
    subresource_names              = ["vault"]
    is_manual_connection           = false
  }
  private_dns_zone_group {
    name                 = "kv"
    private_dns_zone_ids = [azurerm_private_dns_zone.kv.id]
  }
}
```

## Diagnostic settings for everything
@level intermediate
@tags diagnostics, log-analytics, monitoring, observability

Azure resources produce **resource logs** (who read which secret, which requests were denied) and metrics, but resource logs are discarded unless a **diagnostic setting** routes them somewhere. Without one you have no audit trail when an incident happens.

Send them to a central Log Analytics workspace for querying and alerting. Because it is easy to forget, enforce it: build it into your Terraform modules, or use a `deployIfNotExists` policy that adds the setting to every new resource. The data source below lists the log categories a resource type supports, so the same block works for any resource. The snippet assumes `azurerm_key_vault.app` and `azurerm_log_analytics_workspace.platform` exist in your configuration.

```hcl
data "azurerm_monitor_diagnostic_categories" "kv" {
  resource_id = azurerm_key_vault.app.id
}

resource "azurerm_monitor_diagnostic_setting" "kv" {
  name                       = "to-log-analytics"
  target_resource_id         = azurerm_key_vault.app.id
  log_analytics_workspace_id = azurerm_log_analytics_workspace.platform.id

  dynamic "enabled_log" {
    for_each = data.azurerm_monitor_diagnostic_categories.kv.log_category_types
    content { category = enabled_log.value }
  }
  enabled_metric { category = "AllMetrics" }
}
```

## Azure Policy as code
@level advanced
@tags policy, governance, compliance, terraform

RBAC controls *who* can act; **Azure Policy** controls *what* is allowed to exist, whoever creates it. A policy **definition** is a rule (`if` a resource matches this, `then` apply this effect), and an **assignment** applies it to a scope, where it is inherited by everything below.

| Effect | What happens |
|---|---|
| `audit` | The resource is allowed but flagged as non-compliant |
| `deny` | The create or update request is rejected |
| `modify` | Properties such as tags are added or changed on the way in |
| `deployIfNotExists` | A related resource (for example a diagnostic setting) is deployed automatically |

Roll out in two steps: assign with `audit` first to see what would break, fix or exempt those resources, then switch to `deny`. Hundreds of built-in definitions exist, so check for one before writing your own.

```hcl
resource "azurerm_policy_definition" "require_tag" {
  name         = "require-costcenter-tag"
  policy_type  = "Custom"
  mode         = "Indexed"
  display_name = "Require costCenter tag on resources"
  policy_rule = jsonencode({
    if   = { field = "tags['costCenter']", exists = "false" }
    then = { effect = "deny" }
  })
}

resource "azurerm_subscription_policy_assignment" "require_tag" {
  name                 = "require-costcenter"
  subscription_id      = "/subscriptions/${var.subscription_id}"
  policy_definition_id = azurerm_policy_definition.require_tag.id
}

# Built-in: allowed locations
data "azurerm_policy_definition" "allowed_locations" { display_name = "Allowed locations" }
resource "azurerm_subscription_policy_assignment" "locations" {
  name                 = "allowed-locations"
  subscription_id      = "/subscriptions/${var.subscription_id}"
  policy_definition_id = data.azurerm_policy_definition.allowed_locations.id
  parameters           = jsonencode({ listOfAllowedLocations = { value = ["westeurope", "northeurope"] } })
}
```
