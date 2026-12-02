"""SnippetLib starter for LLM / agent snippets.  Run: python main.py"""
import asyncio, json  # noqa: F401  (many snippets use these)
from helpers import *  # noqa: F401,F403  client, aclient, aoai, MODEL, EMBED_MODEL, chat, llm, raw_llm, ask, ask_sync, embed, cosine, setup_tracing
from fakes import (k8s, known_namespaces, ado_client, runbooks, feedback_store, get_run_logs, search_logs,  # noqa: F401
                   get_timeline, audit_log, log_event, notify_teams)   # in-memory stand-ins for real systems

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====

# Try it: if the snippet only defines functions, call one here, e.g.
# print(llm("Explain a context window in one sentence."))
