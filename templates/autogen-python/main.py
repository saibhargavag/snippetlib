"""SnippetLib starter for AutoGen.  Run: python main.py"""
import asyncio, os  # noqa: F401
from dotenv import load_dotenv
from autogen_agentchat.agents import AssistantAgent  # noqa: F401
from autogen_agentchat.ui import Console  # noqa: F401
from autogen_agentchat.teams import RoundRobinGroupChat, SelectorGroupChat  # noqa: F401
from autogen_agentchat.conditions import TextMentionTermination, MaxMessageTermination  # noqa: F401
from autogen_ext.models.openai import AzureOpenAIChatCompletionClient

load_dotenv()
_auth = {"api_key": os.environ["AZURE_OPENAI_API_KEY"]} if os.getenv("AZURE_OPENAI_API_KEY") else {}
if not _auth:
    from autogen_ext.auth.azure import AzureTokenProvider
    from azure.identity import DefaultAzureCredential
    _auth = {"azure_ad_token_provider": AzureTokenProvider(DefaultAzureCredential(), "https://cognitiveservices.azure.com/.default")}

model = model_client = AzureOpenAIChatCompletionClient(
    azure_endpoint=os.environ["AZURE_OPENAI_ENDPOINT"],
    azure_deployment=os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o-mini"),
    model=os.getenv("AZURE_OPENAI_MODEL", "gpt-4o-mini"),
    api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-10-21"),
    **_auth,
)

# ===== PASTE SNIPPET BELOW =====


# ===== END SNIPPET =====
