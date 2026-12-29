// Fails the build when a page, the RSS feed or the sitemap points to something on this site that doesn't exist.
// Production builds leave drafts out, so this also catches a published post that links to a draft.
import { readdirSync, readFileSync } from 'node:fs';
import { sep } from 'node:path';

const origin = 'https://thorstensauter.dev';
// A set instead of the file system, because Windows ignores case in paths and the web server doesn't.
const files = new Set(
  readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.split(sep).join('/').replace(/^dist/, '')),
);
const read = (file) => readFileSync(`dist${file}`, 'utf8');
// The ways Azure Static Web Apps finds a file for an address.
const resolve = (path) => {
  const name = path.replace(/\/$/, '');
  return [path, `${name}/index.html`, `${name}.html`].find((file) => files.has(file));
};

const pages = new Map([...files].filter((file) => file.endsWith('.html')).map((file) => [file, read(file)]));
const problems = new Set();
let count = 0;

function check(source, base, value) {
  const url = new URL(value.trim().replaceAll('&amp;', '&'), base);
  if (url.origin !== origin) return;
  count++;
  const target = resolve(decodeURIComponent(url.pathname));
  if (!target) {
    problems.add(`${source}: ${value} doesn't exist`);
    return;
  }
  const id = decodeURIComponent(url.hash.slice(1));
  if (id && pages.has(target) && !pages.get(target).includes(`id="${id}"`)) {
    problems.add(`${source}: ${value} points to a heading that doesn't exist`);
  }
}

for (const [file, html] of pages) {
  const base = origin + file.replace(/\/index\.html$/, '/');
  for (const [, value] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) check(file, base, value);
  for (const [, value] of html.matchAll(/\ssrcset="([^"]*)"/g)) {
    for (const candidate of value.split(/,\s+/)) check(file, base, candidate.trim().split(/\s+/)[0]);
  }
  // Link preview images.
  for (const [, value] of html.matchAll(/\scontent="(https:\/\/[^"]*)"/g)) check(file, base, value);
}
for (const file of [...files].filter((file) => file.endsWith('.xml'))) {
  for (const [, value] of read(file).matchAll(/<(?:link|loc)>([^<]*)</g)) check(file, origin, value);
}

for (const problem of problems) console.error(`- ${problem}`);
console.log(`${count} internal links checked: ${problems.size} broken.`);
process.exitCode = problems.size || count === 0 ? 1 : 0;
