"""SnippetLib starter for Microsoft Agent Framework (Python).  Run: python main.py"""
import asyncio  # noqa: F401
from dotenv import load_dotenv
from agent_framework.azure import AzureOpenAIChatClient  # noqa: F401  reads AZURE_OPENAI_ENDPOINT / AZURE_OPENAI_CHAT_DEPLOYMENT_NAME
from azure.identity import AzureCliCredential  # noqa: F401

load_dotenv()

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====
