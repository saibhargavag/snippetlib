from fastapi import FastAPI
import os, socket

app = FastAPI()


@app.get("/")
def root():
    return {"message": "hello from SnippetLib", "host": socket.gethostname(), "env": os.getenv("APP_ENV", "dev")}


@app.get("/healthz")
def healthz():
    return {"status": "ok"}
