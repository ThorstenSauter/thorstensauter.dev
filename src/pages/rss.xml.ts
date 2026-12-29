import { getContainerRenderer } from '@astrojs/mdx/container-renderer';
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { loadRenderers } from 'astro:container';
import { render } from 'astro:content';
import { getPosts } from '../lib/posts';
import { site } from '../lib/site';

/** Removes what only works on the site and makes links absolute, because feed readers show posts elsewhere. */
const forFeed = (html: string, url: URL) =>
  html
    .replace(/^<!doctype html>/i, '')
    .replace(/<div\b[^>]*\sdata-code-bar\b[^>]*>.*?<\/div>/gs, '')
    .replace(/<(script|style)\b.*?<\/\1>/gs, '')
    // Matches whole tags, because the text of a code sample can look like an attribute.
    .replace(/<[a-z][^\s>]*(?:\s+[^\s=>]+(?:="[^"]*")?)*\s*\/?>/g, (tag) =>
      tag
        .replace(/\s(?:class|style|tabindex|srcset|sizes|data-[\w-]+)(?:="[^"]*")?(?=[\s/>])/g, '')
        .replace(/(\s(?:href|src)=")([^"]*)"/g, (_match, start: string, value: string) => `${start}${new URL(value, url)}"`),
    )
    // The colours of code samples.
    .replace(/<\/?span>/g, '')
    .trim();

export async function GET(context: APIContext) {
  const posts = await getPosts();
  const container = await AstroContainer.create({ renderers: await loadRenderers([getContainerRenderer()]) });
  return rss({
    title: site.name,
    description: site.description,
    site: context.site!,
    trailingSlash: false,
    items: await Promise.all(
      posts.map(async (post) => {
        const { title, description, published, tags } = post.data;
        const link = `/blog/${post.id}`;
        const { Content } = await render(post);
        return {
          title,
          description,
          pubDate: published,
          categories: tags,
          link,
          content: forFeed(await container.renderToString(Content), new URL(link, context.site)),
        };
      }),
    ),
  });
}
