import { defineMiddleware } from 'astro:middleware';

const externalLink = /<a\s([^>]*\bhref="https?:\/\/(?!thorstensauter\.dev[/"])[^>]*)>(.*?)<\/a>/gs;
const hint = '(opens in a new tab)';

// Opens links to other sites in a new tab and tells screen readers about it. Runs during the build (and in
// `pnpm dev`) on every page, so links in Markdown are covered without any extra syntax.
export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  if (!response.headers.get('content-type')?.includes('text/html')) return response;

  const html = (await response.text()).replace(externalLink, (_link, attributes: string, content: string) =>
    attributes.includes('aria-label="')
      ? `<a ${attributes.replace(/aria-label="([^"]*)"/, `aria-label="$1 ${hint}"`)} target="_blank" rel="noopener">${content}</a>`
      : `<a ${attributes} target="_blank" rel="noopener">${content}<span class="sr-only" data-pagefind-ignore> ${hint}</span></a>`,
  );
  return new Response(html, response);
});
