# Remote state for teams (create the storage account first, then uncomment and run terraform init -migrate-state)
# terraform {
#   backend "azurerm" {
#     resource_group_name  = "rg-tfstate"
#     storage_account_name = "sttfstate<unique>"
#     container_name       = "tfstate"
#     key                  = "snippetlib.tfstate"
#     use_azuread_auth     = true
#   }
# }
