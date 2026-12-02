provider "azurerm" {
  features {}
  subscription_id = var.subscription_id # or leave null and export ARM_SUBSCRIPTION_ID
}
