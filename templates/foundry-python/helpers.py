"""Azure AI Foundry helpers: credential, project client and settings from .env."""
import os
from dotenv import load_dotenv
from azure.identity import DefaultAzureCredential
from azure.ai.projects import AIProjectClient

load_dotenv()
credential = DefaultAzureCredential()
PROJECT_ENDPOINT = os.environ["PROJECT_ENDPOINT"]
MODEL = os.getenv("MODEL_DEPLOYMENT_NAME", "gpt-4o-mini")
project = AIProjectClient(endpoint=PROJECT_ENDPOINT, credential=credential)
