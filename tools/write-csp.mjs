// Adds the Content Security Policy to dist/staticwebapp.config.json, so Azure sends it as a header with every page.
// Runs in `pnpm build`, because inline scripts are allowed by hash and the hashes depend on the build. Astro's own
// CSP support doesn't work with Shiki, whose colours are inline styles.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const config = 'dist/staticwebapp.config.json';
const hashes = new Set();
for (const file of readdirSync('dist', { recursive: true })) {
  if (!file.endsWith('.html')) continue;
  const html = readFileSync(`dist/${file}`, 'utf8').replaceAll('\r\n', '\n');
  for (const [, attributes, code] of html.matchAll(/<script\b([^>]*)>(.*?)<\/script\b[^>]*>/gis)) {
    if (/\ssrc=|application\/ld\+json/i.test(attributes)) continue;
    hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  }
}

const giscus = 'https://giscus.app';
const policy = {
  'default-src': ["'none'"],
  // Pagefind's search is WebAssembly.
  'script-src': ["'self'", "'wasm-unsafe-eval'", giscus, ...[...hashes].sort()],
  'style-src': ["'self'", giscus],
  // Shiki colours code samples with style attributes.
  'style-src-attr': ["'unsafe-inline'"],
  'img-src': ["'self'"],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'worker-src': ["'self'"],
  'frame-src': [giscus],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'frame-ancestors': ["'none'"],
};

const settings = JSON.parse(readFileSync(config, 'utf8'));
settings.globalHeaders['Content-Security-Policy'] = Object.entries(policy)
  .map(([directive, sources]) => [directive, ...sources].join(' '))
  .join('; ');
writeFileSync(config, `${JSON.stringify(settings, null, 2)}\n`);
console.log(`Content Security Policy written with ${hashes.size} inline script hashes.`);
