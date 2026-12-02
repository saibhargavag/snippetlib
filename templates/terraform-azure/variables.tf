# Shared inputs most Terraform snippets reference (var.app, var.env, var.location, local.tags).
# If a snippet declares one of these itself, delete the matching block here.
variable "app" {
  type    = string
  default = "snip"
}

variable "env" {
  type    = string
  default = "dev"
}

variable "location" {
  type    = string
  default = "westeurope"
}

variable "subscription_id" {
  type        = string
  default     = null # null: the provider uses ARM_SUBSCRIPTION_ID instead
  description = "Azure subscription to deploy into"
}

locals {
  tags = { app = var.app, env = var.env, managed_by = "terraform" }
}

# ===== PASTE SNIPPET VARIABLES / LOCALS BELOW =====

# ===== END SNIPPET =====
