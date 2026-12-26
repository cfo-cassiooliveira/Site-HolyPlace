// @vitest-environment node
import { cp, mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buildIco, buildManifest, encodeJpegWithin, escapeHtml, fillTemplate, ICON_ART,
  main, OG_TARGET_BYTES, OG_VARIANTS, ogFileName, parseArgs, parseTokens, renderIcon, tokenValue,
} from '../../scripts/render-og.mjs';

const REPO = join(import.meta.dirname, '..', '..');

describe('tokens', () => {
  it('lê valores e resolve var() encadeado', () => {
    const tokens = parseTokens(':root { --a: #fff; /* nota */ --b: var(--a); --c: var(--b); }');
    expect(tokens.get('--a')).toBe('#fff');
    expect(tokens.get('--c')).toBe('#fff');
  });

  it('falha com referência inexistente e com token ausente', () => {
    expect(() => parseTokens(':root { --a: var(--x); }')).toThrow('Token não resolvido');
    expect(() => tokenValue(new Map(), '--color-navy-900')).toThrow('Token ausente');
    expect(tokenValue(new Map([['--k', 'v']]), '--k')).toBe('v');
  });

  it('o tokens.css real traz as cores usadas nas artes', async () => {
    const tokens = parseTokens(await readFile(join(REPO, 'css/tokens.css'), 'utf8'));
    for (const name of ['--color-navy-900', '--color-orange-500', '--color-white']) expect(tokenValue(tokens, name)).toMatch(/^#/);
  });
});

describe('ícones', () => {
  it('desenha o ícone com fundo da marca, figura visível e cantos só quando pedidos', async () => {
    const art = await readFile(join(REPO, ICON_ART));
    const spec = { background: '#f47321', size: 64, crop: { width: 1.4, x: -0.1, y: 0.02 } };
    const pixels = async (rounded) => sharp(await renderIcon(art, { ...spec, rounded })).ensureAlpha().raw().toBuffer();
    const [square, round] = [await pixels(false), await pixels(true)];
    expect([...square.subarray(0, 4)]).toEqual([244, 115, 33, 255]);
    expect(round[3]).toBe(0);
    const colors = Array.from({ length: 64 * 64 }, (_, i) => square.subarray(i * 4, i * 4 + 3));
    expect(colors.some(([r, g, b]) => r > 240 && g > 240 && b > 240)).toBe(true);
    expect(colors.some(([r, g, b]) => r < 60 && g < 60 && b < 90)).toBe(true);
  });

  it('monta .ico com cabeçalho e entradas corretos', () => {
    const ico = buildIco([{ size: 32, png: Buffer.from('aa') }, { size: 256, png: Buffer.from('bbb') }]);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(2);
    expect(ico.readUInt8(6)).toBe(32);
    expect(ico.readUInt8(22)).toBe(0);
    expect(ico.readUInt32LE(18)).toBe(6 + 32);
    expect(ico.length).toBe(6 + 32 + 5);
  });

  it('o manifest traz 192, 512 e maskable', () => {
    const manifest = buildManifest({ themeColor: '#111', backgroundColor: '#222' });
    expect(manifest.icons.map((i) => i.sizes)).toEqual(['192x192', '512x512', '512x512']);
    expect(manifest.icons[2].purpose).toBe('maskable');
    expect(manifest.theme_color).toBe('#111');
  });
});

describe('modelo e imagem', () => {
  it('preenche campos com escape e deixa passar _html', () => {
    const html = fillTemplate('{{a}}|{{x_html}}', { a: '<b>"', x_html: '<i>' });
    expect(html).toBe('&lt;b&gt;&quot;|<i>');
    expect(() => fillTemplate('{{faltando}}', {})).toThrow('sem valor');
    expect(escapeHtml(`&'`)).toBe('&amp;&#39;');
  });

  it('nomes de arquivo são versionados', () => {
    expect(ogFileName('default', 2)).toBe('og-default-v2.jpg');
    expect(ogFileName('event-soon', 1, true)).toBe('og-event-soon-photo-v1.jpg');
  });

  it('comprime abaixo do limite e falha se for impossível', async () => {
    const noise = await sharp({ create: { width: 600, height: 315, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).png().toBuffer();
    expect((await encodeJpegWithin(noise, 120 * 1024)).length).toBeLessThanOrEqual(120 * 1024);
    await expect(encodeJpegWithin(noise, 10)).rejects.toThrow('Não foi possível');
  });

  it('os textos das artes não citam a Yamaha nem missionários', () => {
    expect(JSON.stringify(OG_VARIANTS).toLowerCase()).not.toMatch(/yamaha|mission[aá]rio/);
  });
});

describe('argumentos', () => {
  it('usa padrões e aceita todas as opções', () => {
    expect(parseArgs([])).toMatchObject({ only: 'all', version: 2, photo: null });
    expect(parseArgs(['--only', 'og', '--version', '3', '--photo', 'f.jpg', '--root', 'x'])).toEqual({ only: 'og', version: 3, photo: 'f.jpg', root: 'x' });
  });

  it('rejeita argumentos inválidos', () => {
    expect(() => parseArgs(['--x'])).toThrow('desconhecido');
    expect(() => parseArgs(['--only'])).toThrow('Falta o valor');
    expect(() => parseArgs(['--only', 'zzz'])).toThrow('--only');
    expect(() => parseArgs(['--version', '0'])).toThrow('--version');
  });
});

describe('geração completa (Chromium real)', () => {
  let root;
  let logged;
  let written;

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'hp-og-'));
    await mkdir(join(root, 'css'));
    await cp(join(REPO, 'css', 'tokens.css'), join(root, 'css', 'tokens.css'));
    await cp(join(REPO, 'fonts'), join(root, 'fonts'), { recursive: true });
    await cp(join(REPO, 'og-templates'), join(root, 'og-templates'), { recursive: true });
    await cp(join(REPO, 'images', 'brand'), join(root, 'images', 'brand'), { recursive: true });
    await sharp({ create: { width: 1920, height: 1080, channels: 3, background: '#335577' } }).jpeg().toFile(join(root, 'foto.jpg'));
    logged = [];
    written = await main(['--root', root, '--version', '7', '--photo', 'foto.jpg'], (line) => logged.push(line));
  }, 180_000);

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('gera as artes 1200×630 JPG abaixo da meta, com e sem foto', async () => {
    for (const variant of Object.keys(OG_VARIANTS)) {
      for (const rel of [`images/og/${ogFileName(variant, 7)}`, `images/photos/og/${ogFileName(variant, 7, true)}`]) {
        const buffer = await readFile(join(root, rel));
        const meta = await sharp(buffer).metadata();
        expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1200, 630]);
        expect(buffer.length).toBeLessThanOrEqual(OG_TARGET_BYTES);
        expect(written).toContain(rel);
      }
    }
    expect(logged).toEqual(written);
  });

  it('não deixa arquivo temporário e a arte padrão não usa foto', async () => {
    expect((await readdir(join(root, 'og-templates'))).filter((f) => f.startsWith('.render'))).toEqual([]);
    const brandOnly = await sharp(join(root, 'images/og', ogFileName('default', 7))).stats();
    const withPhoto = await sharp(join(root, 'images/photos/og', ogFileName('default', 7, true))).stats();
    expect(brandOnly.channels[2].mean).not.toBeCloseTo(withPhoto.channels[2].mean, 0);
  });

  it('gera ícones, .ico e manifest coerentes', async () => {
    for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) {
      const meta = await sharp(join(root, 'favicons', file)).metadata();
      expect([meta.width, meta.height]).toEqual([size, size]);
    }
    expect((await readFile(join(root, 'favicons/favicon.ico'))).readUInt16LE(4)).toBe(3);
    const manifest = JSON.parse(await readFile(join(root, 'site.webmanifest'), 'utf8'));
    expect(manifest.icons).toHaveLength(3);
    expect(manifest.theme_color).toBe(parseTokens(await readFile(join(REPO, 'css/tokens.css'), 'utf8')).get('--color-navy-900'));
  });
});
