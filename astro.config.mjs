import { readFile } from 'node:fs/promises';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { codeBlock } from './src/lib/code-block';

// Adds the date of the last change to posts. Runs after the pages are written, so it reads the date from the page.
async function addLastmod(item) {
  const path = new URL(item.url).pathname.replace(/\/$/, '');
  const html = await readFile(new URL(`./dist${path}/index.html`, import.meta.url), 'utf8');
  const date = (name) => html.match(new RegExp(`<meta property="article:${name}_time" content="([^"]+)"`))?.[1];
  const lastmod = date('modified') ?? date('published');
  return lastmod ? { ...item, lastmod } : item;
}

export default defineConfig({
  site: 'https://thorstensauter.dev',
  trailingSlash: 'never',
  integrations: [mdx(), sitemap({ filter: (page) => !/\/(impressum|privacy|search)$/.test(page), serialize: addLastmod })],
  markdown: {
    // The plain github-light and github-dark themes have colours with too little contrast.
    shikiConfig: { themes: { light: 'github-light-default', dark: 'github-dark-default' }, transformers: [codeBlock] },
  },
  vite: { plugins: [tailwindcss()] },
});
