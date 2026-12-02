// SnippetLib starter: Semantic Kernel / Agent Framework.  Run: dotnet run
using Azure.Identity;

var endpoint = Environment.GetEnvironmentVariable("AZURE_OPENAI_ENDPOINT") ?? throw new InvalidOperationException("Set AZURE_OPENAI_ENDPOINT");
var deployment = Environment.GetEnvironmentVariable("AZURE_OPENAI_DEPLOYMENT") ?? "gpt-4o-mini";
var credential = new AzureCliCredential();

// ===== PASTE SNIPPET BELOW =====


// ===== END SNIPPET =====
