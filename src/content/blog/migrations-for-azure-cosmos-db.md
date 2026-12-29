---
title: Why a schemaless database still needs migrations
searchTitle: Azure Cosmos DB migrations in .NET
description: Azure Cosmos DB accepts documents of any shape, but my queries didn't. How a small migration runner became an open source library that works like dotnet ef.
published: 2026-12-29
tags: [dotnet, azure, cosmos-db, open-source, weltladen]
---

[Azure Cosmos DB](https://learn.microsoft.com/azure/cosmos-db/) is a NoSQL document database: it stores your data as JSON documents instead of rows in tables, and it doesn't care what those documents look like. You add a property to a C# class, deploy, and new documents simply have it. There is no `ALTER TABLE` and no migration needed.

That works well until you write a query.

## Missing is not the same as null

I ran across this issue while using Cosmos DB for the software I build for the [Eine-Welt-Laden](https://eineweltladen-villingen.de), a fair trade shop in Villingen. At some point I introduced soft deletes by adding a new property called `DeletedAt`, so that e.g. a cancelled order is hidden instead of deleted. The query for active orders looks harmless:

```sql
SELECT * FROM c WHERE c.DeletedAt = null
```

It returns every order created after that change, and none of the older ones. They don't have the property at all, and Cosmos DB treats a missing property as undefined, which is not equal to `null`.

You can handle this in every query with `NOT IS_DEFINED(c.DeletedAt)`. But then each query has to know the history of your data, and sooner or later one of them won't. It would be simpler to adjust all documents to match the current C# classes instead.

In a relational database, I'd typically reach for Entity Framework Core migrations, but they don't support Cosmos DB.

## From a small runner to a library

In March 2026, I added a small console application to the project. It ran numbered classes in order and wrote down which ones had been applied. The first release came with seven migrations, all of them filling in properties that older documents didn't have.

By October, there were 18, and the runner itself was not specific to the shop, so I moved it into its own repository and published it as [Azure.Cosmos.Migrations](https://github.com/ThorstenSauter/Azure.Cosmos.Migrations). It contains a library and a command-line tool that feels like the familiar `dotnet ef` tooling.

## How to use it

### Installing it

There are two NuGet packages. The library goes into the project that holds your migrations, which can be a plain class library:

```bash
dotnet add src/MyApp.Migrations package ThorstenSauter.Azure.Cosmos.Migrations
```

The command-line tool is a [.NET tool](https://learn.microsoft.com/dotnet/core/tools/global-tools). I install it locally, so its version is pinned in the repository:

```bash
dotnet new tool-manifest   # once per repository
dotnet tool install ThorstenSauter.Azure.Cosmos.Migrations.Tool
```

After that, `dotnet tool restore` gives everyone on the team, and the CI pipeline, the same version. Keep the tool and the library on the same version.

### Writing and running a migration

You create a bare migration with one command:

```bash
dotnet cosmos-migrations add OrdersAddDeletedAt --project src/MyApp.Migrations
```

Then you fill in what should happen:

```csharp
internal sealed class OrdersAddDeletedAt : CosmosMigration
{
    public override string Id => "20261016213045_OrdersAddDeletedAt";

    public override string Description => "Orders: add DeletedAt";

    public override async Task UpAsync(CancellationToken cancellationToken)
    {
        var orders = Database.GetContainer("orders");
        var query = new QueryDefinition(
            "SELECT c.id, c.CustomerId FROM c WHERE NOT IS_DEFINED(c.DeletedAt)");

        await foreach (var order in QueryAllAsync<OrderKey>(orders, query, cancellationToken))
        {
            await orders.PatchItemAsync<object>(
                order.Id,
                new PartitionKey(order.CustomerId),
                [PatchOperation.Add<object?>("/DeletedAt", null)],
                cancellationToken: cancellationToken);
        }
    }

    public override Task DownAsync(CancellationToken cancellationToken)
    {
        // Undo only what UpAsync did.
        return Task.CompletedTask;
    }

    private sealed record OrderKey([property: JsonProperty("id")] string Id, string CustomerId);
}
```

And run it:

```bash
dotnet cosmos-migrations migrate --project src/MyApp.Migrations --connection-string "<...>" --database mydb
```

Applied migrations are recorded in a container in the same database. The tool also has `rollback`, `status` and `list`.

### Running it from Aspire

For local development, I don't want to type connection strings. I start the shop's services and the database emulator with [Aspire](https://aspire.dev), which can also start a .NET tool as [part of the application](https://aspire.dev/integrations/dotnet/dotnet-tool-resources/):

```csharp
#pragma warning disable ASPIREDOTNETTOOL // still experimental in Aspire
var cosmos = builder.AddAzureCosmosDB("cosmos-db").RunAsEmulator();
var migrations = Path.GetFullPath(
    Path.Combine(builder.AppHostDirectory, "../MyApp.Migrations"));

builder.AddDotnetTool("db-migrator", "ThorstenSauter.Azure.Cosmos.Migrations.Tool")
    .WithToolVersion("0.1.3")
    .WithArgs(
        "migrate",
        "--project", migrations,
        "--connection-name", "cosmos-db",
        "--database", "mydb")
    .WithReference(cosmos)
    .WaitFor(cosmos)
    .WithExplicitStart();
```

`WithReference` hands the connection string to the tool, and `--connection-name` tells it which one to use. Aspire downloads the tool from NuGet by itself. With `WithExplicitStart`, the migrations run when I start them from the Aspire dashboard. Leave it out to run them every time the application starts.

### Details that matter

Three details were important to me:

- **IDs are timestamps.** Two branches can each add a migration without both claiming number 19.
- **Only one runner at a time.** The runner holds a lease in the database, so two deployments can't run migrations at the same time.
- **A single file for production.** `bundle` packs the migrations of a release into one executable. The machine that deploys needs neither the .NET SDK nor my tool, and it applies exactly what was built and tested.

## What I learned from running it

### Expect to fail halfway

Cosmos DB has no transaction across a whole container. If a migration stops in the middle, some documents are changed and others aren't.

So a migration has to be safe to run again. Usually, one condition is enough: only select the documents that still need the change. In the example above, that's `NOT IS_DEFINED(c.DeletedAt)`. A failed migration isn't recorded, so the next run starts it again and skips what is already done.

I needed this sooner than I'd have liked. One migration failed on staging because of a mistake in how I read the document's ID. After the fix, I only had to run it again.

### Patching a document restarts its expiry

Cosmos DB can delete documents automatically after a certain time. That time is counted from the last change, and a migration is a change.

I noticed this while preparing a cleanup of a leftover property in every container. Some of those documents have an expiry date for privacy reasons, such as unsubscribed newsletter addresses. Patching them would have kept personal data for years longer than intended, just to remove a property that nothing reads.

The migration now skips every document that expires:

```sql
WHERE IS_DEFINED(c["$type"]) AND (NOT IS_DEFINED(c.ttl) OR c.ttl = -1)
```

## Do you need this?

Not necessarily. If only your application reads the data, a default value in the C# class may be all you need. If documents expire after a few days, you can wait until the old ones are gone.

Migrations pay off when you filter or sort by new properties, or when you want to rename or restructure something without keeping the old format in your code forever. They can be more complicated than adding a new property, e.g. moving documents to a new container.

The library is still at version 0.1, but every deployment of the shop runs it. It's [on GitHub](https://github.com/ThorstenSauter/Azure.Cosmos.Migrations) and freely available under MIT licence. If you try it and feel like something is missing, please open an issue.
