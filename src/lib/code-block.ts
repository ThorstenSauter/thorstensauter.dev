import type { ShikiConfig } from 'astro';

type ShikiTransformer = NonNullable<ShikiConfig['transformers']>[number];

const labels: Record<string, string> = {
  bash: 'Shell',
  csharp: 'C#',
  hcl: 'Terraform',
  json: 'JSON',
  sql: 'SQL',
  text: 'Text',
  ts: 'TypeScript',
  yaml: 'YAML',
};

// Tabler icons "copy" and "check", like the ones in src/icons.
const icon = (className: string, ...paths: string[]) => ({
  type: 'element' as const,
  tagName: 'svg',
  properties: {
    class: className,
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  },
  children: paths.map((d) => ({ type: 'element' as const, tagName: 'path', properties: { d }, children: [] })),
});
const copyIcon = icon(
  'group-data-copied:hidden',
  'M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z',
  'M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1',
);
const copiedIcon = icon('hidden group-data-copied:block', 'M5 12l5 5l10 -10');

/** Puts a bar with the language and a copy button above every code sample. CopyCode.astro makes the button work. */
export const codeBlock: ShikiTransformer = {
  name: 'code-block',
  root(root) {
    const { lang } = this.options;
    root.children = [
      {
        type: 'element',
        tagName: 'div',
        properties: {
          class:
            'not-prose my-7 overflow-hidden rounded-md border border-line bg-[var(--code)] [&>pre]:m-0! [&>pre]:rounded-none! [&>pre]:border-0! [&>pre]:px-4! [&>pre]:py-3! [&>pre]:text-sm [&>pre]:leading-6',
          'data-code-block': '',
        },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: {
              class: 'flex h-9 items-center justify-between border-b border-line pl-4 text-sm text-muted',
              'data-code-bar': '',
              'data-pagefind-ignore': '',
            },
            children: [
              { type: 'element', tagName: 'span', properties: {}, children: [{ type: 'text', value: labels[lang] ?? lang }] },
              {
                type: 'element',
                tagName: 'button',
                properties: {
                  type: 'button',
                  hidden: true,
                  class: 'group flex h-full cursor-pointer items-center gap-1.5 px-4 hover:text-ink focus-visible:-outline-offset-2',
                },
                children: [
                  copyIcon,
                  copiedIcon,
                  { type: 'element', tagName: 'span', properties: {}, children: [{ type: 'text', value: 'Copy' }] },
                  { type: 'element', tagName: 'span', properties: { class: 'sr-only' }, children: [{ type: 'text', value: ' code' }] },
                ],
              },
            ],
          },
          ...(root.children as never[]),
        ],
      },
    ];
  },
};
