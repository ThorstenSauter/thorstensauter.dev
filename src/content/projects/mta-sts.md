---
title: MTA-STS tooling
summary: A Terraform module that publishes MTA-STS policies and a GitHub Action that checks them.
order: 4
stack: [Terraform, Azure, Cloudflare, Shell]
links:
  - label: Terraform module
    url: https://github.com/ThorstenSauter/mta-sts-cloudflare-azure-static-web-app
  - label: Check action
    url: https://github.com/ThorstenSauter/mta-sts-check-action
---

MTA-STS lets a domain tell other mail servers to deliver its email only over verified TLS connections. The Terraform module hosts the policy on Azure Static Web Apps for domains managed in Cloudflare. The GitHub Action validates a domain's MTA-STS and TLS-RPT configuration.
