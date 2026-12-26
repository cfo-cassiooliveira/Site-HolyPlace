// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listPreviewPages, localImagePath, OG_IMAGE_MAX_BYTES, validatePreview } from '../../scripts/og-meta.mjs';

const BASE = 'https://exemplo.invalid';

/** HTML mínimo com as metas de prévia; `overrides` troca ou remove (null) cada meta. */
function page(overrides = {}) {
  const metas = {
    'og:title': 'Título', 'og:description': 'Descrição', 'og:type': 'website', 'og:url': `${BASE}/about/`,
    'og:image': `${BASE}/images/og/ok.jpg`, 'twitter:card': 'summary_large_image', ...overrides,
  };
  const tags = Object.entries(metas).filter(([, v]) => v !== null).map(([k, v]) => `<meta ${k.startsWith('twitter') ? 'name' : 'property'}="${k}" content="${v}">`);
  const canonical = overrides.canonical === null ? '' : `<link rel="canonical" href="${overrides.canonical ?? `${BASE}/about/`}">`;
  return `<html><head>${canonical}${tags.join('')}</head><body></body></html>`;
}

let root;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'hp-meta-'));
  await mkdir(join(root, 'images/og'), { recursive: true });
  const base = { width: 1200, height: 630, channels: 3, background: '#123456' };
  await sharp({ create: base }).jpeg().toFile(join(root, 'images/og/ok.jpg'));
  await sharp({ create: { ...base, width: 600 } }).jpeg().toFile(join(root, 'images/og/small.jpg'));
  await sharp({ create: base }).png().toFile(join(root, 'images/og/img.png'));
  await sharp({ create: { ...base, noise: { type: 'gaussian', mean: 128, sigma: 90 } } }).png().toFile(join(root, 'images/og/noise.png'));
  await sharp(join(root, 'images/og/noise.png')).jpeg({ quality: 100, chromaSubsampling: '4:4:4' }).toFile(join(root, 'images/og/heavy.jpg'));
  await mkdir(join(root, 'about'));
  await mkdir(join(root, 'node_modules'));
  await mkdir(join(root, 'sem-index'));
  await mkdir(join(root, 'noindex'));
  await writeFile(join(root, 'index.html'), page());
  await writeFile(join(root, 'about/index.html'), page());
  await writeFile(join(root, 'noindex/index.html'), '<meta name="robots" content="noindex">');
  await writeFile(join(root, 'node_modules/index.html'), page());
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('validatePreview', () => {
  it('aceita página completa', async () => {
    expect(await validatePreview(page(), { root })).toEqual([]);
  });

  it.each(['og:title', 'og:description', 'og:image', 'og:url', 'og:type'])('exige %s', async (key) => {
    expect(await validatePreview(page({ [key]: null }), { root })).toContain(`falta ${key}`);
  });

  it('exige twitter:card summary_large_image', async () => {
    expect(await validatePreview(page({ 'twitter:card': 'summary' }), { root })).toContain('twitter:card deve ser summary_large_image');
  });

  it('exige canonical igual ao og:url e HTTPS absoluto', async () => {
    expect(await validatePreview(page({ canonical: null }), { root })).toContain('falta link canonical');
    expect(await validatePreview(page({ canonical: `${BASE}/outra/` }), { root })).toContain('og:url difere do canonical');
    expect(await validatePreview(page({ 'og:url': 'http://x.invalid/', canonical: 'http://x.invalid/' }), { root })).toContain('og:url deve ser URL absoluta HTTPS');
  });

  it('valida a imagem: HTTPS, existência, formato, dimensões e peso', async () => {
    expect(await validatePreview(page({ 'og:image': '/images/og/ok.jpg' }), { root })).toContain('og:image deve ser URL absoluta HTTPS');
    expect((await validatePreview(page({ 'og:image': `${BASE}/images/og/nada.jpg` }), { root }))[0]).toContain('não existe');
    expect(await validatePreview(page({ 'og:image': `${BASE}/images/og/img.png` }), { root })).toContain('og:image deve ser JPG (é png)');
    expect((await validatePreview(page({ 'og:image': `${BASE}/images/og/small.jpg` }), { root }))[0]).toContain('1200x630');
    expect((await validatePreview(page({ 'og:image': `${BASE}/images/og/heavy.jpg` }), { root }))[0]).toContain(`máximo ${OG_IMAGE_MAX_BYTES}`);
    expect(await validatePreview(page({ 'og:image': `${BASE}/..%2F..%2Ffora.jpg` }), { root })).toContain('og:image aponta para fora da raiz do site');
  });
});

describe('localImagePath e listPreviewPages', () => {
  it('resolve dentro da raiz e bloqueia fuga', () => {
    expect(localImagePath(`${BASE}/images/og/a.jpg`, root)).toBe(join(root, 'images', 'og', 'a.jpg'));
    expect(localImagePath(`${BASE}/..%2F..%2Fx.jpg`, root)).toBeNull();
  });

  it('lista index.html da raiz e das pastas, mesmo com noindex, sem node_modules', async () => {
    expect((await listPreviewPages(root)).sort()).toEqual(['about/index.html', 'index.html', 'noindex/index.html']);
  });
});
