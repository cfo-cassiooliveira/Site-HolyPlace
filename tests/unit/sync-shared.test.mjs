import { cpSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyRegions, buildSitemap, escapeHtml, main, render, serializeJson, sync } from '../../scripts/sync-shared.mjs';

const FIXTURE = resolve(import.meta.dirname, '../fixtures/sync');
let root;

const read = (path) => readFileSync(join(root, path), 'utf8');
const quiet = () => ({ log: vi.fn(), error: vi.fn() });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'sync-'));
  cpSync(FIXTURE, root, { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('render', () => {
  it('replaces {{key}} with nested values escaped for HTML', () => {
    const out = render('<p>{{a.b}}</p>', { a: { b: '<b>"x" & \'y\'</b>' } });
    expect(out).toBe('<p>&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;</p>');
  });

  it('filters lists by field and exposes item fields', () => {
    const ctx = { list: [{ n: 'a', tier: 'p' }, { n: 'b', tier: 's' }, { n: 'c', tier: 'p' }] };
    expect(render('{{#each list where="tier:p"}}[{{n}}]{{/each}}', ctx)).toBe('[a][c]');
  });

  it('fails with a clear message for unknown keys and non-lists', () => {
    expect(() => render('{{x.y}}', { x: {} }, 'file.html')).toThrow('Unknown key "x.y" in file.html');
    expect(() => render('{{#each x where="a:b"}}{{/each}}', { x: 1 })).toThrow('is not a list');
    expect(() => render('{{x.y}}', { x: null })).toThrow('Unknown key');
  });

  it('serializes JSON so </script> cannot close the block', () => {
    const out = render('{{json v}}', { v: { d: '</script><!-- & \u2028' } });
    expect(out).not.toContain('</script>');
    expect(JSON.parse(out).d).toBe('</script><!-- & \u2028');
    expect(serializeJson('\u2029')).toContain('\\u2029');
  });

  it('escapeHtml stringifies non-string values', () => {
    expect(escapeHtml(5)).toBe('5');
  });
});

describe('regions', () => {
  const partial = () => 'X={{v}}';
  const apply = (html) => applyRegions(html, 'p.html', { v: 1 }, partial);

  it('replaces only the region content and is idempotent', () => {
    const once = apply('a<!-- shared:foo -->old<!-- /shared:foo -->b');
    expect(once).toBe('a<!-- shared:foo -->\nX=1\n<!-- /shared:foo -->b');
    expect(apply(once)).toBe(once);
  });

  it('rejects duplicate regions', () => {
    const block = '<!-- shared:foo --><!-- /shared:foo -->';
    expect(() => apply(block + block)).toThrow('Duplicate region "foo" in p.html');
  });

  it('rejects missing or misplaced markers', () => {
    expect(() => apply('<!-- shared:foo -->')).toThrow('missing its closing marker');
    expect(() => apply('<!-- /shared:foo -->')).toThrow('missing its opening marker');
    expect(() => apply('<!-- /shared:foo --><!-- shared:foo -->')).toThrow('closed before it is opened');
  });
});

describe('sitemap', () => {
  it('lists indexable pages with clean URLs and omits noindex pages', () => {
    const xml = buildSitemap({
      url: 'https://example.test/',
      pages: {
        'index.html': { lastmod: '2026-12-22' },
        'about/index.html': {},
        'x.html': {},
        '404.html': { noindex: true },
      },
    });
    expect(xml).toContain('<loc>https://example.test/</loc>\n    <lastmod>2026-12-22</lastmod>');
    expect(xml).toContain('<loc>https://example.test/about/</loc>');
    expect(xml).toContain('<loc>https://example.test/x.html</loc>');
    expect(xml).not.toContain('404');
  });
});

describe('sync over the fixtures', () => {
  it('writes regions, JSON-LD and sitemap, leaving pages without regions alone', () => {
    const changed = sync({ root });
    expect(changed.sort()).toEqual(['about/index.html', 'index.html', 'sitemap.xml']);
    const home = read('index.html');
    expect(home).toContain('Missão &lt;Teste&gt; &amp; Cia - Início');
    expect(home).toContain('<a href="https://example.test/ig?a=1&amp;b=2">Instagram</a>');
    expect(home).toContain('TikTok');
    expect(home).not.toContain('Spotify');
    expect(home).not.toContain('</script><script>alert');
    expect(home).toContain('conteúdo livre');
    expect(read('about/index.html')).toContain('Sobre');
    expect(read('404.html')).toContain('sem regiões');
    expect(read('sitemap.xml')).toContain('https://example.test/about/');
  });

  it('does not rewrite files that are already up to date', () => {
    sync({ root });
    const old = new Date('2020-01-01');
    for (const f of ['index.html', 'about/index.html', 'sitemap.xml']) utimesSync(join(root, f), old, old);
    expect(sync({ root })).toEqual([]);
    expect(statSync(join(root, 'index.html')).mtime).toEqual(old);
  });

  it('--check reports divergence without writing, then passes after sync', () => {
    const log = quiet();
    const before = read('index.html');
    expect(main(['--check', '--root', root], log)).toBe(1);
    expect(log.error.mock.calls[0][0]).toContain('index.html');
    expect(read('index.html')).toBe(before);

    expect(main(['--root', root], log)).toBe(0);
    expect(main(['--check', '--root', root], log)).toBe(0);

    writeFileSync(join(root, 'index.html'), read('index.html').replace('Instagram', 'Editado'));
    expect(main(['--check', '--root', root], log)).toBe(1);
  });

  it('fails clearly on a missing partial, invalid JSON and missing site.json', () => {
    writeFileSync(join(root, 'about/index.html'), '<!-- shared:nope --><!-- /shared:nope -->');
    expect(() => sync({ root })).toThrow('Partial not found: partials/nope.html');
    writeFileSync(join(root, 'data/site.json'), '{ bad');
    expect(() => sync({ root })).toThrow('Invalid JSON in');
    rmSync(join(root, 'data/site.json'));
    expect(() => sync({ root })).toThrow('Required data file not found');
  });

  it('exposes edition data when data/edition.json exists', () => {
    writeFileSync(join(root, 'data/edition.json'), '{"next":{"name":"6ª edição"}}');
    writeFileSync(join(root, 'partials/footer.html'), '<p>{{edition.next.name}}</p>');
    sync({ root });
    expect(read('index.html')).toContain('<p>6ª edição</p>');
  });
});

describe('hardening', () => {
  const setSite = (patch) => writeFileSync(join(root, 'data/site.json'), JSON.stringify({ ...JSON.parse(read('data/site.json')), ...patch }));
  const setEdition = (data) => writeFileSync(join(root, 'data/edition.json'), JSON.stringify(data));

  it('renders interpolated data literally, without re-reading {{x}} inside it', () => {
    const ctx = { secret: 'S', list: [{ n: 'Fé {{secret}}', t: 'a' }] };
    expect(render('{{#each list where="t:a"}}{{n}}{{/each}}|{{secret}}', ctx)).toBe('Fé {{secret}}|S');
  });

  it('ignores inherited keys and rejects non-text values with the key and place', () => {
    expect(() => render('{{x.constructor}}', { x: {} }, 'p.html')).toThrow('Unknown key "x.constructor" in p.html');
    expect(() => render('{{x}}', { x: null }, 'p.html')).toThrow('Key "x" in p.html must be a string');
    expect(() => render('{{x}}', { x: [1] })).toThrow('must be a string');
    expect(() => render('{{x}}', { x: {} })).toThrow('must be a string');
    expect(render('{{n}}-{{b}}', { n: 2, b: false })).toBe('2-false');
  });

  it('rejects undefined in json mode and nested or stray each blocks', () => {
    expect(() => render('{{json x}}', { x: undefined }, 'p.html')).toThrow('Key "x" in p.html is undefined');
    const nested = '{{#each a where="k:1"}}{{#each b where="k:1"}}x{{/each}}{{/each}}';
    expect(() => render(nested, { a: [], b: [] })).toThrow('nested');
    expect(() => render('{{/each}}', {})).toThrow('Malformed');
  });

  it('rejects non-https URLs in site.json at the edge', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'http://example.test', '//example.test', 'java\tscript:x']) {
      setSite({ url: bad });
      expect(() => sync({ root }), bad).toThrow(/Invalid URL in data\/site.json/);
    }
    setSite({ url: 'https://example.test', org: { sameAs: ['https://a.test', 'http://b.test'] } });
    expect(() => sync({ root })).toThrow('org.sameAs[1]');
    setSite({ org: { url: 'https://a.test' }, nav: [{ href: 'mailto:a@b.test' }, { href: 'tel:+5511' }, { href: '/about/' }, { href: '#x' }] });
    expect(() => sync({ root })).not.toThrow();
    setSite({ nav: [{ href: 'javascript:x' }] });
    expect(() => sync({ root })).toThrow('must use https, mailto or tel');
    setSite({ nav: [], org: { url: 'mailto:a@b.test' } });
    expect(() => sync({ root })).toThrow('"url" must use https');
    setSite({ org: { url: 5 } });
    expect(() => sync({ root })).toThrow('must be a string');
  });

  it('validates edition.json dates in sync and --check', () => {
    const ok = { startDate: '2027-03-20T19:00:00-03:00', endDate: '2027-03-22T22:00:00-03:00' };
    setEdition({ next: ok });
    expect(() => sync({ root })).not.toThrow();
    setEdition({ soon: true });
    expect(() => sync({ root })).not.toThrow();
    const cases = [
      [{ startDate: ok.startDate }, 'Missing endDate'],
      [{ startDate: '2027-03-20', endDate: ok.endDate }, 'Invalid startDate'],
      [{ startDate: ok.startDate, endDate: '2027-03-22T22:00:00' }, 'Invalid endDate'],
      [{ startDate: ok.endDate, endDate: ok.startDate }, 'before startDate'],
      [{ startDate: '2027-13-40T10:00:00-03:00', endDate: ok.endDate }, 'Invalid startDate'],
    ];
    for (const [edition, message] of cases) {
      setEdition(edition);
      expect(() => sync({ root }), message).toThrow(message);
      expect(() => main(['--check', '--root', root], quiet())).toThrow(message);
    }
    setEdition({ next: { startDate: ok.startDate } });
    expect(() => sync({ root })).toThrow('edition.next');
  });

  it('validates lastmod and the --root argument', () => {
    setSite({ pages: { 'index.html': { lastmod: '2026-02-31' } } });
    expect(() => sync({ root })).toThrow('Invalid lastmod');
    expect(() => main(['--root'], quiet())).toThrow('Missing value for --root');
    expect(() => main(['--root', '--check'], quiet())).toThrow('Usage');
  });
});
