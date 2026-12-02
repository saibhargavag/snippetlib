# Resource group that snippets refer to as azurerm_resource_group.app.
# If a snippet declares its own azurerm_resource_group "app", delete this block.
resource "azurerm_resource_group" "app" {
  name     = "rg-${var.app}-${var.env}"
  location = var.location
  tags     = local.tags
}

# ===== PASTE SNIPPET RESOURCES BELOW =====

# ===== END SNIPPET =====
