// SnippetLib starter: minimal API.  Run: dotnet run   then open http://localhost:5080/
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls("http://localhost:5080");

// ===== PASTE SERVICE REGISTRATIONS BELOW (builder.Services..., builder.Configuration...) =====


// ===== END =====

var app = builder.Build();
app.MapGet("/", () => "SnippetLib web starter is running");

// ===== PASTE ENDPOINTS / MIDDLEWARE BELOW (app.MapGet..., app.Use...) =====


// ===== END =====

app.Run();
