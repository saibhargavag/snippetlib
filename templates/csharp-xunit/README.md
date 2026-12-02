---
title: xUnit test project (.NET 9)
summary: For unit-testing snippets: code under test and tests side by side, with NSubstitute for mocks.
---
# xUnit test project (.NET 9)

For unit-testing snippets: code under test and tests side by side, with NSubstitute for mocks.

**Needs:** the .NET 9 SDK.

1. Paste the code under test (classes, interfaces) into `CodeUnderTest.cs`.
2. Paste the test classes into `Tests.cs`.
3. Run the tests:

```bash
dotnet test
```

xunit, the test runner and NSubstitute are already referenced, and `using Xunit;` is global.
