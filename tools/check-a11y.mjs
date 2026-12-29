// Checks the built site in dist/ for accessibility problems: axe-core on every page, in both themes and at
// phone and desktop width, plus a few things axe can't see. Sends the same headers as Azure and reports what the
// Content Security Policy blocks. Run `pnpm build` first.
// Uses the installed Microsoft Edge, which GitHub's Ubuntu runners include. Set BROWSER_CHANNEL=chrome to use Chrome.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright-core';

const dist = resolve('dist');
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const contentTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};

if (!existsSync(join(dist, 'pagefind'))) {
  console.error('No built site in dist/. Run "pnpm build" first.');
  process.exit(1);
}

const { globalHeaders } = JSON.parse(readFileSync(join(dist, 'staticwebapp.config.json'), 'utf8'));
if (!globalHeaders['Content-Security-Policy']) {
  console.error('dist/staticwebapp.config.json has no Content Security Policy. Run "pnpm build" again.');
  process.exit(1);
}

const server = createServer((request, response) => {
  for (const [name, value] of Object.entries(globalHeaders)) response.setHeader(name, value);
  let file = join(dist, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(dist) || !existsSync(file)) {
    response.statusCode = 404;
    file = join(dist, '404.html');
  }
  response.setHeader('content-type', contentTypes[extname(file)] ?? 'application/octet-stream');
  response.end(readFileSync(file));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

const pages = readdirSync(dist, { recursive: true })
  .filter((file) => file.endsWith('.html'))
  .map((file) => `/${file.split(sep).join('/').replace(/\/?index\.html$/, '')}`);
const search = '/search?q=software';
const runs = [...pages, search].flatMap((path) =>
  ['light', 'dark'].flatMap((colorScheme) => [360, 1280].map((width) => ({ path, colorScheme, width }))),
);
const total = runs.length;

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge' });
const problems = new Map();
const report = (problem, where) => problems.set(problem, [...(problems.get(problem) ?? []), where]);

async function open(path, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) report(message.text().trim(), path);
  });
  // Third parties stay out of the check, so it doesn't depend on them.
  await page.route((url) => url.origin !== origin, (route) => route.abort());
  await page.goto(origin + path);
  return page;
}

async function waitForResults(page) {
  await page
    .waitForSelector('#results li', { timeout: 10_000 })
    .catch(() => report('The search shows no results', search));
}

async function audit({ path, colorScheme, width }) {
  const page = await open(path, { colorScheme, viewport: { width, height: 900 } });
  if (path === search) await waitForResults(page);
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  for (const { id, help, nodes } of violations) {
    for (const node of nodes) {
      const reason = (node.any[0] ?? node.all[0] ?? node.none[0])?.message ?? help;
      report(`${id}: ${reason}\n    ${node.html.slice(0, 200)}`, `${path} (${colorScheme}, ${width}px)`);
    }
  }
  // 320px is a 1280px window at 400% zoom.
  await page.setViewportSize({ width: 320, height: 900 });
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) {
    report('The page scrolls sideways at 320px', path);
  }
  await page.context().close();
}

try {
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let run = runs.shift(); run; run = runs.shift()) await audit(run);
    }),
  );

  const searchPage = await open(search);
  await waitForResults(searchPage);
  if (!/\d+ result/.test(await searchPage.textContent('#status'))) {
    report('Screen readers are not told how many results a search found', search);
  }

  const post = pages.find((path) => path.startsWith('/blog/'));
  if (post) {
    const postPage = await open(post);
    const button = postPage.getByRole('button', { name: 'Load comments' });
    if (await button.count()) {
      await button.press('Enter');
      if ((await postPage.evaluate(() => document.activeElement?.id)) !== 'comments-heading') {
        report('Keyboard focus is lost after "Load comments"', post);
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}

for (const [problem, places] of problems) {
  console.error(`- ${problem}\n    on ${[...new Set(places)].join(', ')}`);
}
console.log(`${total} axe runs on ${pages.length} pages and a search: ${problems.size} problem(s).`);
process.exitCode = problems.size ? 1 : 0;
