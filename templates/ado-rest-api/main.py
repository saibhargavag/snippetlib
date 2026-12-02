"""SnippetLib starter: Azure DevOps REST API.  Run: python main.py"""
import json  # noqa: F401
from ado import ado, headers, session, ORG, ORG_URL, PROJECT, API_VERSION  # noqa: F401

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====

# Try it: print([p["name"] for p in ado("GET", "_apis/projects")["value"]])
