"""Tiny in-memory stand-ins for systems some snippets refer to (stores, indexes, trace lookups).
Use them to try a snippet locally; swap in Cosmos DB, AI Search, LangSmith etc. for real use."""
from types import SimpleNamespace


class ListStore:
    """feedback_store / golden / approved_index style store."""
    def __init__(self, rows=None):
        self.rows = list(rows or [])
    def insert(self, row): self.rows.append(row)
    add = insert
    def query(self, *_args, **_kw): return list(self.rows)
    def all(self): return list(self.rows)


class TraceStore:
    """traces.get(run_id) -> object with question, answer, docs, messages."""
    def __init__(self):
        self.items = {}
    def put(self, run_id, **fields):
        self.items[run_id] = SimpleNamespace(**{"docs": [], "messages": [], **fields})
    def get(self, run_id): return self.items[run_id]


class DictIndex:
    """index.upsert / merge / delete keyed by id."""
    def __init__(self): self.docs = {}
    def upsert(self, docs):
        for d in docs: self.docs[d["id"]] = d
    def merge(self, docs):
        for d in docs: self.docs.setdefault(d["id"], {}).update(d)
    def delete(self, ids):
        for i in ids: self.docs.pop(i, None)


# ---------------------------------------------------------------------------
# Stand-ins for the "real systems" that tool and agent snippets call.
# main.py imports these names, so snippets that mention k8s, ado_client, get_run_logs(),
# audit_log() and friends run as pasted. Replace them with real clients in your project.
# ---------------------------------------------------------------------------
_SAMPLE_LOG = """Run 1832 | Stage Deploy_Dev | Job Terraform
Initializing the backend...
Error: Error acquiring the state lock
Lock Info: ID 3f2b9c1e, Operation: OperationTypeApply, Who: build-agent-7
##[error] Bash exited with code 1"""


def get_run_logs(run_id: int = 1832) -> str:
    """Log text of a pipeline run (sample data)."""
    return _SAMPLE_LOG.replace("1832", str(run_id))


def search_logs(query: str, run_id: int = 1832) -> str:
    """Lines of the sample log that contain any word of the query."""
    words = [w.lower() for w in query.split()]
    hits = [l for l in get_run_logs(run_id).splitlines() if any(w in l.lower() for w in words)]
    return "\n".join(hits) or "No matching log lines."


def get_timeline(run_id: int = 1832) -> list[dict]:
    """Stages and jobs of a run with their result (sample data)."""
    return [{"stage": "Build", "job": "BuildTest", "result": "succeeded"},
            {"stage": "Deploy_Dev", "job": "Terraform", "result": "failed"}]


def audit_log(**event) -> None:
    """Where side-effecting tools record who/what/why. Prints; use a durable log for real."""
    print("[audit]", {k: v for k, v in event.items() if k != "args"} | {"args": str(event.get("args"))[:200]})


def log_event(name: str, **fields) -> None:
    print(f"[event] {name}", fields)


def notify_teams(text: str) -> None:
    """Stand-in for posting an approval card or message to Teams."""
    print("[teams]", text)


class _Pod(SimpleNamespace):
    pass


class FakeK8s:
    """k8s.list_pods / get_replicas / scale over a small in-memory cluster."""
    def __init__(self):
        self.replicas = {("prod", "checkout"): 3, ("prod", "api"): 4, ("dev", "api"): 1}
        self.pods = {"prod": [_Pod(name="checkout-7d9c-abc", phase="Running", restarts=14, last_reason="OOMKilled"),
                              _Pod(name="checkout-7d9c-def", phase="Running", restarts=0, last_reason=None),
                              _Pod(name="api-5b6f-xyz", phase="Pending", restarts=0, last_reason="Unschedulable")],
                     "dev": [_Pod(name="api-6c8d-qrs", phase="Running", restarts=0, last_reason=None)]}
    def namespaces(self): return list(self.pods)
    def list_pods(self, namespace): return list(self.pods.get(namespace, []))
    def get_replicas(self, namespace, name): return self.replicas.get((namespace, name), 0)
    def scale(self, namespace, name, replicas): self.replicas[(namespace, name)] = replicas


k8s = FakeK8s()


def known_namespaces() -> list[str]:
    return k8s.namespaces()


class FakeAdo:
    """ado_client.failed_runs(pipeline, since_hours, branch) -> objects with id/name/branch/finished."""
    def failed_runs(self, pipeline, since_hours=24, branch=None):
        runs = [SimpleNamespace(id=1832, name=pipeline, branch="main", finished="2026-11-30T09:41Z"),
                SimpleNamespace(id=1829, name=pipeline, branch="feature/retry", finished="2026-11-30T08:12Z")]
        return [r for r in runs if branch in (None, r.branch)]


ado_client = FakeAdo()


class FakeRunbooks:
    """runbooks.search(query, top) -> titles + summaries;  runbooks.get(id) -> full text."""
    DOCS = {
        "aks-oomkilled": ("Pods OOMKilled on AKS", "Find the pod's memory limit and usage, then raise the limit or fix the leak.",
                          "# Pods OOMKilled on AKS\n1. kubectl describe pod <pod> and read Last State.\n"
                          "2. Compare usage (kubectl top pod) with the memory limit.\n3. Raise the limit or fix the leak, then roll out."),
        "tf-state-lock": ("Terraform state lock errors", "Another run holds the lock; wait for it or force-unlock.",
                          "# Terraform state lock\n1. Find the run named in Lock Info.\n2. If it is still running, wait.\n"
                          "3. If it crashed: terraform force-unlock <LOCK_ID>."),
    }
    def search(self, query, top=10):
        words = [w.lower() for w in query.split() if len(w) > 2]
        hits = [SimpleNamespace(id=i, title=t, summary=s) for i, (t, s, _) in self.DOCS.items()
                if any(w in (t + " " + s).lower() for w in words)]
        return (hits or [SimpleNamespace(id=i, title=t, summary=s) for i, (t, s, _) in self.DOCS.items()])[:top]
    def get(self, doc_id):
        return self.DOCS[doc_id][2]


runbooks = FakeRunbooks()
feedback_store = ListStore()
