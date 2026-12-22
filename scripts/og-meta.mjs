// Valida as metas de prévia de compartilhamento (Open Graph / Twitter) de uma página e a imagem referenciada.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import { JSDOM } from 'jsdom';
import sharp from 'sharp';

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
/** Teto duro do peso da imagem (WhatsApp ignora acima de ~300 KB); a meta de projeto é 200 KB. */
export const OG_IMAGE_MAX_BYTES = 300 * 1024;
const REQUIRED_OG = ['og:title', 'og:description', 'og:image', 'og:url', 'og:type'];

/** Lê o conteúdo de uma meta por atributo `property` ou `name`; vazio vira null. */
function metaContent(document, key) {
  const el = document.querySelector(`meta[property="${key}"], meta[name="${key}"]`);
  const value = el?.getAttribute('content')?.trim();
  return value || null;
}

/** Caminho local da og:image a partir da URL absoluta, sem sair de `root`; null se escapar da raiz. */
export function localImagePath(imageUrl, root) {
  const pathname = decodeURIComponent(new URL(imageUrl).pathname);
  const full = resolve(root, `.${pathname}`);
  return full.startsWith(resolve(root) + sep) ? full : null;
}

/** Confere a imagem: existe, é JPG 1200×630 e pesa até o teto. */
async function checkImage(imageUrl, root) {
  const problems = [];
  const file = localImagePath(imageUrl, root);
  if (!file) return ['og:image aponta para fora da raiz do site'];
  try {
    const bytes = (await stat(file)).size;
    if (bytes > OG_IMAGE_MAX_BYTES) problems.push(`og:image pesa ${bytes} bytes (máximo ${OG_IMAGE_MAX_BYTES})`);
    const meta = await sharp(await readFile(file)).metadata();
    if (meta.format !== 'jpeg') problems.push(`og:image deve ser JPG (é ${meta.format})`);
    if (meta.width !== OG_IMAGE_WIDTH || meta.height !== OG_IMAGE_HEIGHT) {
      problems.push(`og:image deve ter ${OG_IMAGE_WIDTH}x${OG_IMAGE_HEIGHT} (é ${meta.width}x${meta.height})`);
    }
  } catch {
    problems.push(`og:image não existe ou é ilegível: ${file}`);
  }
  return problems;
}

/** Devolve a lista de problemas das metas de prévia da página (vazia = ok). */
export async function validatePreview(html, { root }) {
  const { document } = new JSDOM(html).window;
  const problems = [];
  for (const key of REQUIRED_OG) {
    if (!metaContent(document, key)) problems.push(`falta ${key}`);
  }
  if (metaContent(document, 'twitter:card') !== 'summary_large_image') problems.push('twitter:card deve ser summary_large_image');

  const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href');
  const ogUrl = metaContent(document, 'og:url');
  if (!canonical) problems.push('falta link canonical');
  else if (ogUrl && ogUrl !== canonical) problems.push('og:url difere do canonical');
  if (ogUrl && !ogUrl.startsWith('https://')) problems.push('og:url deve ser URL absoluta HTTPS');

  const image = metaContent(document, 'og:image');
  if (image) {
    if (!image.startsWith('https://')) problems.push('og:image deve ser URL absoluta HTTPS');
    else problems.push(...(await checkImage(image, root)));
  }
  return problems;
}

/** Páginas indexáveis do site: `index.html` da raiz e `<pasta>/index.html`; as com `noindex` ficam de fora. */
export async function listIndexablePages(root) {
  const entries = await readdir(root, { withFileTypes: true });
  const candidates = ['index.html', ...entries.filter((e) => e.isDirectory() && !['node_modules', 'coverage', 'test-results'].includes(e.name)).map((e) => `${e.name}/index.html`)];
  const pages = [];
  for (const rel of candidates) {
    let html;
    try {
      html = await readFile(join(root, rel), 'utf8');
    } catch {
      continue;
    }
    if (!/<meta[^>]+name="robots"[^>]+noindex/i.test(html)) pages.push(rel);
  }
  return pages;
}
