---
title: Eine-Welt-Laden Villingen
summary: Public website and member area for a fair trade shop, from shift planning to mango preorders.
order: 2
stack: [.NET, ASP.NET Core, Next.js, Azure, Cosmos DB, Terraform]
links:
  - label: Visit the website
    url: https://eineweltladen-villingen.de
  - label: AspNetCore.DeviceBoundSessions
    url: https://github.com/ThorstenSauter/AspNetCore.DeviceBoundSessions
  - label: Azure.Cosmos.Migrations
    url: https://github.com/ThorstenSauter/Azure.Cosmos.Migrations
---

The Eine-Welt-Laden is a fair trade shop in Villingen-Schwenningen, run by a non-profit association. I build and look after its website and the software its members use to organise the shop.

- **For customers:** news, a product catalogue, a newsletter and an online preorder form for mangos.
- **For members:** a protected area for planning shifts, organising internal events and keeping the website's content up to date.

The frontend is a static Next.js site. Behind it are an ASP.NET Core API and background workers on Azure Container Apps, with Cosmos DB as the database and Terraform for the infrastructure. Two of my open source projects are part of it: `AspNetCore.DeviceBoundSessions` protects member sessions, and `Azure.Cosmos.Migrations` handles changes to stored data.
