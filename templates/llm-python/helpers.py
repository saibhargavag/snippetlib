"""Shared helpers for SnippetLib LLM and agent snippets.

Exposes: client, aclient, aoai, MODEL, DEPLOYMENT, EMBED_MODEL, tool, REGISTRY,
         chat(), llm(), ask_sync(), ask() (async), raw_llm(), embed(), cosine(), setup_tracing()
Works with Azure OpenAI (Entra ID sign-in or API key) or, as a fallback, the OpenAI API.
"""
import os
import numpy as np
from dotenv import load_dotenv
from openai import AzureOpenAI, AsyncAzureOpenAI, OpenAI, AsyncOpenAI

from toolkit import tool, REGISTRY  # noqa: F401  (@tool decorator from the Tool design section)

load_dotenv()


def _make_clients():
    endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")
    if endpoint:
        version = os.getenv("AZURE_OPENAI_API_VERSION", "2024-10-21")
        key = os.getenv("AZURE_OPENAI_API_KEY")
        if key:
            auth = {"api_key": key}
        else:  # keyless: uses `az login` locally, managed identity in Azure
            from azure.identity import DefaultAzureCredential, get_bearer_token_provider
            auth = {"azure_ad_token_provider": get_bearer_token_provider(
                DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default")}
        return (AzureOpenAI(azure_endpoint=endpoint, api_version=version, **auth),
                AsyncAzureOpenAI(azure_endpoint=endpoint, api_version=version, **auth))
    if os.getenv("OPENAI_API_KEY"):
        return OpenAI(), AsyncOpenAI()
    raise SystemExit("No model configured. Copy .env.example to .env and set AZURE_OPENAI_ENDPOINT "
                     "(then `az login` or set AZURE_OPENAI_API_KEY), or set OPENAI_API_KEY.")


client, aclient = _make_clients()
aoai = client                                    # some snippets call it aoai
MODEL = os.getenv("AZURE_OPENAI_DEPLOYMENT") or os.getenv("OPENAI_MODEL", "gpt-4o-mini")
DEPLOYMENT = MODEL
EMBED_MODEL = os.getenv("AZURE_OPENAI_EMBEDDING_DEPLOYMENT") or os.getenv("OPENAI_EMBED_MODEL", "text-embedding-3-small")


def _msgs(prompt, system=None):
    if isinstance(prompt, list):
        return prompt
    return ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": prompt}]


def chat(messages, model: str | None = None, **kw) -> str:
    """messages: a list of {role, content} dicts or a plain string."""
    r = client.chat.completions.create(model=model or MODEL, messages=_msgs(messages), **kw)
    return r.choices[0].message.content or ""


def llm(prompt, system: str | None = None, **kw) -> str:
    return chat(_msgs(prompt, system), **kw)


def raw_llm(messages, tools=None, model: str | None = None, **kw):
    """Full chat-completion response (choices, tool_calls, usage). Agent-loop snippets take this as `llm`:
    Harness(llm=raw_llm, ...), compact(raw_llm, messages), reflect(raw_llm, goal, draft)."""
    if tools:
        kw["tools"] = tools
    return client.chat.completions.create(model=model or MODEL, messages=messages, **kw)


def ask_sync(prompt, system: str = "Be concise.", **kw) -> str:
    return chat(_msgs(prompt, system), **kw)


async def ask(prompt, system: str = "Be concise.", model: str | None = None, **kw) -> str:
    r = await aclient.chat.completions.create(model=model or MODEL, messages=_msgs(prompt, system), **kw)
    return r.choices[0].message.content or ""


def embed(text):
    """str -> np.ndarray vector;  list[str] -> list of vectors."""
    items = [text] if isinstance(text, str) else list(text)
    data = client.embeddings.create(model=EMBED_MODEL, input=items).data
    vecs = [np.array(d.embedding, dtype=np.float32) for d in data]
    return vecs[0] if isinstance(text, str) else vecs


def cosine(a, b) -> float:
    a, b = np.asarray(a, dtype=np.float32), np.asarray(b, dtype=np.float32)
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))


def setup_tracing(service: str = "snippetlib"):
    """Send OpenTelemetry traces to Application Insights if configured, else print spans to the console."""
    if os.getenv("APPLICATIONINSIGHTS_CONNECTION_STRING"):
        from azure.monitor.opentelemetry import configure_azure_monitor
        configure_azure_monitor()
        return
    from opentelemetry import trace
    from opentelemetry.sdk.resources import Resource
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import ConsoleSpanExporter, SimpleSpanProcessor
    provider = TracerProvider(resource=Resource.create({"service.name": service}))
    provider.add_span_processor(SimpleSpanProcessor(ConsoleSpanExporter()))
    trace.set_tracer_provider(provider)
