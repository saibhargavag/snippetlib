---
id: azure-devops
title: Azure DevOps Pipelines & REST API
subtitle: YAML pipelines, templates, environments, IaC deployment, and automating Azure DevOps with PowerShell and Python
icon: ADO
color: #14b8a6
order: 5
template: ado-pipeline
---
Azure DevOps (ADO) combines Boards, Repos, Pipelines, Artifacts and Test Plans. This topic focuses on **YAML pipelines** and on automating ADO itself through its **REST API** from PowerShell and Python.

# Pipeline basics

## Pipeline anatomy
@level beginner
@tags yaml, pipeline, stages, jobs, steps, triggers

A pipeline is **stages → jobs → steps**:

- A **stage** is a major phase (Build, Deploy Dev, Deploy Prod). Stages run one after another by default, and approvals sit between them.
- A **job** is a unit of work that runs on **one agent**. Jobs in a stage run in parallel by default, and each job starts on a fresh machine, so files do not carry over between jobs unless you publish them as an artifact.
- A **step** is a single script or a **task** (a packaged, versioned action such as `UseDotNet@2`; the number after `@` is the task's major version).

**Triggers** decide when the pipeline runs: `trigger` for pushes to branches (CI), `pr` for pull request validation, plus schedules and pipeline-completion triggers. Path filters stop a docs-only change from running a full build. Note that for Azure Repos, PR validation is configured as a **branch policy** on the target branch; the YAML `pr` block applies to GitHub and Bitbucket repositories.

`condition: always()` on the publish step below makes test results show up even when the tests fail, which is exactly when you need them.

```mermaid
flowchart LR
    T[Trigger: push to main / PR] --> B
    subgraph B[Stage: Build]
      J1[Job: build + test] --> A[(Artifact)]
    end
    B --> D1[Stage: Deploy Dev] --> D2[Stage: Deploy Prod<br/>approval gate]
```

```yaml azure-pipelines.yml
trigger:
  branches: { include: [main] }
  paths: { exclude: [docs/*, README.md] }

pr:
  branches: { include: [main] }

pool:
  vmImage: ubuntu-latest

variables:
  buildConfiguration: Release

stages:
  - stage: Build
    jobs:
      - job: BuildTest
        steps:
          - checkout: self
          - script: echo "Building $(Build.SourceBranchName) #$(Build.BuildId)"
            displayName: Info
          - task: UseDotNet@2
            inputs: { packageType: sdk, version: 9.x }
          - script: dotnet test --configuration $(buildConfiguration) --logger trx
            displayName: Test
          - task: PublishTestResults@2
            condition: always()
            inputs: { testResultsFormat: VSTest, testResultsFiles: "**/*.trx" }
```

## Variables, variable groups and secrets
@level beginner
@tags variables, variable-groups, secrets, keyvault, expressions

Three syntaxes, evaluated at different times:

| Syntax | When | Use |
|---|---|---|
| `${{ variables.x }}` | Compile time (template expansion) | Conditions on structure, template params |
| `$(x)` | Runtime, before a task runs | Task inputs, scripts |
| `$[ variables.x ]` | Runtime expression | Conditions, counters |

In practice: use `$(name)` in task inputs and scripts, `${{ }}` for decisions that shape the pipeline itself (it is resolved before the run starts, so it cannot see values produced during the run), and `$[ ]` in `condition` and when a variable's value must be computed at runtime.

**Variable groups** share values across pipelines and can be linked to **Key Vault**, so secrets are fetched at run time and rotated in one place. Secret variables are masked in logs and, unlike normal variables, are **not** exposed to scripts as environment variables automatically: map each one explicitly with `env:`, as below. Masking is a safety net, not a guarantee, so never echo secrets or pass them on a command line.

A step can create a variable for later steps with the `##vso[task.setvariable]` logging command. Add `isOutput=true` and give the step a `name` to make it readable from other jobs and stages.

```yaml
variables:
  - group: app-common            # library variable group (can link Key Vault)
  - name: env
    value: dev
  - name: version
    value: 1.0.$(Build.BuildId)
  - name: isMain
    value: $[eq(variables['Build.SourceBranch'], 'refs/heads/main')]

steps:
  - bash: |
      echo "Deploying $(version) to $(env)"
      ./deploy.sh
    env:
      DB_PASSWORD: $(dbPassword)       # secrets must be mapped explicitly
  - pwsh: Write-Host "##vso[task.setvariable variable=imageTag;isOutput=true]$(version)"
    name: setTag                       # output variable: setTag.imageTag
```

## Conditions and dependencies
@level intermediate
@tags conditions, dependson, expressions, outputs

`dependsOn` decides **order**; `condition` decides **whether** something runs. Every stage, job and step has an implicit condition of `succeeded()`: run only if everything it depends on succeeded. Write your own to change that, and remember that a custom condition *replaces* the default, so `condition: eq(variables['Build.SourceBranch'], 'refs/heads/main')` alone would run even after a failed build. Combine it with `succeeded()` as below.

| Function | Runs when |
|---|---|
| `succeeded()` | All dependencies succeeded (the default) |
| `failed()` | At least one dependency failed |
| `always()` | Regardless of result, even when the run is cancelled |
| `succeededOrFailed()` | Either way, but not when cancelled |

Values computed in one place reach another through **output variables**. The path depends on where you read it: `dependencies.<Job>.outputs['<step>.<var>']` between jobs of the same stage, and `stageDependencies.<Stage>.<Job>.outputs['<step>.<var>']` across stages. The reading stage must list the producing stage in `dependsOn`.

```yaml
stages:
  - stage: Build
    jobs:
      - job: Version
        steps:
          - pwsh: Write-Host "##vso[task.setvariable variable=tag;isOutput=true]$(Build.BuildNumber)"
            name: out

  - stage: Deploy
    dependsOn: Build
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    variables:
      imageTag: $[ stageDependencies.Build.Version.outputs['out.tag'] ]
    jobs:
      - job: Deploy
        steps:
          - script: echo "Deploying image $(imageTag)"

  - stage: Notify
    dependsOn: [Build, Deploy]
    condition: failed()          # runs only if something failed
    jobs:
      - job: Alert
        steps: [{ script: echo "Pipeline failed" }]
```

## Caching and artifacts
@level intermediate
@tags cache, artifacts, performance, publish

Artifacts and caches both save files, for different purposes:

- A **pipeline artifact** is an output of *this run* (a package, a zip, a Terraform plan) that later stages download. It is the basis of **build once, deploy many**: the exact bits you tested in dev are the bits that reach prod.
- A **cache** is a performance optimization across *runs*: it restores a dependency folder (pip, NuGet, npm) so packages are not downloaded again. A cache may be missing at any time, so the pipeline must still work without it.

The cache **key** decides when a cache is reused. Building it from the lock file's content hash (naming a file in the key hashes that file) means the cache is replaced exactly when dependencies change. `restoreKeys` is a fallback prefix: if there is no exact match, the newest partial match is restored and the install step only fetches what is missing.

```yaml
variables:
  PIP_CACHE_DIR: $(Pipeline.Workspace)/.pip

steps:
  - task: Cache@2
    inputs:
      key: 'pip | "$(Agent.OS)" | requirements.txt'
      restoreKeys: 'pip | "$(Agent.OS)"'
      path: $(PIP_CACHE_DIR)
  - script: pip install -r requirements.txt && pytest --junitxml=test-results.xml
  - script: python -m build --outdir $(Build.ArtifactStagingDirectory)
  - publish: $(Build.ArtifactStagingDirectory)
    artifact: drop

# In a later deployment job
#  - download: current
#    artifact: drop
```


# Reuse and security

## Templates: steps, jobs and extends
@level intermediate
@tags templates, reuse, parameters, extends, governance

Templates remove copy-paste between pipelines, and come in two flavours:

- **Include templates** (steps, jobs or stages) are reusable building blocks that you insert with `- template:` and typed **parameters**.
- **Extends templates** turn that around: your pipeline says `extends: template: ...` and supplies only its own steps, while the template owns the overall structure. A central team can then guarantee that required steps (security scans, approvals) always run, and an environment check can *require* that pipelines extend the approved template.

Parameters are typed (`string`, `boolean`, `number`, `object`, `stepList`...) and resolved with `${{ }}` at compile time, which is why `${{ if }}` can add or remove whole steps. Store shared templates in a separate repository, reference it as a `resource`, and **pin it to a tag** so a template change cannot break every pipeline at once.

```yaml templates/dotnet-build.yml
parameters:
  - name: project
    type: string
  - name: runTests
    type: boolean
    default: true

steps:
  - task: UseDotNet@2
    inputs: { version: 9.x }
  - script: dotnet build ${{ parameters.project }} -c Release
  - ${{ if parameters.runTests }}:
      - script: dotnet test ${{ parameters.project }} -c Release
```

```yaml azure-pipelines.yml
resources:
  repositories:
    - repository: templates
      type: git
      name: Platform/pipeline-templates
      ref: refs/tags/v2.1.0

stages:
  - stage: Build
    jobs:
      - job: Build
        steps:
          - template: templates/dotnet-build.yml@templates
            parameters:
              project: src/Api/Api.csproj
```

## Workload identity federation service connections
@level intermediate
@tags service-connection, workload-identity, oidc, security, azure

A **service connection** is how a pipeline signs in to Azure: it wraps an app registration or managed identity, and tasks refer to it by name. Older connections store a client secret that someone must rotate before it expires (and that can leak).

With **workload identity federation** (OIDC) there is no secret. Entra ID is configured to trust tokens issued by Azure DevOps for this specific connection, the pipeline presents a short-lived token for each run, and Entra exchanges it for an access token. Nothing to store, rotate or leak.

Good practice: one connection per environment, scoped to the resource group or subscription it deploys to with the least role that works, and restricted to the pipelines allowed to use it (*Pipeline permissions* on the connection).

```yaml
steps:
  - task: AzureCLI@2
    displayName: Deploy with Azure CLI
    inputs:
      azureSubscription: sc-dev-wif        # WIF service connection
      scriptType: bash
      scriptLocation: inlineScript
      inlineScript: |
        az account show -o table
        az group list --query "[].name" -o tsv

  - task: AzurePowerShell@5
    displayName: Deploy with Az PowerShell
    inputs:
      azureSubscription: sc-dev-wif
      azurePowerShellVersion: LatestVersion
      pwsh: true
      ScriptType: InlineScript
      Inline: Get-AzResourceGroup | Select-Object ResourceGroupName
```

## Environments, approvals and deployment jobs
@level intermediate
@tags environments, approvals, deployment, strategy, gates

A **deployment job** is a job that targets an **Environment** (dev, test, prod). The environment gives you two things:

- **Approvals and checks** (manual approval, business hours, Azure Monitor alerts, required template) that are configured on the environment in the Azure DevOps UI, not in YAML. Someone who can edit the pipeline file therefore cannot remove the approval.
- **Deployment history**: which run, commit and work items reached each environment, and when.

The `strategy` describes how to roll out: `runOnce` (below), `rolling` or `canary`, each with lifecycle hooks such as `preDeploy`, `deploy` and `on: failure`. Deployment jobs do not check out the repository by default; they `download` the artifact built earlier, which enforces build once, deploy many.

The example deploys to a **staging slot** and then swaps it with production, so the new version is warmed up before it takes traffic and a swap back is an instant rollback.

```yaml
- stage: DeployProd
  dependsOn: DeployDev
  jobs:
    - deployment: Web
      environment: prod                  # approvals configured on this environment
      strategy:
        runOnce:
          deploy:
            steps:
              - download: current
                artifact: drop
              - task: AzureWebApp@1
                inputs:
                  azureSubscription: sc-prod-wif
                  appName: app-snip-prod
                  package: $(Pipeline.Workspace)/drop/*.zip
                  deployToSlotOrASE: true
                  slotName: staging
              - task: AzureAppServiceManage@0
                inputs:
                  azureSubscription: sc-prod-wif
                  Action: Swap Slots
                  WebAppName: app-snip-prod
                  ResourceGroupName: rg-snip-prod
                  SourceSlot: staging
```


# Deployment pipelines

## ARM template deployment task
@level intermediate
@tags arm, pipeline, deployment, what-if

`AzureResourceManagerTemplateDeployment@3` deploys ARM (and Bicep) templates at resource group, subscription or management group scope. Two additions make it a proper pipeline:

- Run **what-if** first (in the PR validation run, or as a stage before an approval) so reviewers see exactly what will change.
- Capture the template's `outputs` with `deploymentOutputs`. The task stores them as one JSON string in a pipeline variable, which a later step can parse to get a resource ID or hostname instead of hard-coding it.

```yaml
steps:
  - task: AzureCLI@2
    displayName: What-if
    inputs:
      azureSubscription: sc-dev-wif
      scriptType: bash
      scriptLocation: inlineScript
      inlineScript: az deployment group what-if -g rg-app-dev -f infra/storage.json -p @infra/storage.parameters.dev.json

  - task: AzureResourceManagerTemplateDeployment@3
    displayName: Deploy ARM
    inputs:
      deploymentScope: Resource Group
      azureResourceManagerConnection: sc-dev-wif
      subscriptionId: $(subscriptionId)
      action: Create Or Update Resource Group
      resourceGroupName: rg-app-dev
      location: West Europe
      templateLocation: Linked artifact
      csmFile: infra/storage.json
      csmParametersFile: infra/storage.parameters.dev.json
      deploymentMode: Incremental
      deploymentOutputs: armOutputs        # JSON string variable
```

## Terraform plan and apply pipeline
@level advanced
@tags terraform, pipeline, plan, apply, iac

The classic IaC pipeline has two stages with an approval in between:

1. **Plan**: `init`, then `plan -out=tfplan`, and publish the working folder as an artifact.
2. **Apply**: a deployment job on an environment with an approval check downloads that artifact and runs `apply tfplan`.

Applying the **saved plan** matters: the approver reviewed a specific set of changes, and a fresh plan at apply time could contain something different if the code or the infrastructure changed in between. Terraform refuses to apply a saved plan that has gone stale.

For authentication, `addSpnToEnvironment: true` on the Azure CLI task exposes the service connection's client ID, tenant ID and OIDC token as `$servicePrincipalId`, `$tenantId` and `$idToken`. Exporting them as `ARM_*` variables lets the azurerm provider and backend sign in with workload identity federation, with no client secret. The same identity needs access to the state storage account.

```mermaid
flowchart LR
    PR[PR / main push] --> P[Plan stage<br/>init, validate, plan -out] --> AR[(tfplan artifact)]
    AR --> G{Environment approval}
    G --> A[Apply stage<br/>apply tfplan]
```

```yaml
variables:
  tfDir: infra
stages:
  - stage: Plan
    jobs:
      - job: Plan
        steps:
          - task: AzureCLI@2
            inputs:
              azureSubscription: sc-prod-wif
              addSpnToEnvironment: true
              scriptType: bash
              scriptLocation: inlineScript
              workingDirectory: $(tfDir)
              inlineScript: |
                export ARM_CLIENT_ID=$servicePrincipalId ARM_TENANT_ID=$tenantId
                export ARM_OIDC_TOKEN=$idToken ARM_USE_OIDC=true
                export ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv)
                terraform init -input=false
                terraform plan -input=false -var-file=envs/prod.tfvars -out=tfplan
          - publish: $(tfDir)
            artifact: tf

  - stage: Apply
    dependsOn: Plan
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    jobs:
      - deployment: Apply
        environment: infra-prod
        strategy:
          runOnce:
            deploy:
              steps:
                - download: current
                  artifact: tf
                - task: AzureCLI@2
                  inputs:
                    azureSubscription: sc-prod-wif
                    addSpnToEnvironment: true
                    scriptType: bash
                    scriptLocation: inlineScript
                    workingDirectory: $(Pipeline.Workspace)/tf
                    inlineScript: |
                      export ARM_CLIENT_ID=$servicePrincipalId ARM_TENANT_ID=$tenantId
                      export ARM_OIDC_TOKEN=$idToken ARM_USE_OIDC=true
                      export ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv)
                      terraform init -input=false
                      terraform apply -input=false tfplan
```

## Build and deploy containers to AKS
@level advanced
@tags docker, acr, aks, kubernetes, pipeline

The container version of build once, deploy many: build the image once, tag it with something unique to the run (the build ID or Git SHA), push it to ACR, then deploy **that exact tag** to each environment.

`KubernetesManifest@1` applies your manifests and, through its `containers` input, rewrites the image reference in them to the tag you just built, so the YAML in Git can keep a placeholder tag. It also waits for the rollout to finish and fails the job if the new pods do not become ready. Avoid deploying `latest`: you cannot tell what is running and there is nothing to roll back to.

```yaml
variables:
  acr: acrsnippets.azurecr.io
  image: api
  tag: $(Build.BuildId)

stages:
  - stage: Build
    jobs:
      - job: Image
        steps:
          - task: Docker@2
            inputs:
              containerRegistry: sc-acr
              repository: $(image)
              command: buildAndPush
              Dockerfile: src/Api/Dockerfile
              tags: |
                $(tag)
                latest
          - publish: k8s
            artifact: manifests

  - stage: Deploy
    jobs:
      - deployment: AKS
        environment: aks-prod.apps          # environment + Kubernetes namespace resource
        strategy:
          runOnce:
            deploy:
              steps:
                - task: KubernetesManifest@1
                  inputs:
                    action: deploy
                    connectionType: azureResourceManager
                    azureSubscriptionConnection: sc-prod-wif
                    azureResourceGroup: rg-aks
                    kubernetesCluster: aks-snippets
                    namespace: apps
                    manifests: $(Pipeline.Workspace)/manifests/*.yaml
                    containers: $(acr)/$(image):$(tag)
```


# REST API basics
@template ado-rest-api

## Authenticating to the Azure DevOps REST API
@level beginner
@tags rest-api, pat, entra-id, authentication, system-accesstoken

Every ADO REST call is `https://dev.azure.com/{org}/{project}/_apis/{area}/{resource}?api-version=7.1`. Authenticate with:

- **Entra ID token** (preferred): get a token for the Azure DevOps resource `499b84ac-1321-427f-aa17-267ca6975798` (a fixed, public application ID that identifies Azure DevOps). Works for users, service principals and managed identities, with no long-lived secret.
- **PAT** (personal access token): sent as Basic auth with an empty username. Easy to start with, but it is a secret tied to a person: scope it narrowly, set a short expiry and keep it in an environment variable, never in code.
- **System.AccessToken** inside pipelines: the token of the pipeline's build service identity. What it may do is governed by that identity's permissions in the project.

Always pass `api-version`; without it you get whatever the service currently defaults to, and your script can break later. A `203` response or an HTML sign-in page instead of JSON means authentication failed.

The starter template does this setup for you: its `ado.py` and `ado.ps1` provide `ORG`, `PROJECT` and `headers()` (and `$org`, `$project`, `$headers`), which the automation snippets below use.

```powershell PowerShell
$org = 'contoso'; $project = 'Platform'

# Option 1: Entra ID via Az PowerShell (Az.Accounts 2.17+ may return a SecureString with -AsSecureString)
$token = (Get-AzAccessToken -ResourceUrl '499b84ac-1321-427f-aa17-267ca6975798').Token
$headers = @{ Authorization = "Bearer $token" }

# Option 2: PAT
$pat = $env:ADO_PAT
$basic = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes(":$pat"))
$headers = @{ Authorization = "Basic $basic" }

$url = "https://dev.azure.com/$org/$project/_apis/pipelines?api-version=7.1"
(Invoke-RestMethod -Uri $url -Headers $headers).value | Select-Object id, name, folder
```

```python Python
import base64, os, requests
from azure.identity import DefaultAzureCredential

ORG, PROJECT = "contoso", "Platform"
ADO_RESOURCE = "499b84ac-1321-427f-aa17-267ca6975798/.default"

def headers() -> dict:
    if pat := os.getenv("ADO_PAT"):
        return {"Authorization": "Basic " + base64.b64encode(f":{pat}".encode()).decode()}
    token = DefaultAzureCredential().get_token(ADO_RESOURCE).token
    return {"Authorization": f"Bearer {token}"}

url = f"https://dev.azure.com/{ORG}/{PROJECT}/_apis/pipelines?api-version=7.1"
for p in requests.get(url, headers=headers(), timeout=30).json()["value"]:
    print(p["id"], p["name"])
```

```yaml In a pipeline
steps:
  - pwsh: |
      $url = "$(System.CollectionUri)$(System.TeamProject)/_apis/build/builds?`$top=5&api-version=7.1"
      $r = Invoke-RestMethod $url -Headers @{ Authorization = "Bearer $env:TOKEN" }
      $r.value | ForEach-Object { "$($_.buildNumber)  $($_.result)" }
    env:
      TOKEN: $(System.AccessToken)
```

## Azure DevOps CLI shortcuts
@level beginner
@tags az-devops, cli, extension, automation

The `azure-devops` extension for the Azure CLI wraps the most common REST calls as commands, which is often all a shell script or pipeline step needs. Set the organization and project once with `az devops configure --defaults` and the rest of the commands stay short. It signs in with your `az login` session, or with a PAT from the `AZURE_DEVOPS_EXT_PAT` environment variable in automation.

For anything without a dedicated command, `az devops invoke` calls any REST endpoint by area and resource with authentication handled for you. Add `-o json` and `--query` (JMESPath) to extract fields.

```bash
az extension add --name azure-devops
az devops configure --defaults organization=https://dev.azure.com/contoso project=Platform

az pipelines list -o table
az pipelines run --name api-ci --branch main --parameters environment=dev
az pipelines runs list --status completed --result failed --top 10 -o table
az repos pr create --repository api --source-branch feature/x --target-branch main --title "Add x"
az boards work-item create --type Bug --title "Login fails" --assigned-to alex@contoso.com
az boards query --wiql "SELECT [System.Id],[System.Title] FROM WorkItems WHERE [System.State]='Active'"

# Any REST endpoint
az devops invoke --area build --resource builds --route-parameters project=Platform \
  --query-parameters '$top=5' --api-version 7.1 -o json
```


# REST API automation
@template ado-rest-api

## Trigger a pipeline run with parameters
@level intermediate
@tags rest-api, pipelines, run, trigger, parameters

The **Runs** API queues a pipeline run. The request body can choose the branch (`resources.repositories.self.refName`) and supply values for the pipeline's runtime `parameters:` (`templateParameters`). The call returns immediately with the new run; the pipeline keeps going on its own, so you **poll** the run until `state` is `completed` and then read `result` (`succeeded`, `failed`, `canceled`).

Useful for chaining pipelines or kicking off deployments from ChatOps or an AI agent. `pipelineId` is the `definitionId` in the pipeline's URL. Give the polling loop a timeout in real automation so a stuck run does not block the caller forever.

```powershell PowerShell
$pipelineId = 42
$body = @{
    resources          = @{ repositories = @{ self = @{ refName = 'refs/heads/main' } } }
    templateParameters = @{ environment = 'dev'; runSmokeTests = 'true' }
} | ConvertTo-Json -Depth 6

$run = Invoke-RestMethod -Method Post -Headers $headers -ContentType 'application/json' -Body $body `
    -Uri "https://dev.azure.com/$org/$project/_apis/pipelines/$pipelineId/runs?api-version=7.1"

do {
    Start-Sleep -Seconds 15
    $run = Invoke-RestMethod -Headers $headers -Uri "https://dev.azure.com/$org/$project/_apis/pipelines/$pipelineId/runs/$($run.id)?api-version=7.1"
    Write-Host "State: $($run.state)"
} while ($run.state -ne 'completed')
Write-Host "Result: $($run.result)  $($run._links.web.href)"
```

```python Python
import time, requests

def run_pipeline(pipeline_id: int, branch: str = "main", **params) -> dict:
    base = f"https://dev.azure.com/{ORG}/{PROJECT}/_apis/pipelines/{pipeline_id}/runs"
    body = {"resources": {"repositories": {"self": {"refName": f"refs/heads/{branch}"}}},
            "templateParameters": params}
    run = requests.post(f"{base}?api-version=7.1", json=body, headers=headers(), timeout=30).json()
    while run["state"] != "completed":
        time.sleep(15)
        run = requests.get(f"{base}/{run['id']}?api-version=7.1", headers=headers(), timeout=30).json()
    return run

result = run_pipeline(42, environment="dev")
print(result["result"], result["_links"]["web"]["href"])
```

## Work items: query with WIQL and create
@level intermediate
@tags rest-api, boards, work-items, wiql, json-patch

Reading work items is a two-step pattern. **WIQL** (Work Item Query Language, SQL-like) answers "which items match?" and returns **only IDs**. You then fetch the fields you want with the **batch** endpoint, up to 200 IDs per call. Fields are addressed by reference name, such as `System.Title` or `Microsoft.VSTS.Common.Priority`.

Creating or updating a work item uses **JSON Patch**: a list of operations (`add`, `replace`, `remove`), each with a `path` such as `/fields/System.Title`. The request must use the content type `application/json-patch+json`; plain `application/json` is rejected. The work item type goes in the URL with a `$` prefix (`/workitems/$Bug`), which is why the PowerShell example escapes it with a backtick.

```python Python
import requests

def wiql(query: str) -> list[int]:
    url = f"https://dev.azure.com/{ORG}/{PROJECT}/_apis/wit/wiql?api-version=7.1"
    r = requests.post(url, json={"query": query}, headers=headers(), timeout=30)
    return [w["id"] for w in r.json()["workItems"]]

ids = wiql("""SELECT [System.Id] FROM WorkItems
              WHERE [System.TeamProject] = @project AND [System.WorkItemType] = 'Bug'
              AND [System.State] <> 'Closed' AND [Microsoft.VSTS.Common.Priority] = 1
              ORDER BY [System.ChangedDate] DESC""")
if ids:
    batch = requests.post(f"https://dev.azure.com/{ORG}/_apis/wit/workitemsbatch?api-version=7.1",
                          json={"ids": ids[:200], "fields": ["System.Id", "System.Title", "System.AssignedTo"]},
                          headers=headers(), timeout=30).json()
    for wi in batch["value"]:
        print(wi["id"], wi["fields"]["System.Title"])
```

```powershell PowerShell
$patch = @(
    @{ op = 'add'; path = '/fields/System.Title';       value = 'Pipeline failed: deploy-prod' }
    @{ op = 'add'; path = '/fields/System.Description'; value = 'Created automatically by monitoring.' }
    @{ op = 'add'; path = '/fields/System.Tags';        value = 'automation; incident' }
    @{ op = 'add'; path = '/fields/Microsoft.VSTS.Common.Priority'; value = 1 }
) | ConvertTo-Json -Depth 4 -AsArray

$wi = Invoke-RestMethod -Method Post -Headers $headers -ContentType 'application/json-patch+json' -Body $patch `
    -Uri "https://dev.azure.com/$org/$project/_apis/wit/workitems/`$Bug?api-version=7.1"
"Created bug #$($wi.id)"
```

## Pull requests: create and comment
@level intermediate
@tags rest-api, repos, pull-requests, git, automation

The Git API manages repositories, branches and pull requests. Typical automation: open a PR after a bot updates dependencies, or post review comments (for example from an AI reviewer).

Two details trip people up. Branches are always full **ref names** (`refs/heads/main`, not `main`). And PR comments live in **threads**: to comment you create a thread containing a first comment, optionally anchored to a file and line, and its `status` (`active`, `fixed`, `closed`...) is what branch policies check when "comments must be resolved" is required. The identity needs *Contribute to pull requests* permission on the repository.

```python Python
import requests

def create_pr(repo: str, source: str, target: str, title: str, description: str) -> dict:
    url = f"https://dev.azure.com/{ORG}/{PROJECT}/_apis/git/repositories/{repo}/pullrequests?api-version=7.1"
    body = {"sourceRefName": f"refs/heads/{source}", "targetRefName": f"refs/heads/{target}",
            "title": title, "description": description}
    return requests.post(url, json=body, headers=headers(), timeout=30).json()

def comment_on_pr(repo: str, pr_id: int, text: str) -> None:
    url = (f"https://dev.azure.com/{ORG}/{PROJECT}/_apis/git/repositories/{repo}"
           f"/pullRequests/{pr_id}/threads?api-version=7.1")
    body = {"comments": [{"parentCommentId": 0, "content": text, "commentType": 1}], "status": "active"}
    requests.post(url, json=body, headers=headers(), timeout=30).raise_for_status()

pr = create_pr("api", "bot/deps-update", "main", "chore: bump dependencies", "Automated update")
comment_on_pr("api", pr["pullRequestId"], "Automated checks passed. Please review the changelog.")
```

```powershell PowerShell
$repo = 'api'
$prs = Invoke-RestMethod -Headers $headers `
    -Uri "https://dev.azure.com/$org/$project/_apis/git/repositories/$repo/pullrequests?searchCriteria.status=active&api-version=7.1"
$prs.value | Select-Object pullRequestId, title, @{n='Author';e={$_.createdBy.displayName}},
    @{n='AgeDays';e={((Get-Date) - [datetime]$_.creationDate).Days}} | Sort-Object AgeDays -Descending
```

## Pagination with continuation tokens
@level advanced
@tags rest-api, pagination, continuation-token, reliability

List APIs return results in pages. Many Azure DevOps endpoints return at most N items plus an `x-ms-continuationtoken` **response header**; you send it back as the `continuationToken` query parameter to get the next page, and loop until the header is absent. A script that ignores this silently works on only the first page, a bug that stays hidden until the data grows.

Azure DevOps also rate-limits heavy callers: on HTTP `429`, wait for the number of seconds in the `Retry-After` header and try again. The Python version is a **generator**, so callers can stop early without fetching every page.

```python Python
import time, requests

def get_all(url: str, params: dict | None = None):
    params = dict(params or {}, **{"api-version": "7.1"})
    while True:
        r = requests.get(url, params=params, headers=headers(), timeout=60)
        if r.status_code == 429:
            time.sleep(int(r.headers.get("Retry-After", "10")))
            continue
        r.raise_for_status()
        yield from r.json().get("value", [])
        token = r.headers.get("x-ms-continuationtoken")
        if not token:
            break
        params["continuationToken"] = token

builds = get_all(f"https://dev.azure.com/{ORG}/{PROJECT}/_apis/build/builds", {"$top": 500})
failed = [b for b in builds if b.get("result") == "failed"]
print(len(failed), "failed builds")
```

```powershell PowerShell
function Get-AdoAll([string]$Url) {
    $token = $null
    do {
        $u = if ($token) { "$Url&continuationToken=$token" } else { $Url }
        $resp = Invoke-WebRequest -Uri $u -Headers $headers
        ($resp.Content | ConvertFrom-Json).value
        $token = $resp.Headers['x-ms-continuationtoken'] | Select-Object -First 1
    } while ($token)
}
Get-AdoAll "https://dev.azure.com/$org/$project/_apis/build/builds?`$top=500&api-version=7.1" | Measure-Object
```

## Service hooks and webhooks
@level advanced
@tags service-hooks, webhooks, events, automation

Polling an API to notice that something happened is slow and wasteful. **Service hooks** turn it around: Azure DevOps **pushes** an event (build completed, PR created, work item updated) to a subscriber such as a webhook, Teams, Service Bus or an Azure Function, with filters so you only receive what you care about (for example, only failed builds of one pipeline).

Your handler receives a JSON payload with an `eventType` and a `resource` describing what happened: an easy way to build event-driven automation and AI agents that react to failures. Protect the endpoint (a function key, or basic auth configured on the subscription), return `200` quickly and do slow work asynchronously, and expect the occasional duplicate delivery, so make the handler idempotent.

```mermaid
sequenceDiagram
    participant ADO as Azure DevOps
    participant FN as Azure Function (webhook)
    participant AI as Triage agent
    participant Boards
    ADO->>FN: POST build.complete (result=failed)
    FN->>AI: summarize logs, suggest cause
    AI-->>FN: diagnosis
    FN->>Boards: create Bug with diagnosis
```

```python function_app.py
import azure.functions as func, logging

app = func.FunctionApp()

@app.route(route="ado-events", auth_level=func.AuthLevel.FUNCTION, methods=["POST"])
def ado_events(req: func.HttpRequest) -> func.HttpResponse:
    event = req.get_json()
    if event.get("eventType") == "build.complete":
        build = event["resource"]
        if build.get("result") == "failed":
            logging.warning("Build %s failed on %s", build["buildNumber"], build["sourceBranch"])
            # create_bug(...), notify Teams, or hand off to an agent
    return func.HttpResponse(status_code=200)
```
