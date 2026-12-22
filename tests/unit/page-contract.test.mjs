// Contrato de SEO técnico e de busca por IA lido direto do HTML de cada página (sem executar JavaScript).
// Title, description, canonical, Open Graph e um h1 por página já são cobertos por seo-head.test.mjs.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const site = JSON.parse(read('data/site.json'));
const origin = site.url.replace(/\/$/, '');
const paths = Object.keys(site.pages);
const pages = paths.map((path) => {
  const html = read(path);
  // runScripts desligado: é o que um robô sem JavaScript enxerga.
  return [path, new JSDOM(html).window.document];
});
// Sem autorização de imagem (PC-24) a pasta de fotos não é versionada; num clone limpo ela não existe.
const hasPhotos = existsSync(join(root, 'images/photos'));
const edition = existsSync(join(root, 'data/edition.json')) ? JSON.parse(read('data/edition.json')) : {};

const jsonLdOf = (doc) => [...doc.querySelectorAll('script[type="application/ld+json"]')]
  .map((node) => JSON.parse(node.textContent));
const typesOf = (node) => [].concat(node?.['@type'] ?? []);

/** Percorre o JSON inteiro e devolve todo objeto aninhado. */
function* walk(node) {
  if (Array.isArray(node)) {
    for (const item of node) yield* walk(item);
  } else if (node && typeof node === 'object') {
    yield node;
    for (const value of Object.values(node)) yield* walk(value);
  }
}

const pendingFounders = paths.some((path) => read(path).includes('data-pending="PC-14"'));

describe.each(pages)('JSON-LD of %s', (path, doc) => {
  const blocks = jsonLdOf(doc);
  const nodes = blocks.flatMap((block) => [...walk(block)]);

  it('is valid JSON with the schema.org context in every block', () => {
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) expect(block['@context']).toBe('https://schema.org');
  });

  it('declares the Organization with the official social networks as sameAs', () => {
    const organization = blocks.find((block) => typesOf(block).includes('Organization'));
    expect(organization?.name).toBe(site.name);
    expect(organization.url).toBe(`${origin}/`);
    expect(organization.sameAs).toEqual(site.social.map((network) => network.url));
  });

  it('uses only absolute URLs on the site host for its own pages', () => {
    for (const node of nodes) {
      if (typeof node.url === 'string' && node.url.startsWith(origin)) expect(node.url).toMatch(/^https:\/\//);
      expect(JSON.stringify(node.url ?? '')).not.toMatch(/^"(\/|\.)/);
    }
  });

  it('has no Event without a confirmed date: every Event carries a start date, and an undated edition has none in the future', () => {
    const events = nodes.filter((node) => typesOf(node).includes('Event'));
    for (const event of events) {
      expect(event.startDate, `Event "${event.name}" sem startDate`).toBeTruthy();
      if (!edition.startDate) expect(new Date(event.startDate).getTime()).toBeLessThan(Date.now());
    }
  });

  it('has no Person or founder while PC-14 is pending', () => {
    if (!pendingFounders) return;
    expect(nodes.filter((node) => typesOf(node).includes('Person'))).toEqual([]);
    expect(nodes.filter((node) => 'founder' in node || 'founders' in node)).toEqual([]);
  });

  it('keeps FAQPage questions visible in the page text', () => {
    const faq = blocks.find((block) => typesOf(block).includes('FAQPage'));
    if (!faq) return;
    const text = doc.body.textContent.replace(/\s+/g, ' ');
    for (const question of faq.mainEntity) expect(text).toContain(question.name);
  });
});

describe('JSON-LD coherence between pages', () => {
  it('repeats the same Organization on every page', () => {
    const organizations = pages.map(([, doc]) => jsonLdOf(doc).find((block) => typesOf(block).includes('Organization')));
    for (const organization of organizations) expect(organization).toEqual(organizations[0]);
  });
});

describe.each(pages)('links and images of %s', (path, doc) => {
  it('points every internal link to a file or folder that exists', () => {
    const base = new URL(path.replace(/index\.html$/, ''), `${origin}/`);
    for (const anchor of doc.querySelectorAll('a[href]')) {
      const href = anchor.getAttribute('href');
      if (/^(mailto:|tel:|https?:|#|javascript:)/.test(href)) continue;
      const url = new URL(href, base);
      const target = decodeURIComponent(url.pathname).replace(/^\//, '');
      const file = target === '' || target.endsWith('/') ? `${target}index.html` : target;
      expect(existsSync(join(root, file)), `${path}: link quebrado ${href}`).toBe(true);
      if (url.hash.length > 1 && file.endsWith('.html')) {
        const targetDoc = pages.find(([candidate]) => candidate === file)?.[1] ?? doc;
        expect(targetDoc.getElementById(url.hash.slice(1)), `${path}: âncora ${href}`).not.toBeNull();
      }
    }
  });

  it('points every same-page anchor to an existing id', () => {
    for (const anchor of doc.querySelectorAll('a[href^="#"]')) {
      const id = anchor.getAttribute('href').slice(1);
      if (id) expect(doc.getElementById(id), `${path}: âncora #${id}`).not.toBeNull();
    }
  });

  it('opens external links in a new tab only with rel="noopener"', () => {
    for (const anchor of doc.querySelectorAll('a[target="_blank"]')) {
      expect(anchor.getAttribute('rel') ?? '', `${path}: ${anchor.href}`).toMatch(/\bnoopener\b/);
    }
  });

  it('gives every image an alt attribute, width and height', () => {
    for (const image of doc.querySelectorAll('img')) {
      const label = `${path}: ${image.getAttribute('src')}`;
      expect(image.hasAttribute('alt'), label).toBe(true);
      expect(image.getAttribute('width') ?? '', label).toMatch(/^\d+$/);
      expect(image.getAttribute('height') ?? '', label).toMatch(/^\d+$/);
    }
  });

  it('serves every local image from an existing file', () => {
    for (const image of doc.querySelectorAll('img[src], source[srcset]')) {
      const source = image.getAttribute('src') ?? image.getAttribute('srcset');
      if (source.startsWith('data:')) continue;
      const refs = source.split(',').map((item) => item.trim().split(/\s+/)[0]);
      for (const ref of refs) {
        if (/^(https?:|data:)/.test(ref)) continue;
        // Fotos sem autorização (PC-24) ficam fora do git; o check:release barra qualquer referência a elas.
        if (!hasPhotos && /(^|\/)images\/photos\//.test(ref)) continue;
        const file = join(root, dirname(path), decodeURIComponent(ref));
        expect(existsSync(file), `${path}: imagem ausente ${ref}`).toBe(true);
      }
    }
  });
});

describe.each(pages)('content without JavaScript in %s', (path, doc) => {
  const noindex = site.pages[path].noindex === true;

  it('has the h1 and the main content in the HTML itself', () => {
    expect(doc.querySelector('h1').textContent.trim().length).toBeGreaterThan(2);
    const text = doc.querySelector('main').textContent.replace(/\s+/g, ' ').trim();
    expect(text.length).toBeGreaterThan(noindex ? 60 : 400);
    expect(doc.querySelectorAll('main h2').length > 0 || noindex).toBe(true);
  });

  it('does not hide the main content behind the hidden attribute or a script-rendered template', () => {
    expect(doc.querySelector('main[hidden], main > [hidden]:only-child')).toBeNull();
    expect(doc.querySelector('main template')).toBeNull();
  });

  it('keeps title, description and canonical in the served HTML (not injected by scripts)', () => {
    expect(doc.querySelector('head title')?.textContent.trim()).toBeTruthy();
    expect(doc.querySelector('head meta[name="description"]')?.content).toBeTruthy();
    expect(doc.querySelector('head link[rel="canonical"]')?.href).toMatch(new RegExp(`^${origin}/`));
  });
});
