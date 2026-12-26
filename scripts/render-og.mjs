// Gera as artes de prévia (OG, 1200×630 JPG) e os ícones do site a partir dos tokens e do Bom Pastor do logo oficial.
// Uso: node scripts/render-og.mjs [--only og|icons] [--version N] [--photo <imagem>] [--root <pasta>]
//   --photo gera TAMBÉM variantes com foto de fundo em images/photos/og/ (pasta ignorada pelo git: só protótipo local).
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
/** Meta de peso do JPG (plan.md §8); o teste de prévia falha só acima de 300 KB. */
export const OG_TARGET_BYTES = 200 * 1024;
export const DEFAULT_VERSION = 2;
export const DEFAULT_PHOTO = 'images/photos/hero/hero-009-1920.jpg';
const JPEG_QUALITIES = [88, 84, 80, 76, 70, 64, 58, 50];

/** Textos de cada arte; editar aqui e rodar o script atualiza a imagem (não esqueça de subir `--version`). */
export const OG_VARIANTS = {
  default: { title: 'Holy Place', line: 'Um lugar para se encontrar!' },
  'event-soon': { title: '6º Holy Place', line: '2027 · em breve' },
  missions: { title: 'Missões', line: 'Leve o Holy Place à sua paróquia' },
  support: { title: 'Apoie', line: 'Ajude o Holy Place a ir mais longe' },
};

/** Arte dos ícones: Bom Pastor do logo oficial, figura branca com traço azul-marinho e fundo transparente. */
export const ICON_ART = 'og-templates/shepherd-icon.png';

/** Enquadramentos da arte no ícone, em frações do lado: largura da figura e posição do canto superior esquerdo. */
const BUST = { width: 1.4, x: -0.1, y: 0.02 };
const HEAD = { width: 1.4, x: -0.1, y: -0.08 };
/** Maskable: rosto e auréola dentro da zona segura central (80% do lado); o fundo sangra. */
const SAFE = { width: 1, x: 0.07, y: 0.13 };

/** Ícones PNG: nome -> {size, rounded, crop, sharpen (só nos tamanhos de aba, para o traço não virar borrão)}. */
export const ICON_SPECS = {
  'favicon-16.png': { size: 16, rounded: true, crop: HEAD, sharpen: 0.7 },
  'favicon-32.png': { size: 32, rounded: true, crop: HEAD, sharpen: 0.6 },
  'favicon-48.png': { size: 48, rounded: true, crop: HEAD, sharpen: 0.5 },
  'apple-touch-icon.png': { size: 180, rounded: false, crop: BUST },
  'icon-192.png': { size: 192, rounded: true, crop: BUST },
  'icon-512.png': { size: 512, rounded: true, crop: BUST },
  'icon-maskable-512.png': { size: 512, rounded: false, crop: SAFE },
};

/** Lê as variáveis de `:root` de um CSS de tokens, resolvendo `var(--outro)`. */
export function parseTokens(css) {
  const raw = new Map();
  for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw.set(m[1], m[2].replace(/\/\*.*?\*\//g, '').trim());
  const resolveValue = (value, depth = 0) => {
    const ref = /^var\((--[\w-]+)\)$/.exec(value);
    if (!ref) return value;
    if (depth > 10 || !raw.has(ref[1])) throw new Error(`Token não resolvido: ${value}`);
    return resolveValue(raw.get(ref[1]), depth + 1);
  };
  return new Map([...raw].map(([name, value]) => [name, resolveValue(value)]));
}

/** Valor de um token ou erro claro (cor de marca ausente não pode virar arte em branco). */
export function tokenValue(tokens, name) {
  const value = tokens.get(name);
  if (!value) throw new Error(`Token ausente em tokens.css: ${name}`);
  return value;
}

/** Ícone quadrado: arte recortada sobre o fundo da marca. Monta em 1024 px e só então reduz ao tamanho final. */
export async function renderIcon(art, { background, size, rounded, crop, sharpen }) {
  const side = 1024;
  const figure = await sharp(art).resize({ width: Math.round(side * crop.width) }).png().toBuffer({ resolveWithObject: true });
  const [x, y] = [Math.round(side * crop.x), Math.round(side * crop.y)];
  // O sharp não aceita composição que ultrapassa a base: recorta antes a parte visível.
  const visible = await sharp(figure.data).extract({
    left: Math.max(0, -x),
    top: Math.max(0, -y),
    width: Math.min(figure.info.width - Math.max(0, -x), side - Math.max(0, x)),
    height: Math.min(figure.info.height - Math.max(0, -y), side - Math.max(0, y)),
  }).png().toBuffer();
  const layers = [{ input: visible, left: Math.max(0, x), top: Math.max(0, y) }];
  if (rounded) {
    const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><rect width="${side}" height="${side}" rx="${side * 0.2}"/></svg>`;
    layers.push({ input: Buffer.from(mask), blend: 'dest-in' });
  }
  const full = await sharp({ create: { width: side, height: side, channels: 4, background } }).composite(layers).png().toBuffer();
  const icon = sharp(full).resize(size, size);
  if (sharpen) icon.sharpen({ sigma: sharpen });
  return icon.png({ compressionLevel: 9, palette: size > 48 }).toBuffer();
}

/** Monta um .ico com PNGs embutidos (suportado por todos os navegadores atuais). */
export function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

/** Conteúdo do site.webmanifest (cores vêm dos tokens). */
export function buildManifest({ themeColor, backgroundColor }) {
  return {
    name: 'Missão Católica Holy Place',
    short_name: 'Holy Place',
    description: 'Missão Católica Holy Place, de Batatais-SP.',
    lang: 'pt-BR',
    start_url: './',
    display: 'browser',
    theme_color: themeColor,
    background_color: backgroundColor,
    icons: [
      { src: 'favicons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'favicons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'favicons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

/** Gera ícones em `favicons/` e `site.webmanifest`; devolve os caminhos relativos gravados. */
export async function generateIcons({ root, tokens }) {
  const dir = join(root, 'favicons');
  await mkdir(dir, { recursive: true });
  const themeColor = tokenValue(tokens, '--color-navy-900');
  const background = tokenValue(tokens, '--color-orange-500');
  const art = await readFile(join(root, ICON_ART));
  const written = [];
  const save = async (name, data) => {
    await writeFile(join(dir, name), data);
    written.push(`favicons/${name}`);
  };

  const pngs = {};
  for (const [name, spec] of Object.entries(ICON_SPECS)) {
    pngs[name] = await renderIcon(art, { background, ...spec });
    await save(name, pngs[name]);
  }
  await save('favicon.ico', buildIco([16, 32, 48].map((size) => ({ size, png: pngs[`favicon-${size}.png`] }))));
  const manifest = buildManifest({ themeColor, backgroundColor: themeColor });
  await writeFile(join(root, 'site.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);
  written.push('site.webmanifest');
  return written;
}

/** Escapa texto para HTML (os textos das artes vêm do código, mas o modelo é HTML). */
export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Preenche os `{{campos}}` do modelo; campos terminados em `_html` entram sem escape. */
export function fillTemplate(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Campo do modelo sem valor: ${key}`);
    return key.endsWith('_html') ? values[key] : escapeHtml(values[key]);
  });
}

/** Comprime o PNG em JPG progressivo com a maior qualidade que cabe no limite de bytes. */
export async function encodeJpegWithin(png, maxBytes = OG_TARGET_BYTES) {
  for (const quality of JPEG_QUALITIES) {
    const jpg = await sharp(png).jpeg({ quality, mozjpeg: true, progressive: true }).toBuffer();
    if (jpg.length <= maxBytes) return jpg;
  }
  throw new Error(`Não foi possível gerar JPG de até ${maxBytes} bytes`);
}

/** Nome do arquivo versionado da arte (quebra o cache do WhatsApp a cada versão). */
export function ogFileName(variant, version, withPhoto = false) {
  return `og-${variant}${withPhoto ? '-photo' : ''}-v${version}.jpg`;
}

/** Renderiza uma variante no Chromium e devolve o JPG. */
async function renderVariant(page, { root, template, variant, photo }) {
  const text = OG_VARIANTS[variant];
  const html = fillTemplate(template, {
    variant,
    modifier: photo ? 'og--photo' : '',
    title: text.title,
    line: text.line,
    photo_html: photo ? `<img class="og__photo" alt="" src="${pathToFileURL(join(root, photo)).href}">` : '',
  });
  const tmpFile = join(root, 'og-templates', `.render-${variant}.html`);
  await writeFile(tmpFile, html);
  try {
    await page.goto(pathToFileURL(tmpFile).href);
    await page.evaluate(() => document.fonts.ready);
    return await encodeJpegWithin(await page.screenshot({ type: 'png' }));
  } finally {
    await rm(tmpFile, { force: true });
  }
}

/** Gera as artes OG (e as variantes com foto, se `photo`); devolve os caminhos relativos gravados. */
export async function generateOg({ root, version, photo }) {
  const template = await readFile(join(root, 'og-templates', 'og.html'), 'utf8');
  const browser = await chromium.launch();
  const written = [];
  try {
    const page = await browser.newPage({ viewport: { width: OG_WIDTH, height: OG_HEIGHT }, deviceScaleFactor: 1 });
    for (const variant of Object.keys(OG_VARIANTS)) {
      const jobs = [{ withPhoto: false, dir: 'images/og' }, ...(photo ? [{ withPhoto: true, dir: 'images/photos/og' }] : [])];
      for (const { withPhoto, dir } of jobs) {
        const jpg = await renderVariant(page, { root, template, variant, photo: withPhoto ? photo : null });
        await mkdir(join(root, dir), { recursive: true });
        const target = join(root, dir, ogFileName(variant, version, withPhoto));
        await writeFile(target, jpg);
        written.push(relative(root, target).replaceAll('\\', '/'));
      }
    }
  } finally {
    await browser.close();
  }
  return written;
}

/** Lê os argumentos de linha de comando. */
export function parseArgs(argv) {
  const opts = { only: 'all', version: DEFAULT_VERSION, photo: null, root: process.cwd() };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = () => {
      if (argv[i + 1] === undefined) throw new Error(`Falta o valor de ${flag}`);
      i += 1;
      return argv[i];
    };
    if (flag === '--only') opts.only = next();
    else if (flag === '--version') opts.version = Number(next());
    else if (flag === '--photo') opts.photo = next();
    else if (flag === '--root') opts.root = next();
    else throw new Error(`Argumento desconhecido: ${flag}`);
  }
  if (!['all', 'og', 'icons'].includes(opts.only)) throw new Error('--only aceita all, og ou icons');
  if (!Number.isInteger(opts.version) || opts.version < 1) throw new Error('--version deve ser inteiro >= 1');
  return opts;
}

/** Ponto de entrada: devolve os arquivos gerados. */
export async function main(argv = process.argv.slice(2), log = console.log) {
  const opts = parseArgs(argv);
  const tokens = parseTokens(await readFile(join(opts.root, 'css', 'tokens.css'), 'utf8'));
  const written = [];
  if (opts.only !== 'og') written.push(...(await generateIcons({ root: opts.root, tokens })));
  if (opts.only !== 'icons') written.push(...(await generateOg({ root: opts.root, version: opts.version, photo: opts.photo })));
  for (const file of written) log(file);
  return written;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
