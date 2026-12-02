---
title: C# console app (.NET 9)
summary: Runs any C# language snippet: statements go in Program.cs, types in Snippet.cs.
---
# C# console app (.NET 9)

Runs any C# language snippet: statements go in Program.cs, types in Snippet.cs.

**Needs:** the [.NET 9 SDK](https://dotnet.microsoft.com/download) (`dotnet --version` should print 9.x).

1. Copy this folder and open a terminal in it.
2. Paste the snippet's runnable statements between the markers in `Program.cs`. Paste its `using` lines at the top of `Program.cs`.
3. Paste classes, records, structs, interfaces and enums between the markers in `Snippet.cs`. C# needs top-level statements to come before type declarations, so keeping types in their own file avoids compile errors.
4. If the snippet's **Before you run** note lists NuGet packages, add them with `dotnet add package <Name>`.
5. Run it:

```bash
dotnet run
```

`await` works directly in `Program.cs`, so async snippets need no changes.
