---
id: containers
title: Docker & Kubernetes
subtitle: Containers from first image to production clusters: build, deploy, scale, secure and monitor
icon: K8s
color: #0ea5e9
order: 3
template: k8s-app
---
Uses the tools people actually reach for: Dockerfile, Docker CLI and Compose, `kubectl`, YAML manifests, Helm, and Prometheus/Grafana for monitoring. AKS-specific bits use the Azure CLI.

# Container basics
@template docker-app

## Containers vs images vs VMs
@level beginner
@tags docker, concepts, image, container, layers

An **image** is a read-only template made of stacked **layers** (OS libs, runtime, your app). A **container** is a running instance of an image: an ordinary process on the host that is isolated with its own filesystem view, process list and network (Linux namespaces) and limited in CPU and memory (cgroups). Containers share the host kernel instead of booting their own OS, so they start in milliseconds and are much lighter than VMs.

The relationship is the same as class and object: one image, many containers. Two consequences to remember:

- **Containers are disposable.** Anything written inside one is lost when it is removed. Keep data in a volume or an external service.
- **An image name is `registry/repository:tag`.** A tag such as `1.27-alpine` is a movable label; pin a specific version (never rely on `latest`) so today's build and next month's build use the same base.

```mermaid
flowchart TB
    subgraph VM["Virtual machines"]
      direction TB
      A1[App A] --- G1[Guest OS] 
      A2[App B] --- G2[Guest OS]
      G1 & G2 --- H1[Hypervisor] --- HW1[Hardware]
    end
    subgraph CT["Containers"]
      direction TB
      C1[App A] & C2[App B] & C3[App C] --- R[Container runtime] --- OS[Host OS kernel] --- HW2[Hardware]
    end
```

```bash
docker pull nginx:1.27-alpine           # download an image
docker images                           # list images
docker run -d --name web -p 8080:80 nginx:1.27-alpine
docker ps                               # running containers
docker logs -f web                      # follow logs
docker exec -it web sh                  # shell inside the container
curl -I http://localhost:8080           # HTTP/1.1 200 OK   (host port 8080 -> container port 80)
docker stop web && docker rm web
docker run --rm -it python:3.12-slim python -c "print('hello')"   # one-off command; --rm deletes the container afterwards
docker system prune -af                 # clean unused images/containers (asks nothing with -f: use with care)
```

## Writing a good Dockerfile
@level beginner
@tags dockerfile, build, cache, best-practices

Each instruction creates a layer, and Docker **caches** layers: when you rebuild, it reuses every layer up to the first instruction whose inputs changed and re-runs everything after it. So order instructions from least to most frequently changing. Dependencies change rarely and source changes constantly, which is why the file below copies `requirements.txt` and installs *before* copying the source. A code-only change then rebuilds in seconds instead of reinstalling every package.

The other habits that matter:

- **Small, pinned base image** (`python:3.12-slim`, not `python:latest`): fewer vulnerabilities, faster pulls, repeatable builds.
- **`.dockerignore`** keeps `.git`, virtual environments and secrets out of the build context and out of the image.
- **Run as a non-root user**, so a compromised app does not own the container. Create the user after installing packages and switch with `USER`.
- **Exec-form `CMD ["..."]`** makes your app PID 1, so it receives the stop signal and can shut down cleanly.
- **Never put secrets in the image** (`ENV`, `COPY .env`): anyone who can pull it can read them. Inject them at run time.

```docker Dockerfile (Python API)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

# 1. Dependencies first (cached unless requirements change)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 2. Then source code
COPY src/ ./src

RUN useradd --create-home appuser
USER appuser

EXPOSE 8000
HEALTHCHECK CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

```text .dockerignore
.git
.venv
__pycache__
*.pyc
.env
tests/
```

## Multi-stage builds
@level intermediate
@tags dockerfile, multi-stage, dotnet, image-size, security

Building an app needs compilers and SDKs; running it does not. A **multi-stage** build has several `FROM` lines: an early stage uses the heavy SDK image to compile, and the final stage starts from a small runtime image and copies in only the build output with `COPY --from=build`. Everything else in the build stage is discarded, so the final image has no compilers or source code. It is smaller, pulls faster and has a much smaller attack surface.

Inside the build stage the same caching rule applies: copy the project file and run `dotnet restore` before copying the source, so packages are only restored again when dependencies change.

```mermaid
flowchart LR
    S1["Stage 1: build<br/>mcr.microsoft.com/dotnet/sdk:9.0<br/>~800 MB"] -->|COPY --from=build /app/publish| S2["Stage 2: final<br/>dotnet/aspnet:9.0-alpine<br/>~110 MB"]
```

```docker Dockerfile (.NET API)
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src
COPY *.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:9.0-alpine AS final
WORKDIR /app
COPY --from=build /app/publish .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "MyApi.dll"]
```

## Docker Compose for local stacks
@level beginner
@tags compose, local-dev, multi-container

**Compose** defines a multi-container app (API, database, cache) in one YAML file and starts it with one command, which makes it the standard way to run a realistic stack on a laptop.

- Compose puts all services on one private network where **the service name is the hostname**. That is why the API below connects to `db:5432` and `cache:6379`, not `localhost`.
- `ports` publishes a container port on your machine (`host:container`). Only publish what you need to reach from outside; the database below is reachable by the API without being published.
- `depends_on` with `condition: service_healthy` waits until the database's **healthcheck** passes. Plain `depends_on` only waits for the container to start, not for the database to accept connections.
- A named **volume** (`pgdata`) keeps the data when containers are recreated. `docker compose down -v` deletes it.

The credentials here are throwaway values for local use only.

```yaml compose.yaml
services:
  api:
    build: .
    ports: ["8000:8000"]
    environment:
      DATABASE_URL: postgresql://app:app@db:5432/app
      REDIS_URL: redis://cache:6379
    depends_on:
      db: { condition: service_healthy }
  db:
    image: postgres:16-alpine
    environment: { POSTGRES_USER: app, POSTGRES_PASSWORD: app, POSTGRES_DB: app }
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app"]
      interval: 5s
  cache:
    image: redis:7-alpine
volumes:
  pgdata:
```

```bash
docker compose up -d --build     # build and start
docker compose logs -f api
docker compose down -v           # stop and remove volumes
```

## Push images to Azure Container Registry
@level intermediate
@tags acr, registry, push, azure

A **registry** stores and distributes images. The image's full name says where it lives, so to push to Azure Container Registry you tag it with the registry's login server (`<name>.azurecr.io/<repository>:<tag>`), authenticate, and push. `az acr build` uploads your source and builds in the cloud, so CI agents need no Docker daemon.

Tag each build with something unique and immutable (a version, the Git SHA or the build ID). Deploying `latest` makes it impossible to tell what is running or to roll back. Registry names are globally unique, so replace `acrsnippets` with your own.

```bash
ACR=acrsnippets
az acr create -g rg-containers -n $ACR --sku Standard
az acr login -n $ACR

docker build -t $ACR.azurecr.io/api:1.0.0 .
docker push $ACR.azurecr.io/api:1.0.0

# Or build remotely in ACR (great for CI)
az acr build -r $ACR -t api:{{.Run.ID}} -t api:latest .
az acr repository show-tags -n $ACR --repository api -o table
```


# Kubernetes basics

## Kubernetes architecture
@level beginner
@tags kubernetes, architecture, control-plane, nodes

Kubernetes is **declarative**: you describe the state you want in YAML ("3 replicas of this image"), and controllers work continuously to make reality match it. This **reconciliation loop** is the idea behind everything else: if a pod crashes or a node dies, the actual state no longer matches the desired state, so Kubernetes creates a replacement without anyone asking.

The **control plane** stores the desired state and makes decisions: the **API server** is the only door in (kubectl, CI and every other component talk to it), **etcd** is the database, the **scheduler** picks a node for each new pod, and the **controller manager** runs the reconciliation loops. **Worker nodes** run your pods: the **kubelet** on each node starts the containers through a container runtime and reports status back.

```mermaid
flowchart LR
    U[kubectl / CI] -->|YAML| API[API server]
    subgraph CP[Control plane]
      API <--> ETCD[(etcd)]
      API <--> SCH[Scheduler]
      API <--> CM[Controller manager]
    end
    subgraph N1[Node 1]
      K1[kubelet] --> P1[Pod] & P2[Pod]
    end
    subgraph N2[Node 2]
      K2[kubelet] --> P3[Pod]
    end
    API <--> K1 & K2
```

| Object | Purpose |
|---|---|
| Pod | One or more containers sharing network/storage |
| Deployment | Manages replica Pods, rolling updates |
| Service | Stable virtual IP / DNS for a set of Pods |
| Ingress | HTTP routing from outside into Services |
| ConfigMap / Secret | Configuration and sensitive values |
| Namespace | Logical isolation for teams/environments |

## Create an AKS cluster and connect
@level beginner
@tags aks, azure, cluster, kubectl, setup

AKS is managed Kubernetes: Azure runs the control plane for you. Enable managed identity, workload identity and the monitoring add-on from day one.

```bash
RG=rg-aks; NAME=aks-snippets; LOC=westeurope
az group create -n $RG -l $LOC
az aks create -g $RG -n $NAME \
  --node-count 2 --node-vm-size Standard_D4s_v5 \
  --enable-managed-identity --enable-oidc-issuer --enable-workload-identity \
  --enable-cluster-autoscaler --min-count 2 --max-count 5 \
  --attach-acr acrsnippets --enable-addons monitoring --generate-ssh-keys

az aks get-credentials -g $RG -n $NAME
kubectl get nodes -o wide
kubectl config get-contexts
```

## Deployment and Service
@level beginner
@tags deployment, service, replicas, manifest

Pods come and go, and each new pod gets a new IP, so you never manage or address pods directly. Two objects solve this:

- A **Deployment** keeps N replicas of a pod template running. Change the template (for example a new image tag) and it performs a **rolling update**: new pods start and must become ready before old ones are removed.
- A **Service** gives those pods one stable virtual IP and DNS name (`api` inside the namespace, `api.default.svc.cluster.local` in full) and load-balances across whichever pods are ready right now.

**Labels are the glue.** The Service does not know about the Deployment; it sends traffic to any ready pod whose labels match its `selector`. The three places that must agree are marked below. If they don't, the Service has no endpoints, which is the most common reason for "it's running but I can't reach it".

Set resource **requests** (what the scheduler reserves for the pod) on every container, and a memory **limit** (exceeding it gets the container OOMKilled). Many teams leave CPU unlimited, because a CPU limit throttles the app even when the node has spare CPU.

```mermaid
flowchart LR
    S[Service: api<br/>selector app=api] --> P1[Pod app=api]
    S --> P2[Pod app=api]
    S --> P3[Pod app=api]
    D[Deployment replicas: 3] -.manages.-> RS[ReplicaSet] -.creates.-> P1 & P2 & P3
```

```yaml api.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  labels: { app: api }
spec:
  replicas: 3
  selector:
    matchLabels: { app: api }      # (1) which pods this Deployment owns
  template:
    metadata:
      labels: { app: api }         # (2) labels stamped on every pod: must match (1)
    spec:
      containers:
        - name: api
          image: acrsnippets.azurecr.io/api:1.0.0
          ports: [{ containerPort: 8000 }]
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits:   { memory: 256Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: { app: api }           # (3) send traffic to ready pods with this label
  ports: [{ port: 80, targetPort: 8000 }]   # Service port 80 -> containerPort 8000
  type: ClusterIP                  # reachable inside the cluster only (default)
```

```bash
kubectl apply -f api.yaml
kubectl get deploy,rs,pods,svc -l app=api
kubectl get endpoints api             # the pod IPs behind the Service; empty means the selector matches nothing
kubectl port-forward svc/api 8080:80  # then open http://localhost:8080
```

## kubectl essentials
@level beginner
@tags kubectl, cli, cheat-sheet, debugging

The commands you will use every day, in the order you reach for them when something is wrong: **get** (what exists and what state is it in), **describe** (why: the Events at the bottom explain scheduling, image pull and probe failures), **logs** (what the app said), **exec** (look around inside). Then the commands that change things.

Most commands accept `-n <namespace>`, `-l <label-selector>`, `-o wide|yaml|json` and `-w` (watch). Add `--dry-run=server` or run `kubectl diff` before applying to a shared cluster.

```bash
kubectl get pods -A -o wide                     # all namespaces
kubectl describe pod api-7d9c-abc               # events: why is it Pending/CrashLoop?
kubectl logs deploy/api -f --since=10m          # follow logs
kubectl logs api-7d9c-abc -c sidecar --previous # previous crashed container
kubectl exec -it deploy/api -- sh
kubectl get events --sort-by=.lastTimestamp
kubectl top pods --sort-by=memory               # needs metrics-server

kubectl set image deploy/api api=acrsnippets.azurecr.io/api:1.1.0
kubectl rollout status deploy/api
kubectl rollout undo deploy/api                 # roll back
kubectl scale deploy/api --replicas=5

kubectl apply -f k8s/ --dry-run=server          # validate against the API
kubectl diff -f k8s/                            # preview changes
```


# Kubernetes building blocks

## ConfigMaps and Secrets
@level beginner
@tags configmap, secret, configuration, env

Keep configuration outside the image, so the same image runs in dev, test and prod. **ConfigMaps** hold non-sensitive config. **Secrets** hold sensitive values, but note that they are only base64-encoded, not encrypted, unless the cluster enables encryption at rest; restrict who can read them with RBAC, or keep the real secrets in Key Vault (see Workload Identity below).

Both can be consumed in two ways, and they behave differently when the value changes:

| Injected as | Good for | When the ConfigMap/Secret changes |
|---|---|---|
| Environment variables (`envFrom`, `valueFrom`) | Simple key/value settings | Pods keep the old value until they are restarted |
| Mounted files (`volumeMounts`) | Whole config files, certificates | Files update in place within a minute or so; the app must re-read them |

`stringData` lets you write the secret as plain text in the manifest; Kubernetes stores it base64-encoded under `data`. Never commit real secret values to Git.

```yaml
apiVersion: v1
kind: ConfigMap
metadata: { name: api-config }
data:
  LOG_LEVEL: info
  appsettings.json: |
    { "FeatureFlags": { "NewCheckout": true } }
---
apiVersion: v1
kind: Secret
metadata: { name: api-secrets }
type: Opaque
stringData:
  DB_PASSWORD: change-me
---
# In the Deployment pod spec:
#   containers:
#   - name: api
#     envFrom:
#       - configMapRef: { name: api-config }
#       - secretRef:    { name: api-secrets }
#     volumeMounts:
#       - { name: cfg, mountPath: /app/config }
#   volumes:
#     - name: cfg
#       configMap: { name: api-config, items: [{ key: appsettings.json, path: appsettings.json }] }
```

## Health probes
@level intermediate
@tags probes, liveness, readiness, startup, health

Probes tell Kubernetes about your app's health:

- **startupProbe**: is the app done starting? Other probes wait until it passes.
- **readinessProbe**: can it take traffic? Failing removes the pod from Service endpoints.
- **livenessProbe**: is it stuck? Failing restarts the container.

Don't make liveness depend on downstream services, or one database blip restarts everything. A good split: **liveness** answers "is this process healthy?" and checks nothing external, while **readiness** answers "can I serve a request right now?" and may check critical dependencies.

Without a readiness probe, a pod receives traffic the moment its container starts, which causes errors during every rollout. Without a startup probe, a slow-starting app can be killed by its liveness probe before it has finished booting. Below, the startup probe allows up to 30 x 2 = 60 seconds.

```yaml
containers:
  - name: api
    image: acrsnippets.azurecr.io/api:1.0.0
    startupProbe:
      httpGet: { path: /health/startup, port: 8000 }
      failureThreshold: 30
      periodSeconds: 2
    readinessProbe:
      httpGet: { path: /health/ready, port: 8000 }
      periodSeconds: 5
    livenessProbe:
      httpGet: { path: /health/live, port: 8000 }
      periodSeconds: 10
      failureThreshold: 3
```

## Ingress and TLS
@level intermediate
@tags ingress, tls, nginx, routing, cert-manager

A Service of type `ClusterIP` is only reachable inside the cluster. An **Ingress** is a set of HTTP routing rules ("requests for this host and path go to that Service") that lets many apps share one public IP and one TLS setup instead of a load balancer each.

The Ingress object is only configuration: an **ingress controller** (ingress-nginx, the AKS application routing add-on, or Application Gateway for Containers) must be running in the cluster to act on it, and `ingressClassName` selects which controller handles this Ingress. With **cert-manager** installed, the annotation below makes it request a TLS certificate for the listed hosts and store it in the named Secret, renewing it automatically.

```mermaid
flowchart LR
    I((Internet)) --> LB[Load balancer] --> IC[Ingress controller]
    IC -->|api.contoso.com /| S1[Service api]
    IC -->|api.contoso.com /admin| S2[Service admin]
```

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: api
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt
spec:
  ingressClassName: webapprouting.kubernetes.azure.com
  tls:
    - hosts: [api.contoso.com]
      secretName: api-tls
  rules:
    - host: api.contoso.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend: { service: { name: api, port: { number: 80 } } }
```

## Persistent storage
@level intermediate
@tags pvc, storage, statefulset, volumes

A container's filesystem disappears with the pod. For data that must survive, a pod uses a **PersistentVolumeClaim (PVC)**: a request for "10 GiB of this kind of storage". The **StorageClass** named in the claim provisions the actual disk on demand (on AKS: Azure Disk or Azure Files) and the volume outlives any individual pod.

Access modes matter: an Azure Disk is `ReadWriteOnce` (attached to one node at a time), while Azure Files supports `ReadWriteMany` (shared by pods on many nodes).

Use a **StatefulSet** rather than a Deployment for databases and anything else that needs a stable identity. Its pods get fixed names (`redis-0`, `redis-1`), start in order, and `volumeClaimTemplates` gives **each replica its own volume** that is re-attached when the pod is recreated. For production databases, prefer a managed service over running your own in the cluster.

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata: { name: redis }
spec:
  serviceName: redis
  replicas: 1
  selector: { matchLabels: { app: redis } }
  template:
    metadata: { labels: { app: redis } }
    spec:
      containers:
        - name: redis
          image: redis:7-alpine
          volumeMounts: [{ name: data, mountPath: /data }]
  volumeClaimTemplates:
    - metadata: { name: data }
      spec:
        accessModes: [ReadWriteOnce]
        storageClassName: managed-csi-premium
        resources: { requests: { storage: 10Gi } }
```


# Scaling and packaging
@template k8s-app, helm-chart

## Autoscaling: HPA and KEDA
@level intermediate
@tags hpa, keda, autoscaling, scaling

Three autoscalers work at different levels and are usually combined:

| Scaler | Scales | Based on |
|---|---|---|
| **Horizontal Pod Autoscaler (HPA)** | Number of pods | CPU, memory or custom metrics |
| **KEDA** | Number of pods, down to **zero** | Event sources: queue length, Kafka lag, Prometheus queries, schedules |
| **Cluster autoscaler** | Number of nodes | Pods that can't be scheduled for lack of capacity |

CPU utilization in an HPA is measured **relative to the pod's CPU request**, so `averageUtilization: 70` means "70% of what each pod requested". A Deployment without resource requests cannot be autoscaled on CPU. The HPA needs metrics-server (installed on AKS by default). Do not also set `replicas` in a manifest you re-apply, or each deploy resets the count the autoscaler chose.

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 2
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 70 } }
---
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: { name: worker }
spec:
  scaleTargetRef: { name: worker }
  minReplicaCount: 0
  maxReplicaCount: 30
  triggers:
    - type: azure-servicebus
      metadata: { queueName: jobs, messageCount: "20" }
      authenticationRef: { name: servicebus-auth }
```

## Helm charts
@level intermediate
@tags helm, charts, templating, packaging

**Helm** is the package manager for Kubernetes. A **chart** is a folder of manifest templates plus a `values.yaml` of defaults. Installing a chart creates a **release**: a named, versioned set of resources that you upgrade and roll back as one unit.

Templates use Go templating: `{{ .Values.x }}` reads a value, `{{ .Release.Name }}` is the release name, and `{{ include "mychart.fullname" . }}` calls a helper defined in `_helpers.tpl`. Values are layered, with later sources winning: the chart's `values.yaml`, then each `-f file.yaml` in order, then `--set key=value`. That is how one chart serves every environment.

Always render with `helm template` (or `helm upgrade --dry-run`) and read the output before applying. `--atomic` rolls the release back automatically if the upgrade fails.

```text Chart layout
mychart/
  Chart.yaml          # name, version
  values.yaml         # defaults
  templates/
    deployment.yaml   # uses {{ .Values.* }}
    service.yaml
```

```yaml templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "mychart.fullname" . }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector: { matchLabels: { app: {{ .Release.Name }} } }
  template:
    metadata: { labels: { app: {{ .Release.Name }} } }
    spec:
      containers:
        - name: app
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
          resources: {{- toYaml .Values.resources | nindent 12 }}
```

```bash
helm create mychart
helm lint mychart
helm template api mychart -f values-prod.yaml | less     # render locally
helm upgrade --install api mychart -n prod --create-namespace -f values-prod.yaml --atomic
helm history api -n prod
helm rollback api 3 -n prod
```

## Kustomize overlays
@level intermediate
@tags kustomize, overlays, environments, gitops

**Kustomize** (built into `kubectl`) customizes plain YAML without a template language. You keep ordinary manifests in a `base` folder, and each environment has an **overlay** that lists what to change: the namespace, image tags, replica counts or any patched field. The base stays valid YAML that you can apply and read on its own.

Rule of thumb: Kustomize for your own apps where environments differ in a few fields; Helm when you distribute a package to others or need real logic (conditionals, loops). The two combine well: render a chart, then apply an overlay.

```yaml overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: prod
resources:
  - ../../base
images:
  - name: acrsnippets.azurecr.io/api
    newTag: "1.4.2"
patches:
  - target: { kind: Deployment, name: api }
    patch: |
      - op: replace
        path: /spec/replicas
        value: 6
```

```bash
kubectl kustomize overlays/prod     # preview
kubectl apply -k overlays/prod
```


# Security

## RBAC and service accounts
@level advanced
@tags rbac, security, service-account, least-privilege

Kubernetes **RBAC** answers "who may do what to which resources". Permissions are additive (there are no deny rules), and they are built from three pieces:

- A **Role** lists allowed **verbs** (`get`, `list`, `create`, `patch`, `delete`...) on **resources** within one namespace. A **ClusterRole** does the same cluster-wide.
- A **subject** is a user, a group or a **ServiceAccount** (the identity a pod runs as).
- A **RoleBinding** attaches a role to subjects.

Every pod uses its namespace's `default` service account unless you say otherwise. Give each workload or pipeline its own service account with only what it needs, and verify with `kubectl auth can-i`, which answers yes or no for any identity.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata: { name: deployer, namespace: apps }
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata: { name: deploy-manager, namespace: apps }
rules:
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "patch", "update"]
  - apiGroups: [""]
    resources: ["pods", "pods/log"]
    verbs: ["get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: { name: deployer-binding, namespace: apps }
subjects: [{ kind: ServiceAccount, name: deployer, namespace: apps }]
roleRef: { kind: Role, name: deploy-manager, apiGroup: rbac.authorization.k8s.io }
```

```bash
kubectl auth can-i patch deployments -n apps --as=system:serviceaccount:apps:deployer    # yes
kubectl auth can-i delete deployments -n apps --as=system:serviceaccount:apps:deployer   # no  (verb not granted)
kubectl auth can-i --list -n apps --as=system:serviceaccount:apps:deployer               # everything it may do
```

## Pod security and network policies
@level advanced
@tags security, securitycontext, networkpolicy, hardening

Harden every pod with a `securityContext`: run as a non-root user, make the root filesystem read-only, forbid privilege escalation and drop all Linux capabilities. Each setting removes something an attacker would need after compromising the app. An app that must write temporary files gets an `emptyDir` volume mounted at `/tmp`.

By default **every pod can talk to every other pod** in the cluster. **NetworkPolicies** act as a firewall between pods: start with a default-deny policy for the namespace, then allow only the flows you need. Policies select pods by label, they are additive, and they are only enforced when the cluster has a network policy engine (on AKS: Azure Network Policy, Cilium or Calico). If you also deny egress, remember to allow DNS (port 53) or nothing will resolve.

```yaml
# Container securityContext
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  readOnlyRootFilesystem: true
  allowPrivilegeEscalation: false
  capabilities: { drop: ["ALL"] }
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny, namespace: apps }
spec:
  podSelector: {}
  policyTypes: [Ingress]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: allow-frontend-to-api, namespace: apps }
spec:
  podSelector: { matchLabels: { app: api } }
  ingress:
    - from: [{ podSelector: { matchLabels: { app: frontend } } }]
      ports: [{ port: 8000 }]
```

## Workload Identity and Key Vault secrets
@level advanced
@tags workload-identity, keyvault, csi, aks, secrets

**Workload Identity** lets a pod call Azure services with **no stored secret at all**. The chain of trust:

1. AKS acts as an OIDC issuer and gives the pod a short-lived, signed token for its Kubernetes service account.
2. A **federated credential** on a managed identity says "trust tokens from this cluster for exactly this namespace and service account".
3. The Azure SDK in the pod exchanges the Kubernetes token for an Entra ID token for that managed identity, and uses it to call Key Vault, Storage and so on.

The `--subject` must match `system:serviceaccount:<namespace>:<serviceaccount>` exactly; a typo there is the usual cause of `AADSTS70021`. Combine this with the **Key Vault CSI driver** if you prefer secrets mounted as files.

```mermaid
sequenceDiagram
    participant Pod
    participant AKS as AKS OIDC issuer
    participant Entra as Entra ID
    participant KV as Key Vault
    Pod->>AKS: projected service account token
    Pod->>Entra: exchange token (federated credential)
    Entra-->>Pod: access token for managed identity
    Pod->>KV: get secret with access token
```

```bash
az identity create -g rg-aks -n id-api
CLIENT_ID=$(az identity show -g rg-aks -n id-api --query clientId -o tsv)
ISSUER=$(az aks show -g rg-aks -n aks-snippets --query oidcIssuerProfile.issuerUrl -o tsv)
az identity federated-credential create -g rg-aks --identity-name id-api -n api-fic \
  --issuer $ISSUER --subject system:serviceaccount:apps:api --audiences api://AzureADTokenExchange
az role assignment create --assignee $CLIENT_ID --role "Key Vault Secrets User" \
  --scope $(az keyvault show -n kv-snippets --query id -o tsv)
```

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: api
  namespace: apps
  annotations: { azure.workload.identity/client-id: "<CLIENT_ID>" }
---
# Pod template must carry the label:  azure.workload.identity/use: "true"
# and use serviceAccountName: api. DefaultAzureCredential then just works.
```


# Monitoring and troubleshooting

## Prometheus and Grafana with Helm
@level intermediate
@tags prometheus, grafana, monitoring, metrics, helm

The **kube-prometheus-stack** chart installs Prometheus (scrapes metrics), Alertmanager and Grafana with ready-made Kubernetes dashboards. On AKS you can instead use **Azure Managed Prometheus + Managed Grafana**.

```mermaid
flowchart LR
    A[App /metrics] -->|scrape| P[(Prometheus)]
    N[node-exporter] -->|scrape| P
    K[kube-state-metrics] -->|scrape| P
    P --> G[Grafana dashboards]
    P --> AM[Alertmanager] --> T[Teams / PagerDuty]
```

```bash
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  -n monitoring --create-namespace
kubectl -n monitoring port-forward svc/monitoring-grafana 3000:80

# AKS managed alternative
az aks update -g rg-aks -n aks-snippets --enable-azure-monitor-metrics \
  --grafana-resource-id <grafana-id> --azure-monitor-workspace-resource-id <amw-id>
```

## Expose app metrics and alert on them
@level advanced
@tags prometheus, servicemonitor, promql, alerts

Prometheus works by **pulling**: your app exposes its current numbers as text on a `/metrics` endpoint, and Prometheus scrapes it every few seconds and stores the time series. Three steps wire that up: instrument the app, tell Prometheus where to scrape with a **ServiceMonitor**, then write **PromQL** alerts.

Two metric types cover most needs. A **Counter** only goes up (requests, errors); you query its *rate*, as in `rate(http_requests_total[5m])`. A **Histogram** records durations in buckets so you can compute percentiles. Together they give the **RED** signals for any service: **R**ate, **E**rrors, **D**uration. Keep label values to a small fixed set (route, status); a label per user or request ID creates millions of series.

The ServiceMonitor's `release` label must match your kube-prometheus-stack release name, and `port: metrics` refers to a *named* port on the Service.

```python app.py
# pip install prometheus-client
from prometheus_client import Counter, Histogram, start_http_server
REQUESTS = Counter("http_requests_total", "Requests", ["route", "status"])
LATENCY = Histogram("http_request_duration_seconds", "Latency", ["route"])
import random, time

start_http_server(9100)        # serves http://localhost:9100/metrics in a background thread
while True:                    # stand-in for real request handling
    with LATENCY.labels("/orders").time():                       # observes how long the block takes
        time.sleep(random.uniform(0.01, 0.2))
        REQUESTS.labels("/orders", random.choice(["200", "200", "200", "500"])).inc()
# curl -s localhost:9100/metrics | grep http_requests_total
#   http_requests_total{route="/orders",status="200"} 37.0
```

```yaml servicemonitor.yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata: { name: api, labels: { release: monitoring } }
spec:
  selector: { matchLabels: { app: api } }
  endpoints: [{ port: metrics, interval: 30s }]
---
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata: { name: api-alerts, labels: { release: monitoring } }
spec:
  groups:
    - name: api
      rules:
        - alert: HighErrorRate
          expr: sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.05
          for: 10m
          labels: { severity: critical }
          annotations: { summary: "API 5xx rate above 5%" }
```

## Container Insights with KQL
@level intermediate
@tags azure-monitor, kql, log-analytics, container-insights

With the AKS monitoring add-on, container logs and inventory land in **Log Analytics**. Query them with **KQL** to find crashing pods, errors and noisy containers.

```sql KQL
// Pods restarting in the last hour
KubePodInventory
| where TimeGenerated > ago(1h)
| summarize Restarts = max(ContainerRestartCount) by Namespace, Name
| where Restarts > 0
| order by Restarts desc

// Error lines from container logs
ContainerLogV2
| where TimeGenerated > ago(30m) and LogMessage has_any ("error", "exception")
| project TimeGenerated, PodNamespace, PodName, ContainerName, LogMessage
| take 100
```

## Troubleshooting flow
@level intermediate
@tags troubleshooting, crashloopbackoff, pending, imagepullbackoff, debugging

Most pod problems fall into a few states, and the status tells you where to look. Work from the outside in: `kubectl get pods` for the status, `kubectl describe` for the reason (Events at the bottom), then logs.

| Status | Meaning | First check |
|---|---|---|
| `Pending` | Not scheduled to a node yet | Events: insufficient CPU/memory, unbound PVC, taints |
| `ImagePullBackOff` | The node can't pull the image | Image name and tag; registry access (`az aks check-acr`) |
| `CrashLoopBackOff` | Container starts, exits, and is restarted with growing delays | `kubectl logs --previous`; exit code 137 means OOMKilled |
| `Running` but 0/1 ready | Readiness probe failing | Probe path and port; dependencies |
| Running and ready, no traffic | Service or Ingress wiring | `kubectl get endpoints`; labels vs selector |

```mermaid
flowchart TD
    S[Pod not working] --> Q{Status?}
    Q -->|Pending| P[describe pod: Insufficient cpu/memory?<br/>PVC unbound? node selector/taints?]
    Q -->|ImagePullBackOff| I[Wrong image/tag?<br/>Registry auth / ACR attach?]
    Q -->|CrashLoopBackOff| C[logs --previous<br/>bad config, missing env, OOMKilled?]
    Q -->|Running but not Ready| R[readiness probe path/port?<br/>dependency down?]
    Q -->|Running, no traffic| T[Service selector matches labels?<br/>targetPort correct? NetworkPolicy?]
```

```bash
kubectl describe pod <pod> | sed -n '/Events/,$p'
kubectl logs <pod> --previous
kubectl get pod <pod> -o jsonpath='{.status.containerStatuses[*].lastState.terminated.reason}'
kubectl get endpoints api            # empty = selector doesn't match any ready pod
kubectl debug -it <pod> --image=busybox --target=api   # ephemeral debug container
kubectl run tmp --rm -it --image=curlimages/curl -- curl -s http://api.apps.svc/health
```
