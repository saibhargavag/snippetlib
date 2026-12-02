---
title: Kubernetes playground (kind or AKS + Kustomize)
summary: A local cluster config plus a working demo app, so manifest snippets can be applied and observed.
---
# Kubernetes playground (kind or AKS + Kustomize)

A local cluster config plus a working demo app, so manifest snippets can be applied and observed.

**Needs:** `kubectl`, plus either [kind](https://kind.sigs.k8s.io) with Docker for a local cluster, or an AKS cluster.

1. Create a cluster, either:
   - Local: `kind create cluster --name snippetlib --config kind-config.yaml`
   - AKS: `az aks get-credentials -g <rg> -n <cluster>`
2. Paste the snippet's manifest into `snippet.yaml`, replacing the placeholder ConfigMap. Separate multiple objects with `---`.
3. Apply everything and watch it:

```bash
kubectl apply -k .
kubectl -n snippetlib get all
kubectl -n snippetlib port-forward svc/demo 9898:80     # open http://localhost:9898
```

4. Some snippets need cluster add-ons:
   - Ingress: install ingress-nginx.
   - HPA: install metrics-server. On kind, also pass `--kubelet-insecure-tls`.
   - KEDA and Prometheus: install their Helm charts. The steps are in the snippet.
5. Clean up with `kubectl delete -k .` or `kind delete cluster --name snippetlib`.

The `demo` Deployment runs the public `podinfo` image on port 9898, with probes and resource limits. Snippets refer to it by name.
