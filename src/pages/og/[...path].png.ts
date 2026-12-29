import type { APIContext } from 'astro';
import { renderOgImage } from '../../lib/og';
import { getPosts } from '../../lib/posts';

// Pages that aren't listed here use the homepage image.
const pages = [
  {
    path: 'index',
    title: 'I build .NET software and the infrastructure it runs on.',
    description: 'Projects and notes on .NET, Azure and automation.',
  },
  { path: 'projects', title: 'Projects', description: 'Open source libraries, GitHub Actions and websites.' },
  { path: 'blog', title: 'Blog', description: 'Posts on .NET, Azure, Terraform and automation.' },
  { path: 'about', title: 'About me', description: 'Software engineer from Tuttlingen, working mainly with .NET.' },
];

export async function getStaticPaths() {
  const posts = (await getPosts()).map(({ id, data }) => ({
    path: `blog/${id}`,
    title: data.title,
    description: data.description,
  }));
  return [...pages, ...posts].map(({ path, ...props }) => ({ params: { path }, props }));
}

export async function GET({ props }: APIContext<{ title: string; description: string }>) {
  const image = await renderOgImage(props.title, props.description);
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
}
