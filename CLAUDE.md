# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Personal website for thorstensauter.dev: a static Astro site (TypeScript, Tailwind CSS, Markdown content, Pagefind search) in English, deployed to Azure Static Web Apps. There is no server code or database. `pnpm build` writes the site to `dist/`, which the Static Web Apps CLI pinned in `tools/swa-cli` uploads.

## Layout

- `src/content/`: blog posts and projects as Markdown/MDX, with schemas in `src/content.config.ts`.
- `src/pages/`, `src/layouts/`, `src/components/`: the site's pages and templates.
- `src/lib/site.ts`: profile links, Impressum details and giscus settings.
- `public/`: files copied to `dist/` unchanged, including `staticwebapp.config.json` (routing, 404 page, headers).
- `redirect/`: content of the second Static Web App, which redirects thorstensauter.com to thorstensauter.dev.
- `infra/production/`: Terraform root module for the single (production) environment.
- `infra/production/.tflint.hcl`: TFLint config with the azurerm ruleset. It has to be in the directory that the `INFRA_DIRECTORY` repository variable points to (`./infra/production`), because TFLint doesn't look in parent directories.
- `pnpm-workspace.yaml`: pnpm overrides that force patched versions of transitive dependencies. Remove an entry once its parent package allows the patched version.
- `tools/swa-cli/`: the pinned Static Web Apps CLI (with its `package-lock.json`) that the workflows deploy with.
- `.github/workflows/`: CI/CD. Renovate (`.github/renovate.json`, which extends `ThorstenSauter/renovate-config`) opens most commits as dependency bumps for Terraform providers, TFLint plugins, the Static Web Apps CLI and action tags.

## Site behaviour

- Posts with `draft: true` show up in `pnpm dev` and in PR previews (`PUBLIC_SHOW_DRAFTS=true`), never in production.
- A post's optional `searchTitle` replaces its `title` in the `<title>` element only, for titles that lack the terms people search for.
- A production build fails while `legal` in `src/lib/site.ts` is incomplete, because the site needs a German Impressum. Don't remove that check.
- Comments (giscus, stored in the "Blog comments" discussion category) load only when the reader asks, which the privacy page relies on. Update `src/pages/privacy.astro` when adding anything that contacts a third party or stores data.
- Link preview images are drawn at build time by `src/lib/og.ts` (Satori and Sharp). Every post gets one; a new page needs an entry in `src/pages/og/[...path].png.ts` and `ogImage` on `Base`, or it uses the homepage image.
- `src/middleware.ts` makes every link to another site open in a new tab, with a hint for screen readers. Write such links as normal links.
- `tools/write-csp.mjs` adds the Content Security Policy to `dist/staticwebapp.config.json` at the end of the build, with hashes of the inline scripts. Allow new third parties there. `pnpm dev` and `pnpm preview` don't send it; `pnpm test:a11y` does and reports what it blocks.
- `src/lib/code-block.ts` adds the language and a copy button to code samples in Markdown. Add a label there when using a new language. Astro caches rendered posts, so restart the dev server with `pnpm dev --force` after changing it (`pnpm build` always ignores the cache).
- The code is MIT licensed; the texts and the photo are not (see `README.md`).
- `/.well-known/security.txt` points to GitHub's private vulnerability reporting. Each build sets its expiry date about a year ahead.
- The RSS feed contains the full posts. `src/pages/rss.xml.ts` renders them and removes what only works on the site, such as the copy buttons.
- The sitemap's `lastmod` comes from the `article:` dates in the built pages (`astro.config.mjs`), so only posts have one.
- Search uses an index Pagefind writes after `astro build`, so it works in `pnpm preview` but not in `pnpm dev`. Only elements with `data-pagefind-body` are indexed.

## Infrastructure architecture

`infra/production/main.tf` creates the resource group and calls the shared module [`ThorstenSauter/cloudflare-azure-static-web-app`](https://github.com/ThorstenSauter/cloudflare-azure-static-web-app) (pinned with `?ref=X.Y.Z`, bumped by Renovate). The module owns the Azure Static Web App (Free SKU by default, `repository_*` ignored because CI deploys the content), the Cloudflare DNS records (DNS-only, zone looked up by `cloudflare_zone_name`) and both custom domains: the apex with `dns-txt-token` validation and a CNAME Cloudflare flattens, and `www` with `cname-delegation` after a 120s propagation wait. Change domain or DNS behaviour in the module, not here. Resource names follow `<type>-${app_name}-${env}-${resource_id}`.

`infra/production/redirect.tf` calls the same module for thorstensauter.com and `www`, which redirect every path to the thorstensauter.dev homepage with a 301. That zone also holds mail records (MX, SPF, MTA-STS) that this repository doesn't manage. The Cloudflare tokens of both environments need access to both zones.

Don't rename the module calls (`module.static_web_app`, `module.redirect_static_web_app`): Terraform would recreate the Static Web App and its custom domains. A rename needs a `moved` block.

The `deployment_token` output is the Static Web App's API key. `deploy-site.yml` reads it with `terraform output -raw deployment_token` to deploy the site, so don't remove or rename it. `redirect_deployment_token` is the same for the redirect, read by `deploy-production.yml`.

Provider versions (`azurerm`, `cloudflare`, `time`) are pinned in `terraform.tf` and bumped by Renovate; the module only sets lower bounds.

## CI/CD flow

- **PR to main** runs two workflows:
  - `terraform-plan.yml`: validate plus a production plan, run in the `plan-production` environment with read-only credentials (a Reader managed identity and a Zone:Read/DNS:Read Cloudflare token). `production`, with write access, is restricted to `main` and release tags and used only by the deploy.
  - `build.yml`: builds the site with drafts and uploads `dist/` to a Static Web Apps preview environment named after the PR number (`swa deploy dist --env <number>`) and comments its URL on the PR. The build and the accessibility check run in a job without credentials; the deploy job never installs the site's dependencies, because the deployment token also works for production. The deploy job has the check name that the ruleset for `main` requires and always runs, because GitHub counts a skipped check as passed. It fails when the build job does. It uses the deployment token stored as `AZURE_STATIC_WEB_APPS_API_TOKEN` in the `preview` GitHub environment (no Azure or Cloudflare credentials). When the PR closes, it tears down the preview environment. The CLI can't do that, so the job runs the CLI's `StaticSitesClient` binary itself the way the old `Azure/static-web-apps-deploy` action did (`StaticSitesClient close` with `INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN`), so it reads the PR number from the GitHub event. In the CLI's own mode (`DEPLOYMENT_PROVIDER=SwaCli`) Azure rejects a close for missing the pull request ID. It gets the binary through the CLI's internal `getDeployClientPath()`, so check that step after a CLI major update. If the deployment token is rotated, update that secret.
- **Push to main** that changes the site (or manual dispatch) runs `deploy-site.yml`: builds the site in a job without credentials, then uploads `dist/` to production. It only reads the Terraform state, so it stays out of the `terraform-state-production` group.
- **Release published** (or manual dispatch) runs `deploy-production.yml`: a full `terraform apply`, then an upload of `redirect/`. It doesn't deploy the site.
- Every `swa deploy` needs `--swa-config-location`: without it, the CLI searches the whole repository and may upload the other site's `staticwebapp.config.json`.
- `deploy-production.yml` runs in the `terraform-state-production` concurrency group (workflow level, `cancel-in-progress: false`), so deploys run one at a time and are never cancelled. PR jobs (`terraform-plan.yml`) stay out of that group on purpose: a third queued job in a group cancels the pending one, which could drop a deployment. They wait on the state lock instead (`lock-timeout`, 10m in the `terraform-actions` steps), so pass `-lock-timeout` to any new raw Terraform command.
- Terraform steps use the composite actions from `ThorstenSauter/terraform-actions` (init, validate, plan, apply). Actions are referenced by full version tag and `.github/workflows/actions.lock` locks the commits; after changing a `uses:` line by hand, run `gh actions-lock` and commit the lockfile.

## Commands

Site, from the repository root (Node.js 22.23.4 or later, pnpm):

```sh
pnpm install
pnpm dev       # http://localhost:4321
pnpm build     # type check, build, search index, CSP and internal link check; set PUBLIC_SHOW_DRAFTS=true to include drafts
pnpm preview   # serves dist/
pnpm test:a11y # accessibility check of dist/ in Microsoft Edge
```

Infrastructure, from `infra/production`:

```sh
terraform fmt -recursive
terraform init -backend-config=<local>.conf   # or: terraform init -backend=false  (for validate only)
terraform validate
tflint --init && tflint
terraform plan
```

The site has no unit tests. `pnpm build` checks types and internal links (`tools/check-links.mjs`, which also catches a published post linking to a draft), and `pnpm test:a11y` (`tools/check-a11y.mjs`) runs axe-core on every built page in both themes and two widths. Build with `PUBLIC_SHOW_DRAFTS=true` first to include drafts.

## Conventions

- Files are UTF-8 without a BOM, with LF line endings, and end with a newline. Indent with 2 spaces, except HTML, which uses 4 (`.editorconfig`).
- Resource names follow `<type-abbrev>-${app_name}-${env}-${resource_id}` (for example `stapp-thorstensauter-website-prod-001`).
