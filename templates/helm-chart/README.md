---
title: Helm chart skeleton
summary: A minimal, lint-clean chart for Helm snippets: values, templates and helpers.
---
# Helm chart skeleton

A minimal, lint-clean chart for Helm snippets: values, templates and helpers.

**Needs:** [Helm 3](https://helm.sh/docs/intro/install/) and a cluster from the Kubernetes playground template.

1. Paste the snippet into the matching file:
   - Values go in `values.yaml`.
   - Templates go in `templates/`.
   - Helper definitions go in `templates/_helpers.tpl`.
2. Check it, render it, and install it:

```bash
helm lint .
helm template demo . | less                         # see the rendered YAML
helm upgrade --install demo . -n snippetlib --create-namespace
helm -n snippetlib list
```

3. Remove it with `helm -n snippetlib uninstall demo`.
