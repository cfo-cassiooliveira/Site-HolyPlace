import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyRegions, buildSitemap, main, render, sync } from '../../scripts/sync-shared.mjs';

const FIXTURE = resolve(import.meta.dirname, '../fixtures/sync');
let root;

const read = (path) => readFileSync(join(root, path), 'utf8');
const write = (path, content) => writeFileSync(join(root, path), content);
const setSite = (patch) => write('data/site.json', JSON.stringify({ ...JSON.parse(read('data/site.json')), ...patch }));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'sync-gaps-'));
  cpSync(FIXTURE, root, { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('malicious values in site.json', () => {
  it('escapes attribute breakouts such as "><script> in text and in href', () => {
    const payload = '"><script>alert(1)</script>';
    const html = render('<a href="{{u}}">{{u}}</a>', { u: payload });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('"><');
    expect(html).toContain('&quot;&gt;&lt;script&gt;');
  });

  it('escapes single quotes so a single-quoted attribute cannot be closed', () => {
    expect(render("<a title='{{u}}'>", { u: "' onmouseover='x" })).toBe("<a title='&#39; onmouseover=&#39;x'>");
  });

  it('keeps JSON-LD inert for </script>, <!-- and U+2028/2029, and round-trips the data', () => {
    const value = { a: '</script><script>x</script>', b: '<!-- c -->', c: 'a\u2028b\u2029c', d: '</SCRIPT>' };
    const out = render('{{json v}}', { v: value });
    expect(out).not.toMatch(/<\/?script/i);
    expect(out).not.toContain('<!--');
    expect(out).not.toContain('\u2028');
    expect(out).not.toContain('\u2029');
    expect(JSON.parse(out)).toEqual(value);
  });

  it('end to end: a hostile site.json cannot inject a second script or break the sitemap XML', () => {
    setSite({
      name: '"><script>alert(1)</script>',
      org: { name: '</script><!--', description: 'x\u2028y' },
      pages: { 'index.html': { title: 't', lastmod: '2026-12-22' }, 'about/index.html': { title: 'u' }, 'a&b/index.html': { title: 'u' } },
    });
    sync({ root });
    const home = read('index.html');
    expect(home.match(/<script/g)).toHaveLength(1); // só o bloco JSON-LD da própria região
    expect(home).not.toContain('<!--</');
    const sitemap = read('sitemap.xml');
    expect(sitemap).toContain('a&amp;b/');
  });

  it('does not let a javascript: URL from site.json become a sitemap location or a link', () => {
    // Defesa em profundidade: a fonte única só deve publicar URLs http(s); o escape HTML sozinho não barra esquemas.
    setSite({ url: 'javascript:alert(1)' });
    expect(() => sync({ root })).toThrow(/url/i);
  });

  it('does not let a javascript: social URL reach an href', () => {
    const site = JSON.parse(read('data/site.json'));
    site.social[0].url = 'javascript:alert(1)';
    write('data/site.json', JSON.stringify(site));
    expect(() => sync({ root })).toThrow(/url|javascript/i);
  });
});

describe('region and partial names', () => {
  it('never reads a partial outside partials/ for a name with ../', () => {
    write('secret.html', 'SECRET');
    write('index.html', '<!-- shared:../secret -->old<!-- /shared:../secret -->');
    sync({ root });
    expect(read('index.html')).toBe('<!-- shared:../secret -->old<!-- /shared:../secret -->');
    expect(read('index.html')).not.toContain('SECRET');
  });

  it('does not accept names with slashes or uppercase as regions', () => {
    const reader = vi.fn(() => 'X');
    const html = '<!-- shared:a/b -->o<!-- /shared:a/b --><!-- shared:Foo -->o<!-- /shared:Foo -->';
    expect(applyRegions(html, 'p.html', {}, reader)).toBe(html);
    expect(reader).not.toHaveBeenCalled();
  });

  it('an empty region is filled and an empty partial yields an empty, stable region', () => {
    const html = '<!-- shared:x --><!-- /shared:x -->';
    const empty = applyRegions(html, 'p.html', {}, () => '');
    expect(empty).toBe('<!-- shared:x -->\n\n<!-- /shared:x -->');
    expect(applyRegions(empty, 'p.html', {}, () => '')).toBe(empty);
  });

  it('a region with whitespace-only content converges after one sync', () => {
    write('index.html', '<!-- shared:footer -->   \n\n<!-- /shared:footer -->\n<!-- shared:org-jsonld --><!-- /shared:org-jsonld -->');
    sync({ root });
    expect(sync({ root })).toEqual([]);
  });
});

describe('--root', () => {
  it('fails clearly for a root that does not exist', () => {
    expect(() => sync({ root: join(root, 'missing') })).toThrow(/Required data file not found/);
    expect(() => main(['--root', join(root, 'missing')], { log: vi.fn(), error: vi.fn() })).toThrow();
  });

  it('does not create files in a missing root', () => {
    const missing = join(root, 'ghost');
    expect(() => sync({ root: missing })).toThrow();
    expect(existsSync(missing)).toBe(false);
  });

  it('ignores HTML inside skipped folders such as node_modules and docs', () => {
    for (const dir of ['node_modules/pkg', 'docs']) {
      mkdirSync(join(root, dir), { recursive: true });
      write(`${dir}/x.html`, '<!-- shared:footer --><!-- /shared:footer -->');
    }
    expect(sync({ root }).sort()).toEqual(['about/index.html', 'index.html', 'sitemap.xml']);
    expect(read('docs/x.html')).toBe('<!-- shared:footer --><!-- /shared:footer -->');
  });
});

describe('CRLF files', () => {
  const toCrlf = (text) => text.replace(/\r?\n/g, '\r\n');

  it('keeps a CRLF page consistently CRLF after sync (no mixed line endings)', () => {
    write('index.html', toCrlf(read('index.html')));
    sync({ root });
    const out = read('index.html');
    expect(out.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/); // nenhum \n solto
  });

  it('--check does not flag a page that is in sync except for CRLF line endings (Windows autocrlf checkout)', () => {
    sync({ root });
    for (const file of ['index.html', 'about/index.html', 'sitemap.xml']) write(file, toCrlf(read(file)));
    const log = { log: vi.fn(), error: vi.fn() };
    expect(main(['--check', '--root', root], log)).toBe(0);
  });

  it('--check is idempotent for a CRLF page after sync: no false positive', () => {
    write('index.html', toCrlf(read('index.html')));
    sync({ root });
    const log = { log: vi.fn(), error: vi.fn() };
    expect(main(['--check', '--root', root], log)).toBe(0);
  });

  it('a CRLF partial does not produce mixed line endings in an LF page', () => {
    write('partials/footer.html', toCrlf(read('partials/footer.html')));
    sync({ root });
    expect(read('index.html')).not.toContain('\r');
  });
});

describe('sitemap', () => {
  it('escapes XML-special characters in loc and lastmod', () => {
    const xml = buildSitemap({ url: 'https://e.test/', pages: { 'a&b/index.html': { lastmod: '<1>' } } });
    expect(xml).toContain('<loc>https://e.test/a&amp;b/</loc>');
    expect(xml).toContain('<lastmod>&lt;1&gt;</lastmod>');
  });
});
