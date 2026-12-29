import type { APIRoute } from 'astro';

// https://www.rfc-editor.org/rfc/rfc9116. The expiry date must be less than a year away, and every deployment renews it.
export const GET: APIRoute = ({ site, url }) => {
  const expires = new Date();
  expires.setUTCDate(expires.getUTCDate() + 360);
  expires.setUTCHours(0, 0, 0, 0);

  const lines = [
    'Contact: https://github.com/ThorstenSauter/thorstensauter.dev/security/advisories/new',
    `Expires: ${expires.toISOString().replace('.000Z', 'Z')}`,
    'Preferred-Languages: en, de',
    `Canonical: ${new URL(url.pathname, site)}`,
  ];
  return new Response(`${lines.join('\n')}\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
