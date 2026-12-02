---
title: ASP.NET Core minimal API (.NET 9)
summary: For DI, configuration, logging, minimal APIs, resilient HttpClient and Azure SDK snippets.
---
# ASP.NET Core minimal API (.NET 9)

For DI, configuration, logging, minimal APIs, resilient HttpClient and Azure SDK snippets.

**Needs:** the .NET 9 SDK. For Azure snippets, sign in first with `az login` so `DefaultAzureCredential` finds your account.

1. Paste service registrations (`builder.Services...`, `builder.Configuration...`) between the first pair of markers in `Program.cs`.
2. Paste endpoints and middleware (`app.MapGet...`, `app.Use...`) between the second pair.
3. Paste classes, records and interfaces into `Snippet.cs`.
4. Put configuration the snippet reads into `appsettings.json`.
5. Run it and call it:

```bash
dotnet run
curl http://localhost:5080/
```

The project already references Azure.Identity, Azure.Storage.Blobs, Azure.Security.KeyVault.Secrets, Microsoft.Extensions.Http.Resilience and Microsoft.AspNetCore.OpenApi.

A snippet that starts with `var builder = WebApplication.CreateBuilder(args);` is a whole `Program.cs`: replace the template's `Program.cs` with it instead of pasting between the markers.
