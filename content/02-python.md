---
id: python
title: Python for Cloud, DevOps & AI
subtitle: Fundamentals to advanced, always in the context of automation, cloud SDKs and AI projects
icon: Py
color: #3b82f6
order: 2
template: python-script
---
Python 3.11+. Examples lean towards what you actually write in cloud, DevOps and AI work: scripts that call APIs, parse config, talk to Azure, and feed LLMs. Comments starting with `# =>` show what a line prints, so you can check your run against them.

# Getting started

## Project layout, uv and pyproject.toml
@level intermediate
@tags packaging, uv, pyproject, venv, dependencies

A **virtual environment** is a private folder of packages for one project, so project A's `pydantic 2` never collides with project B's `pydantic 1` or with the system Python. Declare what the project needs in `pyproject.toml`, and commit a **lock file** that pins exact versions so a teammate or a CI run installs precisely what you tested.

**uv** is a very fast all-in-one tool that creates the venv, resolves and locks dependencies, and runs commands inside the environment (`uv run`), so you never need to "activate" anything. The classic `venv` + `pip` pair works everywhere and is shown as the alternative.

```bash
uv init my-agent && cd my-agent      # creates pyproject.toml
uv add httpx pydantic-settings openai
uv add --dev pytest ruff mypy
uv run pytest                        # runs inside the managed venv
uv run ruff check . --fix            # lint + autofix
uv lock                              # reproducible uv.lock

# Classic alternative
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

```ini pyproject.toml
[project]
name = "my-agent"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = ["httpx>=0.27", "openai>=1.40", "pydantic-settings>=2.3"]

[project.scripts]
my-agent = "my_agent.cli:main"

[tool.ruff]
line-length = 110
```


# Language basics

## Data types, f-strings and unpacking
@level beginner
@tags types, strings, f-strings, unpacking

Python is dynamically typed: a name points to an object, and the *object* has the type. Core built-ins: `int`, `float`, `str`, `bool`, `list`, `tuple`, `dict`, `set`, `None`. Some are **immutable** (`str`, `int`, `tuple`: operations return a new object) and some are **mutable** (`list`, `dict`, `set`: operations change the object in place, and every name pointing at it sees the change).

**f-strings** format values inline, with a format spec after the colon (`:.2f` for two decimals, `:>8` to right-align, `:,` for thousands separators). **Unpacking** assigns several names at once, and `*rest` collects whatever is left over.

```python
region = "westeurope"
vm_count = 3
cost_per_hour = 0.096

print(f"{vm_count} VMs in {region} cost ${vm_count * cost_per_hour:.2f}/h")
print(f"{region=}")                       # debug form: region='westeurope'

name, size, *tags = ["web-01", "Standard_B2s", "prod", "frontend"]
first, *_, last = range(10)              # 0 ... 9
a, b = 1, 2
a, b = b, a                              # swap
print(name, tags, first, last, a, b)     # => web-01 ['prod', 'frontend'] 0 9 2 1

# Names are labels on objects: two names can point at the same mutable object
prod = ["web-01"]
alias = prod                             # same list, not a copy
alias.append("web-02")
print(prod)                              # => ['web-01', 'web-02']
copy = list(prod)                        # an independent copy
print(1 == 1.0, 1 is 1.0, 0.1 + 0.2 == 0.3)   # => True False False   (== compares values; floats are approximate)
```

## Lists, dicts, sets and comprehensions
@level beginner
@tags list, dict, set, comprehension

Pick the collection by the question you ask of it: a **list** keeps order and duplicates, a **dict** maps keys to values (and is what every JSON API response becomes), and a **set** answers "is this in here?" instantly and removes duplicates.

A **comprehension** builds a collection in one expression. Read it as `[what_to_keep for item in source if condition]`: the same as a `for` loop with an `append`, but shorter and faster. Use `{...}` with `key: value` for a dict and `{...}` with single values for a set.

For optional keys, `d["key"]` raises `KeyError` when the key is missing while `d.get("key", default)` returns the default, which is what you want for tags, labels and other fields that may not be there.

```python
resources = [
    {"name": "kv-prod", "type": "Microsoft.KeyVault/vaults", "tags": {"env": "prod"}},
    {"name": "st-dev", "type": "Microsoft.Storage/storageAccounts", "tags": {"env": "dev"}},
    {"name": "st-prod", "type": "Microsoft.Storage/storageAccounts", "tags": {}},
]

prod = [r["name"] for r in resources if r["tags"].get("env") == "prod"]
by_type = {r["name"]: r["type"].split("/")[-1] for r in resources}
untagged = {r["name"] for r in resources if not r["tags"]}
types = sorted({r["type"] for r in resources})

from collections import Counter, defaultdict
count_by_type = Counter(r["type"] for r in resources)
groups = defaultdict(list)                       # missing keys start as an empty list
for r in resources:
    groups[r["tags"].get("env", "none")].append(r["name"])

print(prod)                    # => ['kv-prod']
print(by_type)                 # => {'kv-prod': 'vaults', 'st-dev': 'storageAccounts', 'st-prod': 'storageAccounts'}
print(untagged)                # => {'st-prod'}
print(count_by_type.most_common(1))   # => [('Microsoft.Storage/storageAccounts', 2)]
print(dict(groups))            # => {'prod': ['kv-prod'], 'dev': ['st-dev'], 'none': ['st-prod']}
```

## Functions, type hints and docstrings
@level beginner
@tags functions, type-hints, kwargs, defaults

Type hints document intent and let tools (mypy, Pyright, your IDE) catch bugs before you run anything. They are **not enforced at runtime**: Python will happily accept a `str` where you wrote `int`.

Two habits prevent real bugs:

- **Keyword-only arguments.** Everything after a bare `*` must be passed by name, so a call reads `summarize_costs(items, top=1)` instead of a mysterious positional `1`.
- **No mutable defaults.** A default value is created once, when the function is defined, and then shared by every call. `def add(tags=[])` therefore keeps growing the same list across calls. Use `None` as the default and create the object inside the function.

`*args` collects extra positional arguments into a tuple and `**kwargs` collects extra keyword arguments into a dict.

```python
from typing import Iterable

def summarize_costs(items: Iterable[dict], *, currency: str = "USD", top: int = 3) -> list[tuple[str, float]]:
    """Return the top N resources by cost."""
    ranked = sorted(((i["name"], float(i["cost"])) for i in items), key=lambda x: x[1], reverse=True)
    return ranked[:top]

def add_tag(tags: dict[str, str] | None = None, **extra: str) -> dict[str, str]:
    tags = dict(tags or {})        # avoid mutable default trap
    tags.update(extra)
    return tags

print(summarize_costs([{"name": "aks", "cost": 410}, {"name": "sql", "cost": 220}], top=1))
# => [('aks', 410.0)]
print(add_tag({"env": "dev"}, owner="alex", costCenter="42"))
# => {'env': 'dev', 'owner': 'alex', 'costCenter': '42'}

def buggy(item, bucket=[]):        # the mutable-default trap, for comparison
    bucket.append(item)
    return bucket
print(buggy("a"), buggy("b"))      # => ['a', 'b'] ['a', 'b']   one shared list, not two
```

## Exceptions and context managers
@level beginner
@tags exceptions, context-manager, with, cleanup

Catch the **specific** exception you can handle; a bare `except:` or `except Exception:` that just passes hides real bugs. When you translate a low-level error into one that means something to your caller, use `raise NewError(...) from err`: the original is kept as `__cause__` and both tracebacks are shown, so nothing is lost.

A **context manager** (anything used with `with`) guarantees that cleanup runs whether the block finishes normally or raises: files close, locks release, timers stop. Write your own with `@contextmanager`: the code before `yield` is the setup, the code after it (in `finally`) is the teardown.

The full statement is `try` / `except` / `else` (runs only if nothing was raised) / `finally` (always runs).

```python
import time
from contextlib import contextmanager

class DeploymentError(Exception):
    pass

@contextmanager
def timer(label: str):
    start = time.perf_counter()
    try:
        yield
    finally:
        print(f"{label} took {time.perf_counter() - start:.2f}s")

def deploy(name: str) -> None:
    try:
        with timer(f"deploy {name}"):
            raise TimeoutError("ARM deployment timed out")
    except TimeoutError as err:
        raise DeploymentError(f"Deployment of {name} failed") from err

try:
    deploy("web")
except DeploymentError as e:
    print(e, "| cause:", repr(e.__cause__))
# => deploy web took 0.00s
# => Deployment of web failed | cause: TimeoutError('ARM deployment timed out')
```

## Files, paths, JSON and YAML
@level beginner
@tags pathlib, json, yaml, files, config

`pathlib.Path` is the modern way to work with files: join parts with `/`, and read or write a whole file in one call. Build paths from `Path(__file__).parent` (the script's own folder) rather than relying on the current working directory, which changes depending on where the script is started from.

`json` is in the standard library: `loads`/`dumps` work on strings, `load`/`dump` on open files. YAML (pipelines, Kubernetes manifests) needs `pip install pyyaml`. Always use `yaml.safe_load`: plain `yaml.load` can construct arbitrary Python objects from a malicious file. A manifest file often holds several documents separated by `---`, which is what `safe_load_all` is for.

The starter template includes `config/settings.json`, `deployment.yaml` and `infra/main.tf`, so this snippet runs as is.

```python
import json
from pathlib import Path
import yaml   # pip install pyyaml

root = Path(__file__).parent
cfg_path = root / "config" / "settings.json"

cfg = json.loads(cfg_path.read_text()) if cfg_path.exists() else {"env": "dev"}

with open(root / "deployment.yaml") as f:
    docs = list(yaml.safe_load_all(f))          # multi-document manifests
images = [c["image"] for d in docs if d["kind"] == "Deployment"
          for c in d["spec"]["template"]["spec"]["containers"]]

out = root / "out"
out.mkdir(exist_ok=True)
(out / "images.json").write_text(json.dumps(images, indent=2))
for p in root.rglob("*.tf"):                   # recursive search
    print(p.relative_to(root))                 # => infra/main.tf
print(cfg["env"], images)
# => dev ['myacr.azurecr.io/api:1.4.2', 'mcr.microsoft.com/oss/envoyproxy/envoy:v1.29']
```


# Language constructs

## Classes and dataclasses
@level beginner
@tags classes, dataclass, oop

A class bundles data with the behaviour that belongs to it. For classes that mainly hold data, `@dataclass` writes the boilerplate for you: `__init__` (from the annotated fields), `__repr__` (a readable printout) and `__eq__` (compare by value).

- `frozen=True` makes instances immutable and hashable, so they can be dict keys or set members. Good for identifiers and settings.
- `field(default_factory=dict)` gives each instance its own fresh dict or list. A plain `= {}` default is rejected by dataclasses precisely because it would be shared (the mutable-default trap).
- A `@classmethod` such as `parse` is an alternative constructor: it builds an instance from another representation.

Use a dataclass for internal data you trust and a Pydantic model when the data comes from outside and must be validated.

```python
from dataclasses import dataclass, field, asdict

@dataclass(frozen=True)
class ResourceId:
    subscription: str
    group: str
    name: str

    @classmethod
    def parse(cls, rid: str) -> "ResourceId":
        p = rid.strip("/").split("/")
        return cls(subscription=p[1], group=p[3], name=p[-1])

@dataclass
class Deployment:
    name: str
    replicas: int = 1
    labels: dict[str, str] = field(default_factory=dict)

    def scale(self, n: int) -> None:
        if n < 0:
            raise ValueError("replicas must be >= 0")
        self.replicas = n

rid = ResourceId.parse("/subscriptions/123/resourceGroups/rg-app/providers/Microsoft.Web/sites/my-api")
d = Deployment("api", labels={"app": "api"})
d.scale(3)
print(rid)          # => ResourceId(subscription='123', group='rg-app', name='my-api')
print(asdict(d))    # => {'name': 'api', 'replicas': 3, 'labels': {'app': 'api'}}
print(rid == ResourceId("123", "rg-app", "my-api"))   # => True   (value equality from __eq__)
```

## Generators and lazy pipelines
@level intermediate
@tags generators, yield, streaming, memory

A function that contains `yield` is a **generator**: calling it returns an iterator, and its body runs only as far as the next `yield` each time the consumer asks for a value. Nothing is computed up front and only one item is in memory at a time, so a 20 GB log file or a 500-page API result is processed in constant memory.

Generators compose like a Unix pipe (`cat | grep | cut`): each stage pulls from the previous one. `yield from` delegates to another iterable, and `(x for x in items if ...)` is the generator version of a list comprehension. One caveat: a generator can be consumed only once; make a list if you need to loop twice.

The starter template includes `app.log.jsonl`, so this runs as is.

```python
from pathlib import Path
from typing import Iterator
import json

def read_lines(path: Path) -> Iterator[str]:
    with path.open() as f:
        yield from f

def parse(lines: Iterator[str]) -> Iterator[dict]:
    for line in lines:
        if line.strip():
            yield json.loads(line)

def errors(records: Iterator[dict]) -> Iterator[dict]:
    return (r for r in records if r.get("level") == "ERROR")

def paged(client, url: str) -> Iterator[dict]:
    while url:
        page = client.get(url).json()
        yield from page["value"]
        url = page.get("nextLink")

for e in errors(parse(read_lines(Path("app.log.jsonl")))):
    print(e["msg"])
# => db timeout
# => queue unavailable
```

## Decorators
@level advanced
@tags decorators, functools, timing, retry

A **decorator** is a function that takes a function and returns a replacement for it. `@timed` above a `def` is just shorthand for `get_weather = timed(get_weather)`. That lets you add behaviour (timing, retries, caching, auth checks) around many functions without touching their bodies.

- Always apply `functools.wraps(fn)` to the wrapper, or the decorated function loses its name and docstring (which breaks logs, debuggers and tool schemas).
- A decorator **with arguments**, like `@tool("get_weather")`, is one level deeper: a function that returns the actual decorator.
- Decorators stack bottom-up: below, `timed` wraps the function first, then `tool` registers the timed version.

Many AI frameworks register tools exactly like the `tool` decorator here.

```python
import functools, time
from typing import Callable

def timed(fn):
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        try:
            return fn(*args, **kwargs)
        finally:
            print(f"{fn.__name__} took {time.perf_counter() - start:.3f}s")
    return wrapper

TOOLS: dict[str, Callable] = {}
def tool(name: str):
    def register(fn):
        TOOLS[name] = fn
        return fn
    return register

@tool("get_weather")
@timed
def get_weather(city: str) -> str:
    """Return the weather for a city."""
    return f"Sunny in {city}"

print(TOOLS["get_weather"]("Lisbon"))
# => get_weather took 0.000s
# => Sunny in Lisbon
print(get_weather.__name__, "|", get_weather.__doc__)   # => get_weather | Return the weather for a city.   (thanks to wraps)

@functools.lru_cache(maxsize=256)       # built-in decorator: memoize expensive pure functions
def price(sku: str) -> float:
    time.sleep(0.5)                     # pretend this calls a pricing API
    return 0.096

price("Standard_B2s"); price("Standard_B2s")
print(price.cache_info())               # => CacheInfo(hits=1, misses=1, maxsize=256, currsize=1)
```


# Automation and DevOps scripting

## CLI tools with argparse
@level intermediate
@tags cli, argparse, scripts, automation

Every reusable script deserves a proper CLI: help text, typed and validated arguments, sub-commands and an **exit code**. The exit code is how pipelines and shell scripts know whether your tool worked: `0` means success, anything else means failure, so return non-zero on errors instead of only printing them.

`argparse` is in the standard library (Typer and Click are popular alternatives). Putting the logic in `main(argv)` and calling it under `if __name__ == "__main__":` keeps the file importable, which lets a test call `main(["deploy", "dev"])` directly.

```python
#!/usr/bin/env python3
import argparse, sys

def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Manage environments")
    sub = p.add_subparsers(dest="cmd", required=True)

    dep = sub.add_parser("deploy", help="Deploy an environment")
    dep.add_argument("env", choices=["dev", "test", "prod"])
    dep.add_argument("--dry-run", action="store_true")
    dep.add_argument("--replicas", type=int, default=2)

    args = p.parse_args(argv)
    if args.cmd == "deploy":
        print(f"Deploying {args.env} x{args.replicas} (dry run={args.dry_run})")
    return 0

if __name__ == "__main__":
    sys.exit(main())
```

```bash Try it
python main.py --help                          # usage text generated from the parser
python main.py deploy dev --replicas 3         # => Deploying dev x3 (dry run=False)
python main.py deploy staging                  # error: argument env: invalid choice: 'staging'   (exit code 2)
echo $?                                        # the exit code of the last command
```

## Logging properly
@level intermediate
@tags logging, json-logs, observability

Use the `logging` module, not `print`: every message gets a **level** (DEBUG, INFO, WARNING, ERROR), a timestamp and a logger name, and you decide in one place what is shown and where it goes. In production you raise the level to hide noise without touching the code.

In containers, write logs to **stdout** as one JSON object per line. The platform (Kubernetes, Container Apps, Azure Monitor) collects stdout for you, and JSON lets you query by field instead of grepping text. Three habits:

- Create loggers with `logging.getLogger(__name__)` and configure handlers **once**, at program start.
- Pass variable data as fields (`extra=`), not baked into the message, so messages group nicely.
- Inside `except`, use `log.exception(...)`: it logs at ERROR level and attaches the traceback.

```python
import json, logging, sys

class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {"ts": self.formatTime(record), "level": record.levelname,
                   "logger": record.name, "msg": record.getMessage()}
        payload.update(getattr(record, "ctx", {}))
        if record.exc_info:
            payload["exc"] = self.formatException(record.exc_info)
        return json.dumps(payload)

handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(JsonFormatter())
logging.basicConfig(level=logging.INFO, handlers=[handler])
log = logging.getLogger("deployer")

log.info("Deployment started", extra={"ctx": {"env": "prod", "build": "20261130.4"}})
try:
    1 / 0
except ZeroDivisionError:
    log.exception("Unexpected failure")
# => {"ts": "...", "level": "INFO", "logger": "deployer", "msg": "Deployment started", "env": "prod", "build": "20261130.4"}
# => {"ts": "...", "level": "ERROR", "logger": "deployer", "msg": "Unexpected failure", "exc": "Traceback ... ZeroDivisionError: division by zero"}
```

## Running shell commands safely
@level intermediate
@tags subprocess, shell, az-cli, kubectl

Scripts often glue CLIs together. Use `subprocess.run` with these four settings every time:

| Setting | Why |
|---|---|
| A **list** of arguments, no `shell=True` | Each item is passed as one argument, so a value like `"rg; rm -rf /"` stays harmless text instead of becoming a second command |
| `check=True` | A non-zero exit code raises `CalledProcessError` instead of being silently ignored |
| `capture_output=True, text=True` | You get `stdout`/`stderr` back as strings |
| `timeout=` | A hung CLI can't hang your script forever |

Ask CLIs for machine-readable output (`az ... -o json`, `kubectl ... -o json`) and parse that, rather than scraping the human-readable tables.

```python
import json, subprocess

def run(*args: str) -> str:
    try:
        result = subprocess.run(list(args), check=True, capture_output=True, text=True, timeout=120)
    except subprocess.CalledProcessError as e:        # the CLI ran but failed: show what it said
        raise RuntimeError(f"{' '.join(args)} failed ({e.returncode}): {e.stderr.strip()[:300]}") from e
    return result.stdout

groups = json.loads(run("az", "group", "list", "-o", "json"))
for g in groups:
    print(g["name"], g["location"])

pods = json.loads(run("kubectl", "get", "pods", "-n", "default", "-o", "json"))
not_ready = [p["metadata"]["name"] for p in pods["items"]
             if not all(c["ready"] for c in p["status"].get("containerStatuses", []))]
print("Not ready:", not_ready)
```

## Environment config with pydantic-settings
@level intermediate
@tags config, environment, pydantic, twelve-factor, secrets

**Twelve-factor** apps read configuration from **environment variables**, so the same image runs in dev, test and prod with different settings and no secrets live in the code. Reading `os.environ` by hand scatters string lookups and type conversions everywhere.

`pydantic-settings` gives you one typed `Settings` object instead. It reads environment variables (and a local `.env` file for development), converts and validates types, and **fails at startup** with a clear message when something required is missing, rather than halfway through a deployment. Real environment variables win over `.env` values. `SecretStr` hides a value in logs and `repr`; call `.get_secret_value()` at the one place you need it.

Add `.env` to `.gitignore` and commit a `.env.example` with placeholder values.

```python
# pip install pydantic-settings
from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="APP_")

    environment: str = "dev"
    azure_openai_endpoint: str
    azure_openai_deployment: str = "gpt-4o-mini"
    api_key: SecretStr | None = None            # never printed in logs
    max_workers: int = Field(default=4, ge=1, le=64)

import os
os.environ.setdefault("APP_AZURE_OPENAI_ENDPOINT", "https://my-aoai.openai.azure.com")   # normally set outside the program
os.environ.setdefault("APP_MAX_WORKERS", "8")                                             # text in, int out

settings = Settings()   # reads APP_ENVIRONMENT, APP_AZURE_OPENAI_ENDPOINT, APP_MAX_WORKERS ...
print(settings.environment, settings.azure_openai_endpoint, settings.max_workers)
# => dev https://my-aoai.openai.azure.com 8
print(settings.api_key)            # => None   (a set value would print as **********)

# Without APP_AZURE_OPENAI_ENDPOINT, Settings() raises:
#   ValidationError: 1 validation error for Settings  azure_openai_endpoint  Field required
```

## HTTP and REST APIs with retries
@level intermediate
@tags http, requests, httpx, retry, rest

`httpx` supports sync and async with the same API. Three rules for calling any cloud API:

1. **Always set a timeout.** The default for many clients is to wait a very long time, and one stuck call then hangs the whole script.
2. **Call `raise_for_status()`.** A 404 or 500 is not an exception by default; without this you parse an error page as if it were data.
3. **Retry only what is worth retrying**: 429 (rate limited), 5xx and network errors are usually temporary, while a 400, 401 or 404 will fail the same way every time. Wait longer after each attempt (**exponential backoff**) and add randomness (**jitter**) so many clients don't all retry at the same instant.

`tenacity` expresses that policy as a decorator. Reuse one `Client` for many calls: it keeps connections open, which is much faster than a new connection per request.

```python
# pip install httpx tenacity
import httpx
from tenacity import retry, stop_after_attempt, wait_exponential_jitter, retry_if_exception

def is_transient(exc: BaseException) -> bool:
    if isinstance(exc, httpx.HTTPStatusError):
        return exc.response.status_code in (429, 500, 502, 503, 504)
    return isinstance(exc, (httpx.TimeoutException, httpx.ConnectError))

@retry(retry=retry_if_exception(is_transient), stop=stop_after_attempt(5),
       wait=wait_exponential_jitter(initial=1, max=30))
def get_json(client: httpx.Client, url: str, **params) -> dict:
    r = client.get(url, params=params)
    r.raise_for_status()
    return r.json()

with httpx.Client(base_url="https://api.github.com", timeout=10,
                  headers={"Accept": "application/vnd.github+json"}) as client:
    repo = get_json(client, "/repos/microsoft/vscode")
    print(repo["full_name"], repo["stargazers_count"])          # => microsoft/vscode <star count>
    try:
        get_json(client, "/repos/microsoft/does-not-exist")     # 404: not transient, so no retries
    except httpx.HTTPStatusError as e:
        print("Failed fast:", e.response.status_code)           # => Failed fast: 404
```


# Concurrency

## asyncio: concurrent I/O
@level advanced
@tags asyncio, async, concurrency, semaphore

`asyncio` runs many I/O-bound tasks on **one thread**. An `async def` function is a coroutine; at each `await` it hands control back to the event loop, which runs other tasks while this one waits for the network. Twenty-five requests that each take one second finish in roughly one second, not twenty-five.

- Calling a coroutine does not run it. You must `await` it or schedule it with `create_task`.
- `asyncio.TaskGroup` (3.11+) starts tasks and waits for all of them; if one fails, the rest are cancelled and the error is raised. `asyncio.gather` is the older equivalent.
- A `Semaphore` caps how many requests are in flight, so you don't trip API rate limits.
- Never call blocking code (`time.sleep`, `requests.get`) inside a coroutine: it freezes every task. Use the async equivalent or `await asyncio.to_thread(blocking_fn)`.

```python
import asyncio, time
import httpx

async def fetch(client: httpx.AsyncClient, sem: asyncio.Semaphore, url: str) -> int:
    async with sem:
        r = await client.get(url)
        return r.status_code

async def main(urls: list[str]) -> None:
    sem = asyncio.Semaphore(10)
    async with httpx.AsyncClient(timeout=10) as client:
        async with asyncio.TaskGroup() as tg:          # cancels siblings on failure
            tasks = [tg.create_task(fetch(client, sem, u)) for u in urls]
    print([t.result() for t in tasks])            # => [200, 200, ...]  25 results

start = time.perf_counter()
asyncio.run(main(["https://example.com"] * 25))
print(f"25 requests in {time.perf_counter() - start:.1f}s")   # a fraction of 25 sequential calls
```

## Threads vs processes
@level advanced
@tags concurrency, threadpool, multiprocessing, gil

In standard CPython the **GIL** (global interpreter lock) lets only one thread run Python code at a time. Threads still help when the work is mostly *waiting* (network, disk), because a waiting thread releases the GIL. They do not speed up *computing*; for CPU-bound work use **processes**, each with its own interpreter and its own GIL. `concurrent.futures` gives one API for both.

Processes cost more to start and their arguments and results are pickled between processes, so use them for chunky work, and keep the `if __name__ == "__main__":` guard: on Windows and macOS each worker re-imports your script.

| Workload | Use |
|---|---|
| Many HTTP/API calls | `asyncio` or `ThreadPoolExecutor` |
| Calling blocking SDKs | `ThreadPoolExecutor` / `asyncio.to_thread` |
| Parsing, hashing, embeddings on CPU | `ProcessPoolExecutor` |

```python
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor, as_completed
import hashlib, urllib.request

def download(url: str) -> int:
    with urllib.request.urlopen(url, timeout=10) as r:
        return len(r.read())

def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=8) as pool:              # I/O bound
        futures = {pool.submit(download, u): u for u in ["https://example.com"] * 5}
        for f in as_completed(futures):
            print(futures[f], f.result())

    with ProcessPoolExecutor() as pool:                          # CPU bound
        print(list(pool.map(sha256, [b"a" * 10_000_000] * 4))[:1])
```


# Testing
@template python-pytest

## Testing with pytest
@level intermediate
@tags pytest, testing, fixtures, mocking

`pytest` discovers files named `test_*.py` and functions named `test_*`, and uses plain `assert`: when a test fails it shows the actual values on both sides. The four features you will use constantly:

| Feature | What it does |
|---|---|
| `@pytest.mark.parametrize` | Runs one test function over many input/expected pairs; each pair is reported separately |
| **Fixture** (`@pytest.fixture`) | Reusable setup. A test asks for it by naming it as a parameter |
| `monkeypatch` | Temporarily replaces an env var, attribute or function, and undoes it after the test |
| `pytest.raises` | Asserts that the code raises the expected exception |

Tests must not depend on your machine or the network: patch the environment and fake external calls. The starter template's `myapp/utils.py` already contains the two functions tested here.

```python
# test_utils.py   run: pytest -q
import pytest
from myapp.utils import parse_resource_id, get_region

@pytest.mark.parametrize("rid,expected", [
    ("/subscriptions/1/resourceGroups/rg/providers/x/y/vm1", "vm1"),
    ("/subscriptions/1/resourceGroups/rg/providers/x/y/db", "db"),
])
def test_parse(rid, expected):
    assert parse_resource_id(rid).name == expected

@pytest.fixture
def fake_env(monkeypatch):
    monkeypatch.setenv("AZURE_REGION", "eastus")

def test_region_from_env(fake_env):
    assert get_region() == "eastus"

def test_region_default(monkeypatch):
    monkeypatch.delenv("AZURE_REGION", raising=False)      # make sure the variable is absent
    assert get_region() == "westeurope"

def test_invalid_id_raises():
    with pytest.raises(ValueError, match="invalid"):
        parse_resource_id("nope")
```

```bash Run
pytest -q                      # ......  6 passed   (plus the starter's own test)
pytest -q -k region            # only tests whose name contains "region"
pytest -x --lf                 # stop at the first failure; re-run only last failures
```


# Azure SDK for Python
@template python-azure

## Authenticate with DefaultAzureCredential
@level intermediate
@tags azure, identity, managed-identity, authentication

`DefaultAzureCredential` walks a chain (environment, workload identity, managed identity, Azure CLI, VS Code...) and uses the first source that yields a token. The same code therefore works locally after `az login` and in Azure with a managed identity, with no secrets in code.

Azure SDKs come in two families: **management** (`azure-mgmt-*`: create and configure resources, needs a subscription ID and roles like Reader or Contributor) and **data plane** (`azure-storage-blob`, `azure-keyvault-secrets`: use a resource, needs data roles). This snippet is management plane; the next one is data plane. If you get `AuthorizationFailed`, sign-in worked but the identity lacks a role on that scope.

```mermaid
flowchart LR
    A[DefaultAzureCredential] --> B[Environment vars]
    B -->|not found| C[Workload Identity]
    C -->|not found| D[Managed Identity]
    D -->|not found| E[Azure CLI / azd]
    E -->|not found| F[VS Code / PowerShell]
    B & C & D & E & F -->|token| G[(Azure API)]
```

```python
# pip install azure-identity azure-mgmt-resource
from azure.identity import DefaultAzureCredential
from azure.mgmt.resource import ResourceManagementClient

credential = DefaultAzureCredential()
subscription_id = "00000000-0000-0000-0000-000000000000"   # yours: az account show --query id -o tsv
rm = ResourceManagementClient(credential, subscription_id)

for rg in rm.resource_groups.list():
    print(rg.name, rg.location, rg.tags)
```

## Blob Storage and Key Vault
@level intermediate
@tags azure, storage, blob, keyvault, secrets

Data-plane SDKs follow the same pattern: create a client with the account URL and a credential, then call methods. Give the identity an RBAC role such as **Storage Blob Data Contributor** or **Key Vault Secrets User**.

```python
# pip install azure-storage-blob azure-keyvault-secrets
from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import SecretClient
from azure.storage.blob import BlobServiceClient

cred = DefaultAzureCredential()

kv = SecretClient(vault_url="https://kv-snippets.vault.azure.net", credential=cred)
conn_str = kv.get_secret("sql-connection").value

blobs = BlobServiceClient("https://stsnippets.blob.core.windows.net", credential=cred)
container = blobs.get_container_client("reports")
if not container.exists():
    container.create_container()
container.upload_blob("daily/report.json", b'{"ok": true}', overwrite=True)

for b in container.list_blobs(name_starts_with="daily/"):
    print(b.name, b.size, b.last_modified)
```

## Azure Functions (Python v2 model)
@level intermediate
@tags azure-functions, serverless, http-trigger, timer

The **v2 programming model** defines triggers and bindings with decorators in `function_app.py`. Typical uses: webhooks, scheduled cleanup, queue processing.

```python function_app.py
import json, logging
import azure.functions as func

app = func.FunctionApp(http_auth_level=func.AuthLevel.FUNCTION)

@app.route(route="health", methods=["GET"])
def health(req: func.HttpRequest) -> func.HttpResponse:
    return func.HttpResponse(json.dumps({"status": "ok"}), mimetype="application/json")

@app.timer_trigger(schedule="0 0 2 * * *", arg_name="timer")     # 02:00 UTC daily
def nightly_cleanup(timer: func.TimerRequest) -> None:
    logging.info("Cleaning up stale resources")

@app.queue_trigger(arg_name="msg", queue_name="jobs", connection="AzureWebJobsStorage")
def process_job(msg: func.QueueMessage) -> None:
    job = json.loads(msg.get_body())
    logging.info("Processing job %s", job["id"])
```


# Python for AI projects
@template llm-python

## Calling Azure OpenAI
@level intermediate
@tags azure-openai, openai, llm, chat, entra-id

The `openai` package works with Azure OpenAI through the `AzureOpenAI` client. Two things differ from the public OpenAI API:

- **`model` is your deployment name**, the name you chose when deploying a model in Azure, not necessarily the model's own name.
- Prefer **Entra ID** auth over API keys: a token provider fetches and refreshes tokens for you, and access is controlled with the *Cognitive Services OpenAI User* role instead of a shared secret.

A chat request is a list of messages with roles: `system` sets behaviour, `user` is the request, `assistant` holds earlier replies. The response carries the text plus `usage`, the token counts you are billed for. Replace the endpoint and deployment below with yours; in the starter template `helpers.py` already builds this `client` from `.env`.

```python
# pip install openai azure-identity
from azure.identity import DefaultAzureCredential, get_bearer_token_provider
from openai import AzureOpenAI

token_provider = get_bearer_token_provider(DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default")
client = AzureOpenAI(
    azure_endpoint="https://my-aoai.openai.azure.com",
    azure_ad_token_provider=token_provider,
    api_version="2024-10-21",
)

resp = client.chat.completions.create(
    model="gpt-4o-mini",          # your deployment name
    messages=[
        {"role": "system", "content": "You are a concise DevOps assistant."},
        {"role": "user", "content": "Explain blue/green deployment in 2 sentences."},
    ],
    temperature=0.2,
)
print(resp.choices[0].message.content, resp.usage.total_tokens)
```

## Structured output with Pydantic
@level intermediate
@tags pydantic, structured-output, json, validation, llm

Free text is hard to automate: you end up parsing prose with regexes. With **structured outputs** you define the shape you want as a **Pydantic model**, the SDK sends it to the model as a JSON Schema, and generation is constrained to match it. You get back a validated Python object, never malformed JSON.

Design the schema like an API: `Literal[...]` for fixed choices, clear field names, and `Field(description=...)` where a name alone is ambiguous. Limits such as `max_length` are checked by Pydantic after the response arrives, so they catch a bad answer rather than preventing it. The schema guarantees the *shape*, not the *truth*: still check values that matter.

```python
from pydantic import BaseModel, Field
from typing import Literal

class Incident(BaseModel):
    service: str
    severity: Literal["low", "medium", "high", "critical"]
    summary: str = Field(max_length=200)
    suggested_actions: list[str]

completion = client.beta.chat.completions.parse(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Pods in checkout-api crash-loop with OOMKilled since 10:02."}],
    response_format=Incident,
)
incident: Incident = completion.choices[0].message.parsed
print(incident.service, incident.severity)        # e.g. checkout-api high
for step in incident.suggested_actions:
    print("-", step)                              # e.g. - Check the pod's memory limit and recent usage
```

## Embeddings and simple RAG
@level advanced
@tags rag, embeddings, vector-search, retrieval

**Retrieval-Augmented Generation** grounds answers in your documents: embed chunks once, embed the question, retrieve the most similar chunks, and put them in the prompt. In production use a vector store (Azure AI Search, pgvector); the core idea fits in a few lines.

```mermaid
flowchart LR
    subgraph Index["Indexing (offline)"]
      D[Docs] --> C[Chunk] --> E1[Embed] --> V[(Vector store)]
    end
    subgraph Query["Query (online)"]
      Q[Question] --> E2[Embed] --> S[Similarity search]
      V --> S --> P[Prompt + top-k chunks] --> L[LLM] --> A[Grounded answer]
    end
```

```python
import numpy as np

docs = ["AKS supports cluster autoscaler.", "Key Vault stores secrets.", "Use RBAC for least privilege."]

def embed(texts: list[str]) -> np.ndarray:
    r = client.embeddings.create(model="text-embedding-3-small", input=texts)
    return np.array([d.embedding for d in r.data])

doc_vecs = embed(docs)

def retrieve(question: str, k: int = 2) -> list[str]:
    q = embed([question])[0]
    sims = doc_vecs @ q / (np.linalg.norm(doc_vecs, axis=1) * np.linalg.norm(q))
    return [docs[i] for i in np.argsort(-sims)[:k]]

question = "Where should I keep my DB password?"
context = "\n".join(retrieve(question))
answer = client.chat.completions.create(model="gpt-4o-mini", messages=[
    {"role": "system", "content": f"Answer only from this context:\n{context}"},
    {"role": "user", "content": question}])
print(answer.choices[0].message.content)
```

## Streaming LLM responses with FastAPI
@level advanced
@tags fastapi, streaming, sse, api, llm

A full answer can take ten seconds, but the first words are ready in well under one. **Streaming** sends tokens to the user as they are generated, which makes the app feel fast even though total time is unchanged.

**Server-Sent Events (SSE)** is the simplest transport: one long HTTP response where each event is a line `data: ...` followed by a blank line. FastAPI's `StreamingResponse` with an async generator produces exactly that. Send each chunk as JSON so that newlines inside the text cannot break the event framing, and finish with a `[DONE]` marker so the client knows the stream ended on purpose.

```python
# pip install fastapi uvicorn openai azure-identity aiohttp
import json
from azure.identity.aio import DefaultAzureCredential, get_bearer_token_provider
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from openai import AsyncAzureOpenAI
from pydantic import BaseModel

app = FastAPI()
llm = AsyncAzureOpenAI(
    azure_endpoint="https://my-aoai.openai.azure.com", api_version="2024-10-21",
    azure_ad_token_provider=get_bearer_token_provider(DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default"))

class Ask(BaseModel):
    question: str

@app.post("/chat")
async def chat(body: Ask):
    async def events():
        stream = await llm.chat.completions.create(
            model="gpt-4o-mini", stream=True,
            messages=[{"role": "user", "content": body.question}])
        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content:
                yield f"data: {json.dumps({'text': chunk.choices[0].delta.content})}\n\n"
        yield "data: [DONE]\n\n"
    return StreamingResponse(events(), media_type="text/event-stream")
```

```bash Try it
uvicorn main:app --reload
curl -N -X POST http://localhost:8000/chat -H "Content-Type: application/json" \
     -d '{"question": "Explain blue/green deployment in two sentences."}'
# data: {"text": "Blue"}
# data: {"text": "/green"}
# ...
# data: [DONE]
```
