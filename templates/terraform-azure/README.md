---
title: Terraform on Azure (azurerm 4.x)
summary: Provider, variables, a resource group named `app` and outputs, ready for Terraform snippets.
---
# Terraform on Azure (azurerm 4.x)

Provider, variables, a resource group named `app` and outputs, ready for Terraform snippets.

**Needs:** [Terraform](https://developer.hashicorp.com/terraform/install) 1.6+ and the Azure CLI.

1. Paste resources into `main.tf`, variables and locals into `variables.tf`, and outputs into `outputs.tf`. Snippets refer to `azurerm_resource_group.app`, `var.app`, `var.env`, `var.location` and `local.tags`, which already exist here. If a snippet declares one of them itself (or its own `provider` block), delete the template's copy. Terraform names the exact line in a *Duplicate ... declaration* error.
2. Set your subscription and run the workflow:

```bash
az login
export ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv)
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform fmt && terraform validate
terraform plan -out tfplan
terraform apply tfplan
```

3. Clean up with `terraform destroy`. For team use, move state to a remote backend: uncomment `backend.tf`.
