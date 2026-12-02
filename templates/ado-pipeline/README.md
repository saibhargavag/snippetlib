---
title: Azure Pipelines starter repo
summary: A tiny Python app with tests and a working multi-stage pipeline, so YAML snippets can be dropped in and run.
---
# Azure Pipelines starter repo

A tiny Python app with tests and a working multi-stage pipeline, so YAML snippets can be dropped in and run.

**Needs:** an Azure DevOps project, and a repo in Azure Repos or GitHub.

1. Push this folder to a repo.
2. In Azure DevOps go to **Pipelines > New pipeline**, pick the repo, then choose **Existing Azure Pipelines YAML file** and select `/azure-pipelines.yml`.
3. Paste the snippet into `azure-pipelines.yml`:
   - Variables go in the `variables` block.
   - Stages go between the stage markers.
   - Reusable templates go in `templates/`.

   YAML is indentation-sensitive, so keep the snippet's indentation relative to the marker.
4. Commit and push. The pipeline runs on every push to `main`.

Before pushing, the Azure DevOps CLI can check for errors with `az pipelines run --name <pipeline> --branch <branch>`. You can also use the pipeline editor's **Validate** button.
