"""SnippetLib starter: Azure SDK for Python.  Run: az login && python main.py"""
import os
from dotenv import load_dotenv
from azure.identity import DefaultAzureCredential

load_dotenv()
credential = DefaultAzureCredential()
STORAGE_URL = os.getenv("AZURE_STORAGE_ACCOUNT_URL")
VAULT_URL = os.getenv("KEY_VAULT_URL")

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====
