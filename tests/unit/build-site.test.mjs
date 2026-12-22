// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PUBLIC_ENTRIES, buildSite, extractReferences, findMissingReferences, listFiles } from '../../scripts/build-site.mjs';

const repoRoot = resolve(import.meta.dirname, '../..');
let work;

/** Cria um arquivo (e suas pastas) em um diretório. */
function write(base, relativePath, content = 'x') {
  const full = join(base, relativePath);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content);
}

/** Site mínimo com todas as entradas públicas, mais arquivos que nunca podem ir ao ar. */
function makeSite(base) {
  for (const entry of PUBLIC_ENTRIES) {
    if (entry.includes('.')) write(base, entry);
    else write(base, `${entry}/index.html`, '<p>ok</p>');
  }
  for (const secret of ['server.js', 'package.json', 'tests/a.test.mjs', 'scripts/build-site.mjs', 'docs/INDEX.md', 'data/site.json', 'partials/header.html', 'og-templates/x.html', 'assets-src/foto.jpg', 'node_modules/x/index.js', '.env', 'CLAUDE.md']) {
    write(base, secret, 'segredo');
  }
}

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'holyplace-build-'));
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

describe('buildSite', () => {
  it('copies only the explicit public list', () => {
    const root = join(work, 'src');
    const out = join(work, 'out');
    makeSite(root);
    const files = buildSite(root, out);
    const topLevel = new Set(files.map((file) => file.split('/')[0]));
    expect([...topLevel].sort()).toEqual([...PUBLIC_ENTRIES].sort());
    for (const forbidden of ['server.js', 'package.json', 'tests', 'scripts', 'docs', 'data', 'partials', 'og-templates', 'assets-src', 'node_modules', '.env', 'CLAUDE.md']) {
      expect(topLevel.has(forbidden)).toBe(false);
    }
  });

  it('recreates the output folder from scratch', () => {
    const root = join(work, 'src');
    const out = join(work, 'out');
    makeSite(root);
    write(out, 'velho.html');
    expect(buildSite(root, out)).not.toContain('velho.html');
  });

  it('fails naming the missing public entry', () => {
    const root = join(work, 'src');
    makeSite(root);
    rmSync(join(root, 'robots.txt'));
    expect(() => buildSite(root, join(work, 'out'))).toThrow('robots.txt');
  });
});

describe('extractReferences', () => {
  it('reads href, src, srcset, poster and og:image from HTML', () => {
    const html = '<a href="/about/">a</a><img src="i.png" srcset="a.webp 1x, b.webp 2x"><video poster="p.jpg"></video><meta property="og:image" content="https://holyplace.com.br/images/og.jpg"><meta name="description" content="nao">';
    expect(extractReferences('index.html', html)).toEqual(['/about/', 'i.png', 'p.jpg', 'a.webp', 'b.webp', 'https://holyplace.com.br/images/og.jpg']);
  });

  it('reads url() in CSS, relative imports in JS and icons in the manifest', () => {
    expect(extractReferences('css/a.css', 'a{src:url("../fonts/f.woff2")} b{background:url(x.svg)}')).toEqual(['../fonts/f.woff2', 'x.svg']);
    expect(extractReferences('js/a.js', "import { x } from './m.js'; const y = import('../z.js'); import 'bootstrap';")).toEqual(['./m.js', '../z.js']);
    expect(extractReferences('site.webmanifest', '{"start_url":"/","icons":[{"src":"/favicons/icon-192.png"}]}')).toEqual(['/', '/favicons/icon-192.png']);
    expect(extractReferences('robots.txt', 'href="x"')).toEqual([]);
  });
});

describe('findMissingReferences', () => {
  it('accepts references that exist, including folders, queries, anchors and the own origin', () => {
    write(work, 'index.html', '<a href="about/">a</a><a href="#top">t</a><img src="images/a.png?v=1"><meta property="og:image" content="https://holyplace.com.br/images/a.png"><a href="https://exemplo.org/x">e</a><a href="mailto:a@b.c">m</a>');
    write(work, 'about/index.html', '<link href="/css/a.css">');
    write(work, 'css/a.css', 'a{background:url(../images/a.png)}');
    write(work, 'images/a.png');
    expect(findMissingReferences(work)).toEqual([]);
  });

  it('reports missing files, also in CSS and JS, and tolerates invalid percent encoding', () => {
    write(work, 'index.html', '<img src="images/falta.png"><a href="%E0%A4%A">x</a>');
    write(work, 'css/a.css', 'a{src:url(../fonts/falta.woff2)}');
    write(work, 'js/a.js', "import './falta.js';");
    expect(findMissingReferences(work).sort()).toEqual([
      'css/a.css: missing ../fonts/falta.woff2',
      'index.html: missing %E0%A4%A',
      'index.html: missing images/falta.png',
      'js/a.js: missing ./falta.js',
    ]);
  });

  it('reports an og:image of the own origin that is not in the output', () => {
    write(work, 'index.html', '<meta property="og:image" content="https://holyplace.com.br/images/og/sumiu.jpg">');
    expect(findMissingReferences(work)).toEqual(['index.html: missing https://holyplace.com.br/images/og/sumiu.jpg']);
  });
});

describe('real site', () => {
  let out;

  beforeAll(() => {
    out = mkdtempSync(join(tmpdir(), 'holyplace-real-'));
    buildSite(repoRoot, out);
  });

  afterAll(() => {
    rmSync(out, { recursive: true, force: true });
  });

  it('has every page, css, js, image, font and icon it references inside the artifact', () => {
    expect(findMissingReferences(out)).toEqual([]);
  });

  it('ships the og:image files that the pages point to', () => {
    const files = new Set(listFiles(out));
    for (const page of ['index.html', 'about/index.html', 'missions/index.html', 'gallery/index.html', 'support/index.html', 'privacy/index.html', '404.html']) {
      const image = /property="og:image" content="https:\/\/holyplace\.com\.br\/([^"]+)"/.exec(readFileSync(join(out, page), 'utf8'));
      expect(image, page).not.toBeNull();
      expect(files.has(image[1]), `${page}: ${image[1]}`).toBe(true);
    }
  });

  it('ships no development files', () => {
    const files = listFiles(out);
    expect(files.filter((file) => /(^|\/)(package(-lock)?\.json|server\.js|CLAUDE\.md|\.env.*)$/.test(file))).toEqual([]);
    expect(files.filter((file) => /^(tests|scripts|docs|data|partials|og-templates|assets-src|node_modules)\//.test(file))).toEqual([]);
  });

  it('runs as CLI, honoring --out and exiting 1 on a broken site', () => {
    const cliRoot = join(work, 'cli');
    makeSite(cliRoot);
    const script = join(repoRoot, 'scripts/build-site.mjs');
    const ok = spawnSync(process.execPath, [script, '--root', cliRoot, '--out', join(work, 'cli-out')], { encoding: 'utf8' });
    expect(ok.status).toBe(0);
    expect(ok.stdout).toContain('Site built');
    write(cliRoot, 'index.html', '<img src="images/falta.png">');
    const broken = spawnSync(process.execPath, [script, '--root', cliRoot, '--out', join(work, 'cli-out')], { encoding: 'utf8' });
    expect(broken.status).toBe(1);
    expect(broken.stderr).toContain('missing images/falta.png');
  });
});
