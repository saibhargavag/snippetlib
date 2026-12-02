"""Azure DevOps REST helpers.  ado("GET", f"{PROJECT}/_apis/build/builds", params={"$top": 5})"""
import base64, os
import requests
from dotenv import load_dotenv

load_dotenv()
ORG_URL = os.environ["ADO_ORG_URL"].rstrip("/")
PROJECT = os.getenv("ADO_PROJECT", "")
ORG = ORG_URL.rsplit("/", 1)[-1]          # organization name, used by snippets that build full URLs
API_VERSION = "7.1"
ADO_RESOURCE = "499b84ac-1321-427f-aa17-267ca6975798/.default"   # Azure DevOps app id for Entra tokens

session = requests.Session()
if os.getenv("ADO_PAT"):
    token = base64.b64encode(f":{os.environ['ADO_PAT']}".encode()).decode()
    session.headers["Authorization"] = f"Basic {token}"
else:
    from azure.identity import AzureCliCredential
    session.headers["Authorization"] = f"Bearer {AzureCliCredential().get_token(ADO_RESOURCE).token}"


def headers() -> dict:
    """Auth header for snippets that call requests directly: requests.get(url, headers=headers())."""
    return {"Authorization": session.headers["Authorization"]}


def ado(method: str, path: str, **kw):
    """path is relative to the org, e.g. f"{PROJECT}/_apis/pipelines". Returns parsed JSON (or None)."""
    params = kw.pop("params", {}) or {}
    params.setdefault("api-version", API_VERSION)
    r = session.request(method, f"{ORG_URL}/{path.lstrip('/')}", params=params, **kw)
    r.raise_for_status()
    return r.json() if r.content else None
