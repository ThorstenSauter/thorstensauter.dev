---
title: From a redirect to a full website
description: For almost three years, my domain only sent visitors to my GitHub. Here is how it became a real website, what it runs on, and what AI agents enabled.
published: 2026-12-29
tags: [astro, azure, terraform, claude-code]
---

Until recently, this website was essentially just nine lines of JSON:

```json
{
  "routes": [
    {
      "route": "/*",
      "redirect": "https://github.com/ThorstenSauter",
      "statusCode": 301
    }
  ]
}
```

Whatever you opened on `thorstensauter.dev`, you ended up on my GitHub profile. The `README` has promised a "full personal website" since February 2024.

## A lot of infrastructure for one redirect

The redirect was better equipped than it needed to be. Terraform managed the Azure Static Web App and the DNS records in Cloudflare. Every pull request got its own preview environment and Terraform plan preview. Renovate kept the limited number of dependencies up to date, which is why almost every commit in the repository was a dependency update.

Luckily I didn't build all of that for a redirect. I already had a template that followed the practices I use elsewhere, so applying it here was far less work than doing it by hand. It also meant that hosting, domains and deployments were already solved when I finally switched to a proper website. Only that piece of the puzzle was still missing.

## Why now

I always knew roughly what I wanted: a typical developer's page with some information about myself, my projects and a place to write about some of the after-hours work. What I didn't have was a realistic amount of time to spend on it.

As it has for a lot of other things, the ability to use AI changed that. I built this site with the help of [Claude Code](https://claude.com/product/claude-code), and the first version was ready within a day. I decided what the site should contain and what it should look like, and simply corrected what was wrong. Claude wrote most of the code, tested it in a browser and suggested options where I had no strong opinion.

## Static, because nothing here needs a server

I'm the only author, and the content changes a few times a month at most. A database would add costs, updates and backups without giving readers anything. So the site is built once per change and served as plain files:

- **[Astro](https://astro.build)** turns Markdown files into pages and sends almost no JavaScript to the browser.
- **[Tailwind CSS](https://tailwindcss.com)** handles the styling.
- **[Pagefind](https://pagefind.app)** creates the search index during the build, so search runs entirely in your browser.
- **[giscus](https://giscus.app)** stores comments in GitHub Discussions.

Posts live in the same repository as the code. A new article is a pull request, with a preview I can check before publishing.

## Details that mattered

### Comments only when you ask for them

Embedding comments usually means that every reader's browser contacts a third party, whether they want to comment or not. Here, nothing is requested from giscus or GitHub until you select "Load comments". That's better for your privacy, and it keeps the page fast.

### A build that refuses to publish without an Impressum

Websites like this one need an Impressum in Germany, a legal notice with a name and address. To make sure I couldn't forget it, the build checks for it:

```ts
const missing = Object.entries(legal).filter(([, value]) => !value).map(([key]) => key);
if (missing.length > 0 && !showDrafts) {
  throw new Error(`The Impressum is incomplete. Set these values in src/lib/site.ts: ${missing.join(', ')}`);
}
```

Previews still work without the details, but production doesn't. I like checks like this one: a rule in the build is more reliable than a note on a to-do list.

### Publishing a post shouldn't touch the infrastructure

The redirect was deployed together with its infrastructure: publishing a release ran `terraform apply` and then uploaded the files. That was fine for something that never changed, but it's too much for fixing a typo.

Now there are two workflows. Merging a change to the site builds and uploads it, while Terraform only runs when I publish a release. The build itself has no access to Azure credentials. It hands the finished files to a second job, which does the upload. If one of the many npm packages turns out to be malicious, it won't find any cloud credentials there.

## The code

The code for this site is [on GitHub](https://github.com/ThorstenSauter/thorstensauter.dev). If you'd like to follow along, there is an [RSS feed](/rss.xml).
