#!/usr/bin/env bash
# Usage: ./deploy.sh <resource-group> <location>
set -euo pipefail
RG=${1:-rg-snippetlib}; LOC=${2:-westeurope}
az group create -n "$RG" -l "$LOC" -o none
az deployment group what-if -g "$RG" --template-file azuredeploy.json --parameters @azuredeploy.parameters.json
read -rp "Deploy? [y/N] " ok
[[ "$ok" == "y" ]] && az deployment group create -g "$RG" --template-file azuredeploy.json \
  --parameters @azuredeploy.parameters.json --query properties.outputs
