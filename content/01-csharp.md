---
id: csharp
title: C# Language
subtitle: Fundamentals to advanced: types, LINQ, async, generics, DI, performance and testing
icon: C#
color: #8b5cf6
order: 1
template: csharp-console
---
Modern C# (12/13 on .NET 8/9+). Start with **Language basics**, then move to **Async and concurrency**, **Building apps on .NET** and the **Advanced** section once the basics feel natural.

**How to run a snippet.** Each snippet is written so it also compiles as one file: runnable statements come first and type declarations (`class`, `record`, `interface`) come last, because C# requires top-level statements to appear before types. In the starter template, paste the statements into `Program.cs` and the types into `Snippet.cs`. Lines ending in `// => ...` show what the line prints.

# Getting started

## dotnet CLI cheat sheet
@level beginner
@tags dotnet, cli, build, publish, nuget

The `dotnet` CLI handles everything from scaffolding to publishing container images, and it is the same on Windows, macOS, Linux and in CI. A project is a folder with a `.csproj` file; commands act on the project in the current folder unless you pass a path.

Three things worth knowing early:

- `dotnet run` builds and runs in **Debug**. Measure and ship with `-c Release`.
- Everything after `--` goes to *your* program, not to the CLI.
- `dotnet watch` rebuilds and restarts on every file save, which makes trying snippets much faster.

```bash
dotnet new console -n MyTool            # also: webapi, worker, classlib, xunit   (dotnet new list shows all)
cd MyTool
dotnet add package Azure.Identity       # add a NuGet package to the .csproj
dotnet run                              # build + run (Debug)
dotnet watch run                        # re-run automatically when a file changes
dotnet run -- --env dev                 # arguments after -- go to your program
dotnet build -c Release
dotnet test --collect:"XPlat Code Coverage"
dotnet format                           # apply code style from .editorconfig

# Shipping
dotnet publish -c Release -r linux-x64 --self-contained -p:PublishSingleFile=true
dotnet publish -t:PublishContainer      # build an OCI image without a Dockerfile

# Local development secrets (stored outside the repo, never committed)
dotnet user-secrets init
dotnet user-secrets set "Storage:AccountName" "stdevexample"
```



# Language basics

## Types, variables and nullable references
@level beginner
@tags types, var, nullable, null-safety

C# is statically typed. `var` lets the compiler infer the type, but the type is still fixed at compile time. The distinction that explains most surprises is **value types vs reference types**:

| | Value types (`int`, `bool`, `decimal`, `struct`, `enum`) | Reference types (`class`, `string`, arrays, `record`) |
|---|---|---|
| A variable holds | The data itself | A reference to an object on the heap |
| Assignment `b = a` | Copies the data | Copies the reference: both names point to the same object |
| Can be `null`? | Only as `int?` (`Nullable<int>`) | Yes, which is why null-safety matters |

With **nullable reference types** enabled (the default in new projects), `string` means "never null" and `string?` means "may be null". The compiler then warns you at the exact line where a `NullReferenceException` could happen, so treat those warnings as errors to fix, not noise to silence with `!`.

```csharp Program.cs
int count = 42;                 // value type
var name = "Alex";              // inferred as string (non-nullable)
string? nickname = null;        // explicitly nullable

// Null-conditional (?.) returns null instead of throwing; null-coalescing (??) supplies a fallback
int length = nickname?.Length ?? 0;
nickname ??= "dev";             // assign only if currently null

const double TaxRate = 0.18;    // compile-time constant
Console.WriteLine($"{name} has {count} items, nickname={nickname}, len={length}");
// => Alex has 42 items, nickname=dev, len=0

// Value vs reference semantics
int a = 1, b = a;  b++;                       // b is a copy
int[] xs = [1, 2, 3], ys = xs;  ys[0] = 99;   // ys is the same array as xs
Console.WriteLine($"a={a}, b={b}, xs[0]={xs[0]}");
// => a=1, b=2, xs[0]=99
```


## Control flow and pattern matching
@level beginner
@tags switch, patterns, if, loops

Beyond `if`/`for`/`foreach`, modern C# uses **pattern matching**: a `switch` expression tests type, shape and values in one readable block and *returns a value*. The patterns you will use most:

| Pattern | Example | Matches when |
|---|---|---|
| Type | `int n` | the value is an `int` (and binds it to `n`) |
| Relational / logical | `>= 70 and < 90`, `not null` | the comparison holds |
| Property | `{ Region: "EU", Total: > 1000 }` | the named properties match |
| List | `[first, .., last]` | the sequence has that shape |
| Discard | `_` | anything else (the default arm) |

Arms are checked **top to bottom and the first match wins**, so order them from most specific to most general. If no arm matches and there is no `_`, the expression throws, and the compiler warns you about the gap.

```csharp
object input = 75;

string grade = input switch
{
    int n and >= 90 => "A",
    int n and >= 70 => "B",
    int             => "C",
    string { Length: 0 } => "empty",
    null            => "nothing",
    _               => "unknown"
};

// Property pattern: reads like a decision table
var order = new Order("EU", 1200m);
decimal shipping = order switch
{
    { Region: "EU", Total: > 1000 } => 0m,
    { Region: "EU" }                => 9.99m,
    _                               => 19.99m
};

// List pattern: match on the shape of a sequence
string[] args2 = ["deploy", "prod", "--dry-run"];
string action = args2 switch
{
    ["deploy", var env, ..] => $"deploy to {env}",
    []                      => "nothing to do",
    _                       => "unknown command"
};

Console.WriteLine($"{grade}, {shipping}, {action}");
// => B, 0, deploy to prod

record Order(string Region, decimal Total);
```


## Exceptions and error handling
@level beginner
@tags exceptions, try-catch, finally, using

Throw exceptions for **exceptional** situations, not normal control flow. The habits that matter:

- **Catch the most specific type** you can actually handle; let everything else bubble up to one top-level handler that logs it.
- Use an **exception filter** (`when`) to catch only the cases you mean, based on data rather than message text.
- Re-throw with **`throw;`** (keeps the original stack trace), never `throw ex;` (resets it).
- `using` disposes resources even when an exception is thrown, so you rarely need `finally` for cleanup.
- Never swallow exceptions with an empty `catch { }`: the failure still happened, you just can't see it any more.

```csharp
using System.Net;

try
{
    using var reader = new StreamReader("appsettings.json");   // disposed even if an exception is thrown
    var port = int.Parse(reader.ReadLine() ?? "");
}
catch (FileNotFoundException ex)
{
    Console.WriteLine($"Config missing: {ex.FileName}");
}
catch (FormatException)
{
    Console.WriteLine("Port is not a number");
}
finally
{
    Console.WriteLine("Always runs");
}

// Exception filter: handle only 404, let other HTTP failures propagate
using var http = new HttpClient();
try
{
    await http.GetStringAsync("https://api.github.com/repos/dotnet/does-not-exist");
}
catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
{
    Console.WriteLine("Repo not found");
}
catch (HttpRequestException ex)
{
    Console.WriteLine($"HTTP call failed: {ex.StatusCode}");   // e.g. 403 when the API rejects the request
}

// Custom exception that carries context the caller can act on
try { throw new QuotaExceededException("vCPU", 20); }
catch (QuotaExceededException ex) { Console.WriteLine($"{ex.Message} [{ex.Resource}]"); }
// => Quota exceeded for vCPU (limit 20) [vCPU]

public class QuotaExceededException(string resource, int limit)
    : Exception($"Quota exceeded for {resource} (limit {limit})")
{
    public string Resource { get; } = resource;
}
```



# Object-oriented constructs

## Classes, records and structs
@level beginner
@tags class, record, struct, oop, immutability

Choose the right kind of type:

| Kind | Semantics | Use for |
|---|---|---|
| `class` | Reference, identity equality | Services, entities with behaviour |
| `record` | Reference, **value equality**, immutable by default | DTOs, messages, events |
| `struct` / `record struct` | Value type, copied on assignment | Small, short-lived data (points, money) |

**Equality is the practical difference.** Two `class` instances with the same data are *not* equal (they are different objects), while two `record` instances with the same data *are*. Records also give you a readable `ToString()` and the `with` expression, which copies the object with some properties changed instead of mutating it.

**Primary constructors** (C# 12) remove constructor boilerplate. On a `record` the parameters become public properties; on a `class` they are just parameters you can capture, so expose them through properties yourself.

```csharp
var account = new Account("Alex", 100m);
account.Deposit(50m);
Console.WriteLine(account.Balance);                        // => 150

var a = new Customer("1", "alex@contoso.com");
var b = a with { Email = "sam@contoso.com" };              // non-destructive copy; a is unchanged
Console.WriteLine(a == new Customer("1", "alex@contoso.com"));   // => True  (value equality)
Console.WriteLine(b);                                      // => Customer { Id = 1, Email = sam@contoso.com }

var price = new Money(9.99m, "EUR");
var copy = price;                                          // struct: a full copy, not a shared reference
Console.WriteLine(price == copy);                          // => True

public class Account(string owner, decimal balance)
{
    public string Owner { get; } = owner;
    public decimal Balance { get; private set; } = balance;   // only the class itself can change it
    public void Deposit(decimal amount)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(amount);
        Balance += amount;
    }
}

public record Customer(string Id, string Email);
public readonly record struct Money(decimal Amount, string Currency);
```


## Interfaces, inheritance and polymorphism
@level beginner
@tags interface, abstract, polymorphism, solid

An **interface** is a contract: what a type can do, with no say in how. An **abstract class** shares partial implementation between closely related types. **Polymorphism** means the caller works against the contract and the right implementation runs at runtime.

Prefer interfaces for dependencies: `AlertService` below never names a concrete notifier, so you can add a new channel, or pass a fake in a test, without touching it. Prefer composition (a class *has* notifiers) over deep inheritance trees (a class *is a* special kind of notifier). Mark classes `sealed` unless you designed them to be inherited from.

```mermaid
classDiagram
    class INotifier { <<interface>> +SendAsync(msg) Task }
    class EmailNotifier
    class TeamsNotifier
    INotifier <|.. EmailNotifier
    INotifier <|.. TeamsNotifier
    AlertService --> INotifier : depends on
```

```csharp
var alerts = new AlertService([new EmailNotifier(), new TeamsNotifier()]);
await alerts.AlertAsync("disk full on web-01");
// => Email: disk full on web-01
// => Teams: disk full on web-01

public interface INotifier { Task SendAsync(string message); }

public sealed class EmailNotifier : INotifier
{
    public Task SendAsync(string message) { Console.WriteLine($"Email: {message}"); return Task.CompletedTask; }
}
public sealed class TeamsNotifier : INotifier
{
    public Task SendAsync(string message) { Console.WriteLine($"Teams: {message}"); return Task.CompletedTask; }
}

// Depends only on the contract: works with any current or future INotifier
public class AlertService(IEnumerable<INotifier> notifiers)
{
    public Task AlertAsync(string msg) => Task.WhenAll(notifiers.Select(n => n.SendAsync(msg)));
}
```


## Generics and constraints
@level advanced
@tags generics, constraints, repository

Generics let you write a type or method once and reuse it for many types, with full compile-time checking and no boxing. `List<int>` and `List<string>` are the everyday example.

A **constraint** (`where T : ...`) is a promise about `T` that unlocks what you may do with it inside the generic code. Without `where T : IEntity` below, the compiler would reject `item.Id`.

| Constraint | Means | Lets you |
|---|---|---|
| `where T : class` / `struct` | Reference / value type | Use `null` / avoid boxing |
| `where T : IEntity` | Implements an interface | Call its members |
| `where T : new()` | Has a parameterless constructor | Write `new T()` |
| `where T : INumber<T>` | Is a numeric type (.NET 7+) | Use `+`, `T.Zero` (generic math) |

```csharp
var repo = new InMemoryRepository<Server>();
repo.Upsert(new Server("web-01", "westeurope"));
Console.WriteLine(repo.Get("web-01"));                 // => Server { Id = web-01, Region = westeurope }
Console.WriteLine(repo.Get("missing") is null);        // => True

Console.WriteLine(Sum([1, 2, 3]));                     // => 6     (T inferred as int)
Console.WriteLine(Sum([1.5, 2.5]));                    // => 4     (T inferred as double)

// Generic math: one implementation for every numeric type
static T Sum<T>(IEnumerable<T> values) where T : System.Numerics.INumber<T>
{
    T total = T.Zero;
    foreach (var v in values) total += v;
    return total;
}

public interface IEntity { string Id { get; } }
public record Server(string Id, string Region) : IEntity;

public class InMemoryRepository<T> where T : class, IEntity
{
    private readonly Dictionary<string, T> _store = new();
    public void Upsert(T item) => _store[item.Id] = item;       // allowed because T : IEntity
    public T? Get(string id) => _store.GetValueOrDefault(id);
}
```


## Delegates, events and lambdas
@level intermediate
@tags delegates, func, action, events, lambdas

A **delegate** is a type-safe reference to a method, so you can pass behaviour around like data. You rarely declare your own; the built-in ones cover almost everything:

- `Func<int, int, int>`: takes two ints, **returns** an int (the last type parameter is the return type).
- `Action<string>`: takes a string, returns nothing.
- `Predicate<int>`: takes an int, returns `bool`.

A **lambda** (`x => x * 2`) is the short way to write the method inline. An **event** is a delegate that outsiders can only subscribe to (`+=`) or unsubscribe from (`-=`); only the owning class can raise it. That is the observer pattern, and the `?.Invoke` guards against the case where nobody has subscribed.

```csharp
Func<int, int, int> add = (a, b) => a + b;
Action<string> log = msg => Console.WriteLine($"[log] {msg}");
Predicate<int> isEven = n => n % 2 == 0;
log($"{add(2, 3)} even? {isEven(add(2, 3))}");             // => [log] 5 even? False

var monitor = new BuildMonitor();
monitor.BuildCompleted += (_, e) => log($"Build {e.Id} succeeded={e.Succeeded}");
monitor.Complete("1234", true);                             // => [log] Build 1234 succeeded=True

public record BuildEventArgs(string Id, bool Succeeded);

public class BuildMonitor
{
    public event EventHandler<BuildEventArgs>? BuildCompleted;
    public void Complete(string id, bool ok) => BuildCompleted?.Invoke(this, new(id, ok));
}
```

> A subscriber keeps the publisher's reference to it alive. Long-lived publishers with short-lived subscribers are a classic memory leak, so unsubscribe (`-=`) when the subscriber is done.



# Working with data

## Collections and LINQ
@level beginner
@tags linq, list, dictionary, collections, query

Pick the collection by how you access it: `List<T>` for ordered items, `Dictionary<TKey, TValue>` for lookup by key, `HashSet<T>` for "have I seen this?".

**LINQ** gives a declarative way to filter (`Where`), project (`Select`), group (`GroupBy`), sort (`OrderBy`) and aggregate (`Sum`, `Count`, `Any`) any `IEnumerable<T>`. Read a chain top to bottom like a pipeline.

The one thing to really understand is that queries are **lazy** (deferred): building the chain runs nothing. Work happens when you enumerate with `foreach`, `ToList()`, `Count()` and so on, and it happens *again* each time you enumerate. Call `ToList()` once when the source is expensive (a database, an HTTP call) or may change.

```csharp
var vms = new List<Vm>
{
    new("web-01", "westeurope", 4, true),
    new("web-02", "westeurope", 4, false),
    new("db-01",  "eastus",     16, true),
};

var runningByRegion = vms
    .Where(v => v.Running)                                  // filter
    .GroupBy(v => v.Region)                                 // group
    .Select(g => new { Region = g.Key, Cores = g.Sum(v => v.Cores), Count = g.Count() })
    .OrderByDescending(x => x.Cores)                        // sort
    .ToList();                                              // run the query once

foreach (var r in runningByRegion) Console.WriteLine($"{r.Region}: {r.Count} VMs, {r.Cores} cores");
// => eastus: 1 VMs, 16 cores
// => westeurope: 1 VMs, 4 cores

var lookup = vms.ToDictionary(v => v.Name);                 // O(1) access by key
Console.WriteLine(lookup["db-01"].Region);                  // => eastus
Console.WriteLine(vms.Any(v => !v.Running));                // => True
Console.WriteLine(vms.MaxBy(v => v.Cores)!.Name);           // => db-01

// Deferred execution: the query sees items added after it was defined
var stopped = vms.Where(v => !v.Running);
vms.Add(new Vm("web-03", "eastus", 2, false));
Console.WriteLine(stopped.Count());                         // => 2

record Vm(string Name, string Region, int Cores, bool Running);
```


## Result pattern instead of exceptions
@level advanced
@tags result, functional, error-handling, railway

Exceptions are right for the unexpected (disk gone, bug). For **expected** failures such as validation errors or "not found", a `Result<T>` return type is often better: the possibility of failure is visible in the method signature, the caller cannot forget to handle it, and it is far cheaper than throwing in a hot path.

`Match` forces both paths to be handled in one expression. Keep exceptions for the truly exceptional and do not wrap every method in `Result`, or the code gets noisy for no gain.

```csharp
Console.WriteLine(ParsePort("8080").Match(p => $"Port {p}", e => e));    // => Port 8080
Console.WriteLine(ParsePort("99999").Match(p => $"Port {p}", e => e));   // => Invalid port '99999'

var r = ParsePort("abc");
if (!r.IsSuccess) Console.WriteLine($"Rejected: {r.Error}");             // => Rejected: Invalid port 'abc'

static Result<int> ParsePort(string s) =>
    int.TryParse(s, out var p) && p is > 0 and < 65536
        ? Result<int>.Ok(p)
        : Result<int>.Fail($"Invalid port '{s}'");

public readonly record struct Result<T>(T? Value, string? Error)
{
    public bool IsSuccess => Error is null;
    public static Result<T> Ok(T v) => new(v, null);
    public static Result<T> Fail(string e) => new(default, e);
    public TOut Match<TOut>(Func<T, TOut> ok, Func<string, TOut> fail) => IsSuccess ? ok(Value!) : fail(Error!);
}
```



# Async and concurrency

## async / await fundamentals
@level intermediate
@tags async, await, task, io

`async`/`await` frees the thread while waiting on I/O (HTTP, disk, database). An `async` method returns `Task` or `Task<T>`; `await` suspends until it completes and resumes afterwards. Rules of thumb:

- Go **async all the way**. Never block with `.Result` or `.Wait()` (deadlocks, thread starvation).
- **`await` in a row is sequential.** To run independent calls at the same time, start them all first (each call returns a running `Task`), then `await Task.WhenAll(...)`.
- Return `Task`, never `async void` (except event handlers): exceptions in `async void` cannot be caught by the caller and crash the process.
- Pass a `CancellationToken` through every async call chain so timeouts and shutdowns actually stop the work.

`async` does not make code faster or run it on another thread. It lets one thread serve other work while this operation waits, which is what makes a web server scale.

```mermaid
sequenceDiagram
    participant Caller
    participant Method as GetAllAsync
    participant API1
    participant API2
    Caller->>Method: await
    Method->>API1: start request
    Method->>API2: start request
    Note over Method: thread released while waiting
    API1-->>Method: response
    API2-->>Method: response
    Method-->>Caller: combined result
```

```csharp
async Task<string[]> GetAllAsync(HttpClient http, CancellationToken ct)
{
    var t1 = http.GetStringAsync("https://api.github.com/zen", ct);   // both requests are in flight...
    var t2 = http.GetStringAsync("https://example.com", ct);
    return await Task.WhenAll(t1, t2);                                 // ...and we wait for both here
}

using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(10));
using var http = new HttpClient();
http.DefaultRequestHeaders.UserAgent.ParseAdd("snippetlib");

var sw = System.Diagnostics.Stopwatch.StartNew();
var results = await GetAllAsync(http, cts.Token);
Console.WriteLine($"{results.Length} responses in {sw.ElapsedMilliseconds} ms");   // about the time of the slower call, not the sum
Console.WriteLine(results[0]);                                                      // a line of GitHub zen
```

## IAsyncEnumerable: streaming results
@level intermediate
@tags iasyncenumerable, streaming, yield, llm

A method that returns `Task<List<T>>` makes the caller wait until *everything* is loaded. `IAsyncEnumerable<T>` lets you `yield return` each item as soon as it arrives, and the consumer processes it with `await foreach`. Memory stays flat and the first result shows up immediately, which is why it is the natural shape for paged REST APIs and **streaming LLM tokens**.

The consumer controls the pace: the producer only fetches the next page when the loop asks for the next item, and `break` stops it early. Mark the token parameter with `[EnumeratorCancellation]` so that `WithCancellation(token)` on the consumer side reaches your method.

```csharp
using System.Runtime.CompilerServices;

await foreach (var item in GetItemsAsync())
{
    Console.WriteLine($"{DateTime.Now:HH:mm:ss.fff} got {item}");   // items appear page by page, not all at the end
    if (item == "item-5") break;                                    // stops the producer: page 3 is never fetched
}

async IAsyncEnumerable<string> GetItemsAsync([EnumeratorCancellation] CancellationToken ct = default)
{
    int? page = 1;
    while (page is not null)
    {
        var result = await FetchPageAsync(page.Value, ct);          // one "HTTP call" per page
        foreach (var item in result.Items) yield return item;
        page = result.Next;
    }
}

// Stand-in for a paged REST API: 3 pages of 3 items, 300 ms per call.
// With a real API: await http.GetFromJsonAsync<Page>(url, ct)   (needs: using System.Net.Http.Json;)
async Task<Page> FetchPageAsync(int page, CancellationToken ct)
{
    await Task.Delay(300, ct);
    var items = Enumerable.Range((page - 1) * 3 + 1, 3).Select(i => $"item-{i}").ToArray();
    return new Page(items, page < 3 ? page + 1 : null);
}

record Page(string[] Items, int? Next);
```


## Throttled parallelism with Parallel.ForEachAsync
@level intermediate
@tags parallel, throttling, concurrency, semaphore

`Task.WhenAll` over 1,000 items starts 1,000 calls at once, which trips rate limits and exhausts sockets. You want concurrency with a **cap**:

- `Parallel.ForEachAsync` runs async work over a collection with a `MaxDegreeOfParallelism`. Use it when you have a list and one action.
- `SemaphoreSlim` is a counter of free slots: `WaitAsync` takes one (or waits), `Release` gives it back. Use it when the limit must be shared across different methods or callers. Always release in `finally`, or one exception leaks a slot forever.

```csharp
var ids = Enumerable.Range(1, 200);
var options = new ParallelOptions { MaxDegreeOfParallelism = 8 };

await Parallel.ForEachAsync(ids, options, async (id, ct) =>
{
    await Task.Delay(100, ct);                // simulate an API call
    Console.WriteLine($"Processed {id}");
});

// SemaphoreSlim: share a limit of 4 concurrent calls
var gate = new SemaphoreSlim(4);
async Task<T> Limited<T>(Func<Task<T>> work)
{
    await gate.WaitAsync();
    try { return await work(); } finally { gate.Release(); }
}

var sizes = await Task.WhenAll(Enumerable.Range(1, 10).Select(i =>
    Limited(async () => { await Task.Delay(200); return i * i; })));      // at most 4 run at a time
Console.WriteLine(string.Join(",", sizes));                                // => 1,4,9,16,25,36,49,64,81,100
```

## Channels: producer / consumer pipelines
@level advanced
@tags channels, producer-consumer, pipeline, backpressure

`System.Threading.Channels` is an async, thread-safe queue that decouples the code producing work from the code doing it. A **bounded** channel has a capacity, which gives you **backpressure**: when it is full, `WriteAsync` waits, so a fast producer cannot flood memory while slow consumers catch up. Great for ingestion pipelines, background workers and agent task queues.

Two details make the pattern work: the producer calls `Writer.Complete()` when it is finished, and that is what lets every consumer's `ReadAllAsync` loop end cleanly. Without it the workers wait forever.

```mermaid
flowchart LR
    P1[Producer] -->|WriteAsync| C[(Bounded Channel<br/>capacity 100)]
    P2[Producer] -->|WriteAsync| C
    C -->|ReadAllAsync| W1[Worker 1]
    C -->|ReadAllAsync| W2[Worker 2]
    C -->|ReadAllAsync| W3[Worker 3]
```

```csharp
using System.Threading.Channels;

var channel = Channel.CreateBounded<int>(new BoundedChannelOptions(100)
{
    FullMode = BoundedChannelFullMode.Wait
});

var producer = Task.Run(async () =>
{
    for (int i = 0; i < 1_000; i++) await channel.Writer.WriteAsync(i);
    channel.Writer.Complete();
});

var workers = Enumerable.Range(1, 3).Select(w => Task.Run(async () =>
{
    await foreach (var item in channel.Reader.ReadAllAsync())
        Console.WriteLine($"worker {w} handled {item}");
}));

await Task.WhenAll(workers.Append(producer));
```


# Building apps on .NET
@template csharp-webapi

## Dependency injection, configuration and options
@level intermediate
@tags di, configuration, options, ioptions, host

The **Generic Host** wires up DI, configuration (appsettings.json, environment variables, Key Vault) and logging. Register services with a lifetime:

- **Singleton**: one instance for the app (HTTP clients, caches)
- **Scoped**: one per request/scope (DbContext)
- **Transient**: new every time (lightweight, stateless)

Bind config sections to strongly typed **options** classes instead of reading strings everywhere. Configuration sources are layered and later ones win: `appsettings.json`, then `appsettings.{Environment}.json`, then user secrets (Development only), then environment variables, where `Storage__AccountName` overrides `Storage:AccountName`.

> **Lifetime trap:** a singleton that takes a scoped service in its constructor keeps that one instance forever (a "captive dependency"). A singleton `BackgroundService` that needs a `DbContext` should create a scope per unit of work with `IServiceScopeFactory`.

```json appsettings.json
{ "Storage": { "AccountName": "stsnippets", "Container": "uploads" } }
```

```csharp Program.cs
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

var builder = Host.CreateApplicationBuilder(args);
builder.Services.Configure<StorageOptions>(builder.Configuration.GetSection("Storage"));
builder.Services.AddSingleton<IBlobService, BlobService>();
builder.Services.AddHostedService<Worker>();
await builder.Build().RunAsync();

public class StorageOptions { public string AccountName { get; set; } = ""; public string Container { get; set; } = ""; }
public interface IBlobService { string Describe(); }
public class BlobService(IOptions<StorageOptions> opts) : IBlobService
{
    public string Describe() => $"{opts.Value.AccountName}/{opts.Value.Container}";
}
public class Worker(IBlobService blobs, ILogger<Worker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            log.LogInformation("Using {Target}", blobs.Describe());
            await Task.Delay(TimeSpan.FromSeconds(30), ct);
        }
    }
}
```

## Structured logging
@level intermediate
@tags logging, ilogger, observability, serilog

Log with **message templates**, not string interpolation. With a template, each `{Placeholder}` is stored as a separate, queryable field in Application Insights or any log store, and the text is only formatted if that log level is enabled.

| | Code | What the log store gets |
|---|---|---|
| Avoid | `log.LogInformation($"Order {id} total {total}")` | One opaque string; you can't filter by total |
| Prefer | `log.LogInformation("Order {OrderId} total {Total}", id, total)` | Message plus fields `OrderId` and `Total` |

Use **scopes** to attach context such as a correlation or order ID to every line written inside an operation, including lines logged by code you call. Never log secrets, tokens or personal data.

```csharp
public class OrderProcessor(ILogger<OrderProcessor> log)
{
    public void Process(string orderId, decimal total)
    {
        using (log.BeginScope(new Dictionary<string, object> { ["OrderId"] = orderId }))
        {
            log.LogInformation("Processing order with total {Total}", total);   // Total is a field
            if (total > 10_000) log.LogWarning("High value order flagged for review");
        }
    }
}

// High-performance source-generated logging
public static partial class Log
{
    [LoggerMessage(Level = LogLevel.Error, Message = "Deployment {Name} failed after {Seconds}s")]
    public static partial void DeploymentFailed(ILogger logger, string name, double seconds);
}
```

## Minimal APIs
@level intermediate
@tags aspnet, minimal-api, rest, web

ASP.NET Core **Minimal APIs** map an HTTP route straight to a lambda. The framework fills the lambda's parameters for you: route values (`{id}`), the JSON body (a complex type such as `Todo`) and services from DI (`TodoStore`). Return `TypedResults.Ok(...)`, `NotFound()` and friends so the status code is explicit and shows up in the generated OpenAPI document. Route **groups** share a prefix (and later auth or filters) across related endpoints.

That is enough for a small, fast service such as an AI tool endpoint or a microservice. Move to controllers only when you need their extra structure.

```csharp Program.cs
using Microsoft.AspNetCore.Http.HttpResults;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<TodoStore>();
builder.Services.AddOpenApi();                      // package: Microsoft.AspNetCore.OpenApi
var app = builder.Build();
app.MapOpenApi();                                   // serves /openapi/v1.json

var todos = app.MapGroup("/todos");
todos.MapGet("/", (TodoStore s) => s.All());
todos.MapGet("/{id:int}", Results<Ok<Todo>, NotFound> (int id, TodoStore s) =>
    s.Find(id) is { } t ? TypedResults.Ok(t) : TypedResults.NotFound());
todos.MapPost("/", (Todo t, TodoStore s) => { s.Add(t); return TypedResults.Created($"/todos/{t.Id}", t); });
app.MapGet("/healthz", () => TypedResults.Ok("healthy"));
app.Run();

public record Todo(int Id, string Title, bool Done);
public class TodoStore
{
    private readonly List<Todo> _items = [];
    public IEnumerable<Todo> All() => _items;
    public Todo? Find(int id) => _items.FirstOrDefault(t => t.Id == id);
    public void Add(Todo t) => _items.Add(t);
}
```

```bash Try it
# dotnet run prints the address it listens on; use that port below
curl -X POST http://localhost:5000/todos -H "Content-Type: application/json" \
     -d '{"id": 1, "title": "Write docs", "done": false}'      # 201 Created
curl http://localhost:5000/todos/1                              # {"id":1,"title":"Write docs","done":false}
curl -i http://localhost:5000/todos/99                          # HTTP/1.1 404 Not Found
```


## Resilient HTTP calls with retries
@level intermediate
@tags httpclient, polly, resilience, retry, circuit-breaker

Cloud calls fail transiently (429, 503, timeouts). Use `IHttpClientFactory` (avoids socket exhaustion) plus the **standard resilience handler** from `Microsoft.Extensions.Http.Resilience` (built on Polly), which adds retry with exponential backoff and jitter, a circuit breaker and timeouts.

```mermaid
flowchart LR
    A[Request] --> T[Total timeout]
    T --> R{Retry<br/>exp. backoff + jitter}
    R --> CB{Circuit breaker}
    CB -->|closed| AT[Attempt timeout] --> S[(Service)]
    CB -->|open| F[Fail fast]
```

```csharp
// dotnet add package Microsoft.Extensions.Http.Resilience
builder.Services.AddHttpClient<GitHubClient>(c =>
{
    c.BaseAddress = new Uri("https://api.github.com/");
    c.DefaultRequestHeaders.UserAgent.ParseAdd("snippetlib");
})
.AddStandardResilienceHandler(o =>
{
    o.Retry.MaxRetryAttempts = 4;
    o.Retry.UseJitter = true;
    o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(10);
});

public class GitHubClient(HttpClient http)
{
    public Task<string> ZenAsync() => http.GetStringAsync("zen");
}
```

## Calling Azure with Azure.Identity
@level intermediate
@tags azure, identity, managed-identity, keyvault, blob

`DefaultAzureCredential` tries, in order: environment variables, workload/managed identity, Visual Studio, Azure CLI and more. The same code runs on your laptop (`az login`) and in Azure (managed identity) with **no secrets in code**.

Authentication is only half of it: the identity also needs an **RBAC role on the data plane**, for example *Key Vault Secrets User* to read secrets and *Storage Blob Data Contributor* to write blobs. Being Owner of the subscription does not grant these. A `403` after a successful sign-in almost always means a missing role assignment. Create one credential and reuse it; it caches tokens.

```csharp
// dotnet add package Azure.Identity Azure.Security.KeyVault.Secrets Azure.Storage.Blobs
using Azure.Identity;
using Azure.Security.KeyVault.Secrets;
using Azure.Storage.Blobs;

var credential = new DefaultAzureCredential();

// Replace the two URLs with your own vault and storage account
var secrets = new SecretClient(new Uri("https://kv-snippets.vault.azure.net/"), credential);
KeyVaultSecret dbPassword = await secrets.GetSecretAsync("db-password");

var blobs = new BlobServiceClient(new Uri("https://stsnippets.blob.core.windows.net"), credential);
var container = blobs.GetBlobContainerClient("reports");
await container.CreateIfNotExistsAsync();
await container.UploadBlobAsync($"run-{DateTime.UtcNow:yyyyMMddHHmm}.txt", BinaryData.FromString("ok"));
```


# Testing
@template csharp-xunit

## Unit testing with xUnit and mocks
@level intermediate
@tags testing, xunit, nsubstitute, mocking

A unit test follows **Arrange, Act, Assert**: set up the inputs, call one behaviour, check the outcome. Two tools cover most needs:

- `[Fact]` is a single test case. `[Theory]` with `[InlineData]` runs the same test over many inputs, so each edge case is one line instead of one more method.
- A **mock** (here `Substitute.For<INotifier>()` from NSubstitute) stands in for a dependency. It lets you run the code without sending real emails, and afterwards assert *how* the dependency was used (`Received(1)`). This only works because `AlertService` depends on the `INotifier` interface, not on a concrete class.

Name tests after the behaviour (`Alert_sends_to_all_notifiers`), keep one behaviour per test, and avoid testing private details that change with every refactor.

```csharp CodeUnderTest.cs
public interface INotifier { Task SendAsync(string message); }

public class AlertService(IEnumerable<INotifier> notifiers)
{
    public Task AlertAsync(string msg) => Task.WhenAll(notifiers.Select(n => n.SendAsync(msg)));
}

public static class PortParser
{
    public static bool TryParse(string input, out int port) =>
        int.TryParse(input, out port) && port is > 0 and < 65536;
}
```

```csharp Tests.cs
// dotnet add package xunit NSubstitute
using NSubstitute;
using Xunit;

public class AlertServiceTests
{
    [Fact]
    public async Task Alert_sends_to_all_notifiers()
    {
        // Arrange
        var n1 = Substitute.For<INotifier>();
        var n2 = Substitute.For<INotifier>();
        var sut = new AlertService([n1, n2]);          // sut = system under test

        // Act
        await sut.AlertAsync("disk full");

        // Assert: each notifier got exactly one call with this message
        await n1.Received(1).SendAsync("disk full");
        await n2.Received(1).SendAsync("disk full");
    }
}

public class PortParserTests
{
    [Theory]
    [InlineData("80", true)]
    [InlineData("65535", true)]
    [InlineData("0", false)]          // boundary: ports start at 1
    [InlineData("65536", false)]      // boundary: one past the maximum
    [InlineData("abc", false)]
    public void TryParse_validates(string input, bool expected) =>
        Assert.Equal(expected, PortParser.TryParse(input, out _));
}
```

```bash Run
dotnet test                                         # Passed!  - Failed: 0, ...
dotnet test --filter "FullyQualifiedName~PortParser"   # only the tests whose name contains PortParser
```



# Advanced: performance and metaprogramming

## Span, Memory and allocation-free code
@level advanced
@tags span, memory, performance, allocations

`Span<T>` is a view (a pointer plus a length) over contiguous memory: an array, part of a string, or a stack buffer. Slicing a span **does not allocate**, whereas `Substring` and `Split` create a new string for every piece. That difference matters in hot paths like parsers and log processing, where allocations become garbage-collector pauses.

Because a span may point at stack memory, it is a `ref struct`: it cannot be a field of a class, be captured by a lambda, or live across an `await`. Use `Memory<T>` when you need to store it or use it in async code. Measure before optimizing: for code that runs a few times per request, plain strings are fine.

```csharp
static int SumCsv(ReadOnlySpan<char> line)
{
    int total = 0;
    while (!line.IsEmpty)
    {
        int comma = line.IndexOf(',');
        var part = comma < 0 ? line : line[..comma];
        total += int.Parse(part);
        line = comma < 0 ? ReadOnlySpan<char>.Empty : line[(comma + 1)..];
    }
    return total;
}
Console.WriteLine(SumCsv("10,20,30"));     // 60, zero substring allocations

Span<byte> buffer = stackalloc byte[256];  // stack memory, no GC
```

## Reflection, attributes and source generators
@level advanced
@tags reflection, attributes, source-generators, metadata

**Attributes** attach metadata to code. **Reflection** reads that metadata, and can discover and call members, at runtime. It is flexible but slow, and it breaks under trimming and Native AOT because the compiler cannot see which members are used. **Source generators** do the same discovery at compile time and emit ordinary C# code, giving the flexibility at zero runtime cost. `System.Text.Json`, `[LoggerMessage]` and `[GeneratedRegex]` all work this way.

The example builds a tiny tool registry the way agent frameworks do: mark methods with an attribute, then find them by reflection.

```csharp
using System.Reflection;
using System.Text.Json.Serialization;

[AttributeUsage(AttributeTargets.Method)]
public class ToolAttribute(string description) : Attribute { public string Description { get; } = description; }

public class Tools
{
    [Tool("Get the weather for a city")] public string Weather(string city) => $"Sunny in {city}";
}

// Discover tools at runtime (like an agent tool registry)
foreach (var m in typeof(Tools).GetMethods())
    if (m.GetCustomAttribute<ToolAttribute>() is { } t) Console.WriteLine($"{m.Name}: {t.Description}");

// Compile-time JSON serialization (AOT friendly)
[JsonSerializable(typeof(Tools))]
public partial class AppJsonContext : JsonSerializerContext { }
```
