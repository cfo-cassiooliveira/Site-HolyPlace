// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkRelease } from '../../scripts/check-release.mjs';

let root;

/** Cria um arquivo (e suas pastas) dentro do site de teste. */
function write(relativePath, content) {
  const full = join(root, relativePath);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'holyplace-release-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});


describe('checkRelease', () => {
  it('releases a site without pending items', () => {
    write('index.html', '<a href="/about/">Sobre</a><a href="https://example.org/">Fora</a><a href="#topo">Topo</a><a href="mailto:a@b.c">E-mail</a>');
    write('about/index.html', '<p>Sobre</p>');
    expect(checkRelease(root)).toEqual([]);
  });

  it('blocks pending content marked with data-pending', () => {
    write('index.html', '<p data-pending="PC-01">Endereço</p>');
    expect(checkRelease(root)).toEqual(['index.html: pending content (data-pending)']);
  });

  it('blocks the reserved .invalid host, also in JSON data', () => {
    write('index.html', '<a href="https://instagram.invalid/holyplace">Instagram</a>');
    write('data/site.json', '{"url":"https://exemplo.invalid/"}');
    expect(checkRelease(root)).toEqual([
      'data/site.json: reserved .invalid host',
      'index.html: reserved .invalid host',
    ]);
  });

  it.each(['<meta name="robots" content="noindex, nofollow">', '<meta content="noindex" name="robots">'])('blocks the noindex meta %s', (tag) => {
    write('index.html', `<head>${tag}</head>`);
    expect(checkRelease(root)).toEqual(['index.html: noindex (prototype preview not indexable)']);
  });

  it('does not flag other meta tags', () => {
    write('index.html', '<meta name="description" content="sem noindex aqui"><meta name="robots" content="index, follow">');
    expect(checkRelease(root)).toEqual([]);
  });

  it.each(['TODO ajustar', 'FIXME', 'Lorem ipsum dolor'])('blocks the draft marker "%s"', (text) => {
    write('index.html', `<p>${text}</p>`);
    expect(checkRelease(root)).toEqual(['index.html: draft marker (TODO, FIXME, lorem ipsum)']);
  });

  it('blocks internal links to a missing file or folder', () => {
    write('index.html', '<a href="/missions/?x=1">Missões</a><img src="images/foto.jpg" alt=""><a href="../fora.html">Fora</a>');
    expect(checkRelease(root)).toEqual([
      'index.html: broken internal link (/missions/?x=1)',
      'index.html: broken internal link (images/foto.jpg)',
      'index.html: broken internal link (../fora.html)',
    ]);
  });

  it('accepts relative links with an anchor to an existing file', () => {
    write('about/index.html', '<a href="../images/foto.jpg#x">Foto</a>');
    write('images/foto.jpg', 'jpg');
    expect(checkRelease(root)).toEqual([]);
  });

  it('ignores docs, tests, scripts and node_modules', () => {
    write('index.html', '<p>ok</p>');
    write('docs/spec.html', '<p data-pending="PC-01">x</p>');
    write('node_modules/pkg/index.html', '<p>TODO</p>');
    write('tests/fixture.html', '<p>lorem ipsum</p>');
    expect(checkRelease(root)).toEqual([]);
  });
});

describe('checkRelease - gaps', () => {
  it('detects pending items in subfolder HTML, with the relative path', () => {
    write('index.html', '<p>ok</p>');
    write('a/b/index.html', '<p data-pending="PC-02">x</p><p>lorem ipsum</p>');
    expect(checkRelease(root)).toEqual([
      'a/b/index.html: pending content (data-pending)',
      'a/b/index.html: draft marker (TODO, FIXME, lorem ipsum)',
    ]);
  });

  it('does not confuse similar words with the markers', () => {
    write('index.html', '<p>todos os dias, mastodon, data-pendingly</p>');
    expect(checkRelease(root)).toEqual([]);
  });

  it('blocks .invalid over http and in any case, but not domains that merely contain the word', () => {
    write('index.html', '<a href="http://X.INVALID/a">a</a><a href="https://invalid.example.org/">b</a>');
    expect(checkRelease(root)).toEqual(['index.html: reserved .invalid host']);
  });

  it('ignores hidden folders and package.json', () => {
    write('.github/index.html', '<p>TODO</p>');
    write('package.json', '{"x":"TODO"}');
    write('coverage/index.html', '<p>TODO</p>');
    write('index.html', '<p>ok</p>');
    expect(checkRelease(root)).toEqual([]);
  });

  it('does not report broken links in JSON files, external links or protocol-relative links', () => {
    write('data/site.json', '{"href":"nao-existe.html"}');
    write('index.html', '<a href="//cdn.example.org/x">a</a><a href="tel:+5500000000">b</a><a href="">c</a>');
    expect(checkRelease(root)).toEqual([]);
  });
});

describe('checkRelease - link extraction and scanned files', () => {
  it('reads links written with single quotes', () => {
    write('index.html', "<a href='/nada/'>x</a>");
    expect(checkRelease(root)).toEqual(['index.html: broken internal link (/nada/)']);
  });

  it('checks every URL of a srcset, ignoring the descriptors', () => {
    write('images/a-400.jpg', 'jpg');
    write('index.html', '<img alt="" src="images/a-400.jpg" srcset="images/a-400.jpg 400w, images/a-800.jpg 800w">');
    expect(checkRelease(root)).toEqual(['index.html: broken internal link (images/a-800.jpg)']);
  });

  it('checks the poster attribute', () => {
    write('index.html', '<video poster="images/capa.jpg"></video>');
    expect(checkRelease(root)).toEqual(['index.html: broken internal link (images/capa.jpg)']);
  });

  it.each([
    '<meta property="og:image" content="/images/og/x.jpg">',
    '<meta content="/images/og/x.jpg" name="twitter:image">',
  ])('checks the share image meta tag (%s)', (meta) => {
    write('index.html', meta);
    expect(checkRelease(root)).toEqual(['index.html: broken internal link (/images/og/x.jpg)']);
  });

  it('does not check other meta tags or absolute share images', () => {
    write('index.html', '<meta name="description" content="nao-existe.html"><meta property="og:image" content="https://example.org/x.jpg">');
    expect(checkRelease(root)).toEqual([]);
  });

  it('decodes %20 before looking for the local file', () => {
    write('images/foto grande.jpg', 'jpg');
    write('index.html', '<img alt="" src="images/foto%20grande.jpg">');
    expect(checkRelease(root)).toEqual([]);
  });

  it('does not fail on invalid percent encoding', () => {
    write('index.html', '<a href="/%E0%A4%A">x</a>');
    expect(checkRelease(root)).toEqual(['index.html: broken internal link (/%E0%A4%A)']);
  });

  it('scans JS and CSS for .invalid hosts and draft markers', () => {
    write('index.html', '<p>ok</p>');
    write('js/main.js', "const url = 'https://x.invalid/';");
    write('css/base.css', '/* TODO ajustar */');
    expect(checkRelease(root)).toEqual([
      'css/base.css: draft marker (TODO, FIXME, lorem ipsum)',
      'js/main.js: reserved .invalid host',
    ]);
  });

  it('does not report links inside JS or CSS files', () => {
    write('css/base.css', 'a { background: url("nao-existe.png"); }');
    write('js/main.js', "const href = 'nao-existe.html';");
    expect(checkRelease(root)).toEqual([]);
  });
});

describe('check:release CLI', () => {
  const script = join(import.meta.dirname, '..', '..', 'scripts', 'check-release.mjs');

  it('exits 0 with the ready message, or 1 listing the pending items', () => {
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    if (result.status === 0) {
      expect(result.stdout).toContain('Release ready');
    } else {
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Release blocked');
    }
  });

  it('exits 1 when there is a pending item (script copied into a test site)', () => {
    // O CLI usa a pasta pai de scripts/ como raiz: monta um site mínimo com o script copiado.
    mkdirSync(join(root, 'scripts'), { recursive: true });
    copyFileSync(script, join(root, 'scripts', 'check-release.mjs'));
    write('index.html', '<p data-pending="PC-01">x</p>');
    const blocked = spawnSync(process.execPath, [join(root, 'scripts', 'check-release.mjs')], { encoding: 'utf8' });
    expect(blocked.status).toBe(1);
    expect(blocked.stderr).toContain('index.html: pending content (data-pending)');

    write('index.html', '<p>ok</p>');
    const released = spawnSync(process.execPath, [join(root, 'scripts', 'check-release.mjs')], { encoding: 'utf8' });
    expect(released.status).toBe(0);
    expect(released.stdout).toContain('Release ready');
  });
});

describe('checkRelease - unauthorized photos', () => {
  const blocked = 'unauthorized photo (images/photos, PC-24)';

  it.each([
    ['src', '<img src="images/photos/home/a.jpg" alt="">'],
    ['srcset', '<img srcset="images/photos/home/a.avif 640w, images/photos/home/b.avif 1280w" alt="">'],
    ['og:image', '<meta property="og:image" content="https://exemplo.org/images/photos/og/og-home.jpg">'],
  ])('blocks a reference to images/photos in %s even when the file exists', (_name, html) => {
    write('index.html', html);
    write('images/photos/home/a.jpg', 'jpg');
    write('images/photos/home/a.avif', 'x');
    write('images/photos/home/b.avif', 'x');
    expect(checkRelease(root)).toContain(`index.html: ${blocked}`);
  });

  it('blocks a reference to images/photos in site.json', () => {
    write('index.html', '<p>ok</p>');
    write('data/site.json', '{"ogImage":"images/photos/og/og-home.jpg"}');
    expect(checkRelease(root)).toEqual([`data/site.json: ${blocked}`]);
  });

  it('accepts images from other folders', () => {
    write('index.html', '<img src="images/og/home.jpg" alt="">');
    write('images/og/home.jpg', 'jpg');
    expect(checkRelease(root)).toEqual([]);
  });
});
