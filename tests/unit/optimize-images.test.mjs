// @vitest-environment node
import { cp, mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { main, optimizeCategory, planVariants, PROFILES, toSlug } from '../../scripts/optimize-images.mjs';

const FIXTURES = join(import.meta.dirname, '..', 'fixtures', 'images', 'src');
const EXTENSIONS = ['avif', 'webp', 'jpg'];

let tmp;
let out;
let manifests;

/** Lê o manifest.json gravado de uma categoria. */
async function readManifest(category) {
  return JSON.parse(await readFile(join(out, category, 'manifest.json'), 'utf8'));
}

beforeAll(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'holyplace-images-'));
  out = join(tmp, 'images');
  manifests = await main(['--src', FIXTURES, '--out', out], () => {});
}, 120_000);

afterAll(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe('toSlug', () => {
  it('normalizes accents, case and separators', () => {
    expect(toSlug('Foto Ação 01.JPG')).toBe('foto-acao-01');
  });

  it('rejects names without usable characters', () => {
    expect(() => toSlug('___.jpg')).toThrow(/slug/);
  });
});

describe('planVariants', () => {
  it('never upscales and keeps a single real-size variant for tiny sources', () => {
    expect(planVariants(PROFILES.content, 300, 200)).toEqual([{ width: 300, height: 200 }]);
  });

  it('keeps the 16:9 proportion on every width', () => {
    const plan = planVariants(PROFILES.fullbleed, 4000, 2250);
    expect(plan.map((v) => v.width)).toEqual([480, 768, 1080, 1440, 1920, 2560, 3840]);
    expect(plan.at(-1)).toEqual({ width: 3840, height: 2160 });
  });

  it('limits 9:16 posters by the crop area', () => {
    expect(planVariants(PROFILES.poster, 1200, 1200).map((v) => v.width)).toEqual([360, 540]);
  });
});

describe('generated variants', () => {
  it('writes AVIF, WebP and JPG for the content widths that fit', async () => {
    const files = await readdir(join(out, 'content'));
    for (const width of [480, 768, 1080, 1440, 1920]) {
      for (const ext of EXTENSIONS) expect(files).toContain(`beach-gps-${width}.${ext}`);
    }
    expect(files.some((f) => f.startsWith('beach-gps-2560'))).toBe(false);
  });

  it('adds 2560 and 3840 only for full-bleed images', async () => {
    const files = await readdir(join(out, 'hero'));
    for (const ext of EXTENSIONS) {
      expect(files).toContain(`wide-2560.${ext}`);
      expect(files).toContain(`wide-3840.${ext}`);
    }
  });

  it('does not upscale a small photo', async () => {
    const files = (await readdir(join(out, 'content'))).filter((f) => f.startsWith('small-'));
    expect(files.sort()).toEqual(EXTENSIONS.map((e) => `small-300.${e}`).sort());
    const meta = await sharp(join(out, 'content', 'small-300.jpg')).metadata();
    expect([meta.width, meta.height]).toEqual([300, 200]);
  });

  it('crops posters to 9:16 in every format', async () => {
    for (const ext of EXTENSIONS) {
      const meta = await sharp(join(out, 'posters', `clip-540.${ext}`)).metadata();
      expect([meta.width, meta.height]).toEqual([540, 960]);
    }
    expect(await readdir(join(out, 'posters'))).not.toContain('clip-720.jpg');
  });

  it('crops covers to a square', async () => {
    const meta = await sharp(join(out, 'covers', 'single-320.webp')).metadata();
    expect([meta.width, meta.height]).toEqual([320, 320]);
  });

  it('applies the EXIF orientation before stripping it', async () => {
    const meta = await sharp(join(out, 'content', 'rotated-400.jpg')).metadata();
    expect([meta.width, meta.height]).toEqual([400, 800]);
  });
});

describe('privacy', () => {
  it('the fixture really carries EXIF/GPS (guards the test itself)', async () => {
    const meta = await sharp(join(FIXTURES, 'content', 'beach-gps.jpg')).metadata();
    expect(meta.exif).toBeDefined();
  });

  it('removes EXIF/GPS from every output variant', async () => {
    const files = (await readdir(join(out, 'content'))).filter((f) => f.startsWith('beach-gps-'));
    expect(files).toHaveLength(15);
    for (const file of files) {
      const meta = await sharp(join(out, 'content', file)).metadata();
      expect(meta.exif, file).toBeUndefined();
      expect(meta.xmp, file).toBeUndefined();
    }
  });
});

describe('manifest.json', () => {
  it('is written per category with dimensions and formats', async () => {
    const manifest = await readManifest('content');
    expect(manifest.version).toBe(1);
    expect(manifest.category).toBe('content');
    expect(manifest.images.map((i) => i.slug)).toEqual(['beach-gps', 'rotated', 'small']);
    const beach = manifest.images[0];
    expect(beach.formats).toEqual(EXTENSIONS);
    expect(beach.variants[0]).toEqual({ width: 480, height: 288 });
    expect(beach.variants.at(-1)).toEqual({ width: 1920, height: 1152 });
  });

  it('records the profile and real dimensions of the files', async () => {
    const poster = (await readManifest('posters')).images[0];
    expect(poster.profile).toBe('poster');
    expect(poster.variants).toEqual([
      { width: 360, height: 640 },
      { width: 540, height: 960 },
    ]);
  });

  it('lists every category processed', () => {
    expect(manifests.map((m) => m.category)).toEqual(['content', 'covers', 'hero', 'posters']);
  });
});

describe('command line', () => {
  it('processes only the requested category', async () => {
    const only = join(tmp, 'only');
    const result = await main(['--src', FIXTURES, '--out', only, '--category', 'covers'], () => {});
    expect(result).toHaveLength(1);
    expect(await readdir(only)).toEqual(['covers']);
  });

  it('fails when the source folder does not exist', async () => {
    await expect(main(['--src', join(tmp, 'missing'), '--out', out], () => {})).rejects.toThrow(/Source folder not found/);
  });

  it('fails for an unknown category', async () => {
    await expect(main(['--src', FIXTURES, '--out', out, '--category', 'nope'], () => {})).rejects.toThrow(/Category not found/);
  });

  it('rejects unknown arguments', async () => {
    await expect(main(['--bogus', 'x'], () => {})).rejects.toThrow(/Invalid argument/);
  });

  it('fails on duplicate slugs and on corrupt files, naming the file', async () => {
    const src = join(tmp, 'bad-src');
    await mkdir(join(src, 'content'), { recursive: true });
    await cp(join(FIXTURES, 'content', 'small.jpg'), join(src, 'content', 'Small Photo.jpg'));
    await cp(join(FIXTURES, 'content', 'small.jpg'), join(src, 'content', 'small-photo.png'));
    await expect(optimizeCategory(src, join(tmp, 'bad-out'), 'content')).rejects.toThrow(/Duplicate slug/);

    const corrupt = join(tmp, 'corrupt-src');
    await mkdir(join(corrupt, 'content'), { recursive: true });
    await writeFile(join(corrupt, 'content', 'broken.jpg'), 'not an image');
    await expect(optimizeCategory(corrupt, join(tmp, 'corrupt-out'), 'content')).rejects.toThrow(/content\/broken\.jpg/);
  });
});
