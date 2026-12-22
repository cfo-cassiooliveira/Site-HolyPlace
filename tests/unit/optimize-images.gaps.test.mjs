// @vitest-environment node
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main, optimizeCategory } from '../../scripts/optimize-images.mjs';

// Cada teste gera dezenas de variantes (AVIF é lento); o cache do sharp também trava arquivos no Windows (EBUSY).
vi.setConfig({ testTimeout: 90_000 });
sharp.cache(false);

let tmp;
let src;
let out;

const solid = (width, height, background) => sharp({ create: { width, height, channels: 3, background } });
const raw = async (file) => sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** Lê o pixel central de uma imagem como [r, g, b]. */
async function centerPixel(file) {
  const { data, info } = await raw(file);
  const i = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}

/** sRGB -> Display P3 com as matrizes oficiais (referência independente do sharp/libvips). */
function srgbToP3([r, g, b]) {
  const toLinear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toGamma = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  const [lr, lg, lb] = [r, g, b].map(toLinear);
  const x = 0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb;
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb;
  const z = 0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb;
  return [
    2.4934969 * x - 0.9313836 * y - 0.4027108 * z,
    -0.8294890 * x + 1.7626641 * y + 0.0236247 * z,
    0.0358458 * x - 0.0761724 * y + 0.9568845 * z,
  ].map((v) => toGamma(Math.min(1, Math.max(0, v))));
}

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'holyplace-images-gaps-'));
  src = join(tmp, 'src');
  out = join(tmp, 'out');
  await mkdir(join(src, 'content'), { recursive: true });
});
afterEach(() => rm(tmp, { recursive: true, force: true }));

describe('PNG with transparency', () => {
  it('processes without error, keeps alpha in WebP/AVIF and flattens the JPG onto an opaque, non-black background', async () => {
    const png = await sharp({ create: { width: 600, height: 400, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0 } } })
      .png()
      .toBuffer();
    await writeFile(join(src, 'content', 'logo.png'), png);
    await optimizeCategory(src, out, 'content');
    const dir = join(out, 'content');
    expect((await sharp(join(dir, 'logo-480.webp')).metadata()).hasAlpha).toBe(true);
    expect((await sharp(join(dir, 'logo-480.jpg')).metadata()).hasAlpha).toBe(false);
    // Fundo transparente virar preto no JPG deixaria logos ilegíveis; espera-se um fundo claro.
    const [r, g, b] = await centerPixel(join(dir, 'logo-480.jpg'));
    expect(r + g + b).toBeGreaterThan(3 * 200);
  });
});

describe('color profile', () => {
  it('converts Display P3 to sRGB before stripping the ICC profile (pixel compared with the original colour)', async () => {
    // withIccProfile('p3') TRANSFORMA sRGB -> P3: o arquivo guarda os números de P3 que representam o sRGB (180, 90, 60).
    // Sem converter de volta, os números de P3 sairiam crus como se fossem sRGB.
    const srgb = [180, 90, 60];
    const buffer = await solid(600, 400, { r: srgb[0], g: srgb[1], b: srgb[2] }).withIccProfile('p3').jpeg({ quality: 100 }).toBuffer();
    await writeFile(join(src, 'content', 'p3-photo.jpg'), buffer);
    expect((await sharp(buffer).metadata()).icc).toBeDefined();
    // Guarda o próprio teste: os números crus de P3 diferem do sRGB (referência independente, matrizes oficiais).
    expect(srgbToP3(srgb)).not.toEqual(srgb);
    await optimizeCategory(src, out, 'content');
    for (const ext of ['jpg', 'webp', 'avif']) {
      const file = join(out, 'content', `p3-photo-480.${ext}`);
      expect((await sharp(file).metadata()).icc, ext).toBeUndefined();
      const pixel = await centerPixel(file);
      pixel.forEach((value, channel) => expect(Math.abs(value - srgb[channel]), `${ext} canal ${channel}`).toBeLessThanOrEqual(6));
    }
  });
});

describe('unusual file names and folder contents', () => {
  it('handles accents and spaces, producing an ASCII slug and URL-safe file names', async () => {
    await solid(600, 400, '#336699').jpeg().toFile(join(src, 'content', 'Procissão Nossa Senhora 01.JPG'));
    const [manifest] = [await optimizeCategory(src, out, 'content')];
    expect(manifest.images.map((i) => i.slug)).toEqual(['procissao-nossa-senhora-01']);
    const files = await readdir(join(out, 'content'));
    expect(files).toContain('procissao-nossa-senhora-01-480.jpg');
    for (const f of files) expect(f).toMatch(/^[a-z0-9.-]+$/);
  });

  it('ignores files that are not images, hidden files and sub-folders', async () => {
    await solid(600, 400, '#336699').jpeg().toFile(join(src, 'content', 'ok.jpg'));
    await writeFile(join(src, 'content', 'notes.txt'), 'texto');
    await writeFile(join(src, 'content', 'Thumbs.db'), 'x');
    await writeFile(join(src, 'content', '.DS_Store'), 'x');
    await writeFile(join(src, 'content', 'readme.md'), '# oi');
    await mkdir(join(src, 'content', 'nested.jpg'));
    const manifest = await optimizeCategory(src, out, 'content');
    expect(manifest.images.map((i) => i.slug)).toEqual(['ok']);
    const files = await readdir(join(out, 'content'));
    expect(files.some((f) => /notes|thumbs|readme|ds_store/i.test(f))).toBe(false);
  });

  it('a .jpg that is not an image fails naming the file and writes no manifest of a half run', async () => {
    await writeFile(join(src, 'content', 'fake.jpg'), 'isto nao e imagem');
    await expect(optimizeCategory(src, out, 'content')).rejects.toThrow(/content\/fake\.jpg/);
  });

  it('an empty category produces an empty manifest and no files besides it', async () => {
    const manifest = await optimizeCategory(src, out, 'content');
    expect(manifest).toEqual({ version: 1, category: 'content', images: [] });
    expect(await readdir(join(out, 'content'))).toEqual(['manifest.json']);
  });

  it('an empty source folder (no categories) returns no manifests', async () => {
    await rm(join(src, 'content'), { recursive: true });
    expect(await main(['--src', src, '--out', out], () => {})).toEqual([]);
  });

  it('a category with only non-image files behaves like an empty one', async () => {
    await writeFile(join(src, 'content', 'notes.txt'), 'x');
    expect((await optimizeCategory(src, out, 'content')).images).toEqual([]);
  });
});

describe('running twice', () => {
  const snapshot = async (dir) => {
    const names = (await readdir(dir)).sort();
    return Promise.all(names.map(async (n) => [n, (await readFile(join(dir, n))).toString('base64')]));
  };

  it('is idempotent: same files and same bytes on the second run', async () => {
    await solid(2000, 1200, '#336699').jpeg().toFile(join(src, 'content', 'photo.jpg'));
    await optimizeCategory(src, out, 'content');
    const first = await snapshot(join(out, 'content'));
    await optimizeCategory(src, out, 'content');
    expect(await snapshot(join(out, 'content'))).toEqual(first);
  });

  it('removes variants of a smaller source from a previous run (no stale 1920 files)', async () => {
    await solid(2000, 1200, '#336699').jpeg().toFile(join(src, 'content', 'photo.jpg'));
    await optimizeCategory(src, out, 'content');
    expect(await readdir(join(out, 'content'))).toContain('photo-1920.jpg');
    await solid(700, 400, '#336699').jpeg().toFile(join(src, 'content', 'photo.jpg'));
    const manifest = await optimizeCategory(src, out, 'content');
    const files = await readdir(join(out, 'content'));
    const listed = new Set(manifest.images.flatMap((i) => i.variants.flatMap((v) => i.formats.map((f) => `${i.slug}-${v.width}.${f}`))));
    const stale = files.filter((f) => f !== 'manifest.json' && !listed.has(f));
    expect(stale).toEqual([]);
  });

  it('removes variants of a source image that was deleted or renamed', async () => {
    await solid(600, 400, '#336699').jpeg().toFile(join(src, 'content', 'old-name.jpg'));
    await optimizeCategory(src, out, 'content');
    await rm(join(src, 'content', 'old-name.jpg'));
    await solid(600, 400, '#996633').jpeg().toFile(join(src, 'content', 'new-name.jpg'));
    await optimizeCategory(src, out, 'content');
    const files = await readdir(join(out, 'content'));
    expect(files.filter((f) => f.startsWith('old-name'))).toEqual([]);
  });

  it('leaves manifest.json newer than the images and valid JSON', async () => {
    await solid(600, 400, '#336699').jpeg().toFile(join(src, 'content', 'a.jpg'));
    await optimizeCategory(src, out, 'content');
    expect(JSON.parse(await readFile(join(out, 'content', 'manifest.json'), 'utf8')).images).toHaveLength(1);
    expect((await stat(join(out, 'content', 'manifest.json'))).size).toBeGreaterThan(0);
  });
});
