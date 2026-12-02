"""SnippetLib starter for CrewAI.  Run: python main.py"""
import os
from dotenv import load_dotenv
from crewai import Agent, Task, Crew, Process, LLM  # noqa: F401

load_dotenv()
llm = LLM(model=os.getenv("MODEL", "azure/gpt-4o-mini"))   # reads AZURE_API_KEY / AZURE_API_BASE / AZURE_API_VERSION

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====
