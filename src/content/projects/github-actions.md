---
title: Reusable GitHub Actions
summary: Shared actions that build, test and publish .NET code and run Terraform deployments across my repositories.
order: 3
stack: [GitHub Actions, PowerShell, Terraform]
links:
  - label: dotnet-actions
    url: https://github.com/ThorstenSauter/dotnet-actions
  - label: terraform-actions
    url: https://github.com/ThorstenSauter/terraform-actions
---

I keep my build and deployment steps in two shared repositories instead of copying them between projects. `dotnet-actions` builds, tests, packs and publishes .NET solutions. `terraform-actions` covers init, validate, plan and apply with state in Azure Storage, signing in to Azure through OIDC.

This website is deployed with `terraform-actions`.
