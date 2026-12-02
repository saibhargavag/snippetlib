# Pods OOMKilled on AKS

1. Check `kubectl describe pod` for `Reason: OOMKilled`.
2. Compare memory limits with actual usage in Container Insights.
3. Raise the memory limit or fix the leak; set requests close to real usage.
