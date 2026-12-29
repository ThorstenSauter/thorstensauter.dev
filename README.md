# thorstensauter.dev

My personal website, built with [Astro](https://astro.build) and Tailwind CSS and hosted on Azure Static Web Apps.

## Development

Requires Node.js and pnpm.

```sh
pnpm install
pnpm dev
```

The site then runs at <http://localhost:4321>. Search needs a build: run `pnpm build`, then `pnpm preview`.

Blog posts are Markdown files in `src/content/blog/`. A post with `draft: true` is visible locally and in pull request previews, but not in production.

## Deployment

Pushing site changes to `main` deploys them. Publishing a release applies the Terraform configuration in `infra/production` and deploys the redirect from thorstensauter.com in `redirect/`.

## Licence

The code is available under the [MIT licence](LICENSE). That includes the code samples in the blog posts.

The licence doesn't cover the texts of the site (blog posts, project descriptions and page texts) or the photo of me. For those, all rights are reserved.
