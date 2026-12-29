import { readFile } from 'node:fs/promises';
import satori from 'satori';
import sharp from 'sharp';
import { site } from './site';

// Link preview images, drawn at build time. Colours match the dark theme in src/styles/global.css.
const colors = { paper: '#11141c', ink: '#e7eaf2', muted: '#9ba3b5', accent: '#9db4ff' };
const ogSize = { width: 1200, height: 630 };

// Satori needs one file per weight, so these come from the static Fontsource packages.
const font = (name: string, weight: number) =>
  readFile(`node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`);

const assets = Promise.all([
  font('bricolage-grotesque', 600),
  font('atkinson-hyperlegible-next', 400),
  sharp('src/assets/thorsten-sauter.jpg').resize(240, 240).jpeg({ quality: 90 }).toBuffer(),
]);

const box = (style: object, children: unknown) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

export async function renderOgImage(title: string, description: string) {
  const [display, text, portrait] = await assets;
  const titleSize = title.length > 70 ? 56 : title.length > 40 ? 68 : 84;

  const card = box(
    {
      boxSizing: 'border-box',
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      background: colors.paper,
      color: colors.ink,
      fontFamily: 'Atkinson',
    },
    [
      box({ flexDirection: 'column' }, [
        box({ fontFamily: 'Bricolage', fontSize: titleSize, lineHeight: 1.1, display: 'block', lineClamp: 3 }, title),
        box(
          { marginTop: 28, fontSize: 32, lineHeight: 1.4, color: colors.muted, display: 'block', lineClamp: 3 },
          description,
        ),
      ]),
      box({ alignItems: 'center' }, [
        {
          type: 'img',
          props: {
            src: `data:image/jpeg;base64,${portrait.toString('base64')}`,
            width: 120,
            height: 120,
            style: { borderRadius: 16 },
          },
        },
        box({ marginLeft: 24, flexDirection: 'column' }, [
          box({ fontFamily: 'Bricolage', fontSize: 34 }, site.name),
          box({ fontSize: 26, color: colors.accent }, 'thorstensauter.dev'),
        ]),
      ]),
    ],
  );

  const svg = await satori(card as Parameters<typeof satori>[0], {
    ...ogSize,
    fonts: [
      { name: 'Bricolage', data: display, weight: 600 },
      { name: 'Atkinson', data: text, weight: 400 },
    ],
  });
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
