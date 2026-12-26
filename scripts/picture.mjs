// Gera <picture> (AVIF → WebP → JPG) a partir do manifest de imagens e mantém o HTML sincronizado.
//
// Marcador no HTML (o sync reescreve o miolo; atributos entre aspas, todos opcionais):
//   <!-- picture:hero/hero-009 sizes="100vw" alt="Jovens cantando" class="hero__photo-img" priority="high" -->
//   <!-- /picture -->
//   categoria/slug  → images/photos/<categoria>/<slug>-<largura>.<avif|webp|jpg>  (manifest.json da categoria)
//   sizes           → atributo sizes (padrão 100vw)
//   alt             → texto alternativo (padrão vazio = decorativa)
//   class           → classes do <img>
//   priority="high" → fetchpriority="high", sem lazy (só para a imagem do LCP)
//   pending         → código PC-xx do selo discreto, para foto que ainda espera aprovação (padrão: sem selo)
// Sem o manifest (pasta images/photos é ignorada pelo git), o miolo existente é mantido como está.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MARKER = /<!-- picture:([a-z0-9-]+)\/([a-z0-9-]+)((?: [a-z]+="[^"]*")*) -->[\s\S]*?<!-- \/picture -->/g;
const ATTRIBUTE = / ([a-z]+)="([^"]*)"/g;
const FORMATS = [['avif', 'image/avif'], ['webp', 'image/webp'], ['jpg', 'image/jpeg']];

const escapeAttr = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Monta o <picture> de uma imagem do manifest.
 * @param {{ category: string, slug: string, variants: {width:number,height:number}[], formats: string[] }} image
 * @param {{ base?: string, sizes?: string, alt?: string, class?: string, priority?: string, pending?: string }} options
 *   `base` é o prefixo relativo da página até a raiz ("" ou "../").
 */
export function buildPicture(image, options = {}) {
  const { base = '', sizes = '100vw', alt = '', priority, pending } = options;
  const dir = `${base}images/photos/${image.category}/${image.slug}`;
  const variants = [...image.variants].sort((a, b) => a.width - b.width);
  // O src de reserva (e as dimensões do <img>) vem da variante mais próxima de 1080 px.
  const fallback = variants.find((v) => v.width >= 1080) ?? variants.at(-1);
  const sources = FORMATS
    .filter(([ext]) => image.formats.includes(ext) && ext !== 'jpg')
    .map(([ext, type]) => `<source type="${type}" srcset="${variants.map((v) => `${dir}-${v.width}.${ext} ${v.width}w`).join(', ')}" sizes="${escapeAttr(sizes)}">`);
  const loading = priority === 'high' ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"';
  const classes = [pending && 'pending-quiet', options.class].filter(Boolean).join(' ');
  const attributes = [classes && `class="${escapeAttr(classes)}"`, pending && `data-pending="${escapeAttr(pending)}"`].filter(Boolean).map((item) => `${item} `).join('');
  const img = `<img ${attributes}src="${dir}-${fallback.width}.jpg" srcset="${variants.map((v) => `${dir}-${v.width}.jpg ${v.width}w`).join(', ')}" sizes="${escapeAttr(sizes)}" alt="${escapeAttr(alt)}" width="${fallback.width}" height="${fallback.height}" ${loading}>`;
  return `<picture>\n${[...sources, img].map((line) => `  ${line}`).join('\n')}\n</picture>`;
}

/** Lê o manifest de uma categoria; null se a pasta de fotos não existe nesta máquina. */
export function readManifest(root, category) {
  const file = join(root, 'images', 'photos', category, 'manifest.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

/**
 * Reescreve todos os marcadores <!-- picture:... --> do HTML.
 * @param {string} html
 * @param {{ base: string, readManifest: (category: string) => object | null }} deps
 */
export function applyPictures(html, { base, readManifest: read }) {
  return html.replace(MARKER, (block, category, slug, rawAttributes) => {
    const manifest = read(category);
    if (!manifest) return block;
    const entry = manifest.images.find((image) => image.slug === slug);
    if (!entry) throw new Error(`picture: "${category}/${slug}" not found in the ${category} manifest`);
    const options = { base };
    for (const [, key, value] of rawAttributes.matchAll(ATTRIBUTE)) options[key] = value;
    const open = block.slice(0, block.indexOf('-->') + 3);
    return `${open}\n${buildPicture({ ...entry, category }, options)}\n<!-- /picture -->`;
  });
}
