---
title: Docker app (FastAPI + Dockerfile + Compose)
summary: A tiny web app to build, run, compose and push, so Dockerfile and Compose snippets have something real to package.
---
# Docker app (FastAPI + Dockerfile + Compose)

A tiny web app to build, run, compose and push, so Dockerfile and Compose snippets have something real to package.

**Needs:** Docker Desktop (or Docker Engine) with Compose v2. Pushing to a registry also needs the Azure CLI.

1. Replace the `Dockerfile` with the snippet's Dockerfile, or merge it in. The app lives in `app/` and listens on port 8000.
2. Build and run it:

```bash
docker build -t snippet-app:dev .
docker run --rm -p 8000:8000 snippet-app:dev
curl http://localhost:8000/healthz
```

3. Compose snippets go in `compose.yaml`. Run them with `docker compose up --build`, and stop with `docker compose down -v`.
4. To push to Azure Container Registry: `az acr login -n <registry>`, then tag the image and `docker push`.
