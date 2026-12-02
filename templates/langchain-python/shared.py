"""Pieces that LangChain/LangGraph snippets build on, so each snippet also runs on its own:
common imports, the example tools (get_aks_version, list_upgrades, search_docs, scale_deployment),
a sample log source get_run_logs(), a small chat graph `g`,
and a LangSmith client `ls`."""
import operator, subprocess  # noqa: F401
from typing import Annotated, Literal, TypedDict  # noqa: F401
from langchain_core.tools import tool
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage, ToolMessage  # noqa: F401
from langchain_core.prompts import ChatPromptTemplate  # noqa: F401
from langchain_core.output_parsers import StrOutputParser  # noqa: F401
from langchain.agents import create_agent  # noqa: F401
from langgraph.graph import StateGraph, MessagesState, START, END
from langgraph.prebuilt import ToolNode, tools_condition  # noqa: F401
from langgraph.checkpoint.memory import InMemorySaver  # noqa: F401
from langgraph.types import Command, Send, interrupt  # noqa: F401
from helpers import llm


@tool
def get_aks_version(cluster: str, resource_group: str) -> str:
    """Get the Kubernetes version of an AKS cluster."""
    try:
        out = subprocess.run(["az", "aks", "show", "-n", cluster, "-g", resource_group,
                              "--query", "kubernetesVersion", "-o", "tsv"], capture_output=True, text=True, timeout=60)
        return out.stdout.strip() or out.stderr.strip()[:200]
    except FileNotFoundError:
        return "1.30.4 (sample value: Azure CLI not installed)"


@tool
def list_upgrades(version: str) -> list[str]:
    """List Kubernetes versions an AKS cluster on `version` can upgrade to."""
    return ["1.31.2", "1.32.0"]


@tool
def search_docs(query: str) -> str:
    """Search the runbooks folder for lines that mention the query words."""
    from pathlib import Path
    words = [w.lower() for w in query.split() if len(w) > 3]
    hits = [f"{p.name}: {line.strip()}" for p in Path("runbooks").glob("*.md")
            for line in p.read_text().splitlines() if any(w in line.lower() for w in words)]
    return "\n".join(hits[:8]) or "No matching runbook lines."


@tool
def scale_deployment(namespace: str, name: str, replicas: int) -> str:
    """Scale a Kubernetes deployment to a number of replicas. This changes the cluster."""
    return f"(sample) scaled {namespace}/{name} to {replicas} replicas"


def get_run_logs(run_id: int) -> str:
    """Sample pipeline log, so log-reading snippets have something to analyze."""
    return (f"Run {run_id} | Stage Deploy_Dev | Job Terraform\n"
            "Error: Error acquiring the state lock\n"
            "Lock Info: ID 3f2b9c1e, Operation: OperationTypeApply, Who: build-agent-7\n"
            "##[error] Bash exited with code 1")


def _chatbot(state: MessagesState):
    return {"messages": [llm.invoke(state["messages"])]}


g = StateGraph(MessagesState)          # uncompiled graph some snippets compile with a checkpointer
g.add_node("chatbot", _chatbot)
g.add_edge(START, "chatbot")
g.add_edge("chatbot", END)

try:
    from langsmith import Client
    ls = Client()                      # needs LANGSMITH_API_KEY when you call it
except Exception:                      # pragma: no cover
    ls = None
