# Upgrading an AKS cluster

1. Run `az aks get-upgrades` to list available versions.
2. Upgrade the control plane first, then node pools one at a time.
3. Use max surge 33% for production node pools.
