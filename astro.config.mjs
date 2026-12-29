import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { codeBlock } from './src/lib/code-block';

export default defineConfig({
  site: 'https://thorstensauter.dev',
  trailingSlash: 'never',
  integrations: [mdx(), sitemap({ filter: (page) => !/\/(impressum|privacy|search)$/.test(page) })],
  markdown: {
    // The plain github-light and github-dark themes have colours with too little contrast.
    shikiConfig: { themes: { light: 'github-light-default', dark: 'github-dark-default' }, transformers: [codeBlock] },
  },
  vite: { plugins: [tailwindcss()] },
});
