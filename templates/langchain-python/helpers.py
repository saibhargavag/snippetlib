"""LangChain helpers: llm / model (chat) and embeddings, configured from .env."""
import os
from dotenv import load_dotenv
from langchain_openai import AzureChatOpenAI, AzureOpenAIEmbeddings

load_dotenv()
# LangChain's init_chat_model("azure_openai:...") reads OPENAI_API_VERSION
os.environ.setdefault("OPENAI_API_VERSION", os.getenv("AZURE_OPENAI_API_VERSION", "2024-10-21"))

DEPLOYMENT = os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o-mini")
llm = AzureChatOpenAI(azure_deployment=DEPLOYMENT, temperature=0)
model = llm
embeddings = AzureOpenAIEmbeddings(azure_deployment=os.getenv("AZURE_OPENAI_EMBEDDING_DEPLOYMENT", "text-embedding-3-small"))
