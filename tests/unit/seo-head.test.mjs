import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const site = JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8'));
const pages = Object.keys(site.pages).map((path) => [path, new JSDOM(readFileSync(join(root, path), 'utf8')).window.document]);
const meta = (doc, selector) => doc.querySelector(selector)?.getAttribute('content') ?? '';

describe.each(pages)('head and structure of %s', (path, doc) => {
  it('has lang, a zoomable viewport, one h1 and one main', () => {
    expect(doc.documentElement.lang).toBe('pt-BR');
    expect(meta(doc, 'meta[name="viewport"]')).not.toMatch(/maximum-scale|user-scalable/);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelectorAll('main')).toHaveLength(1);
  });

  it('has a title and description in the expected size and a canonical on the pending host', () => {
    expect(doc.title.length).toBeGreaterThan(20);
    expect(doc.title.length).toBeLessThanOrEqual(62);
    const description = meta(doc, 'meta[name="description"]');
    expect(description.length).toBeGreaterThanOrEqual(90);
    expect(description.length).toBeLessThanOrEqual(165);
    expect(doc.querySelector('link[rel="canonical"]').href).toMatch(/^https:\/\/holyplace\.com\.br\//);
  });

  it('has Open Graph with an absolute image and relative icons', () => {
    expect(meta(doc, 'meta[property="og:image"]')).toMatch(/^https:\/\/holyplace\.com\.br\/images\/(photos\/)?og\/og-.+-v1\.jpg$/);
    expect(meta(doc, 'meta[property="og:url"]')).toBe(doc.querySelector('link[rel="canonical"]').href);
    expect(doc.querySelector('link[rel="icon"][href="data:,"]')).toBeNull();
    expect(doc.querySelector('link[rel="manifest"]')).not.toBeNull();
  });

  it('ships the CSP meta, the motion boot script and the module loader', () => {
    expect(meta(doc, 'meta[http-equiv="Content-Security-Policy"]')).toContain("default-src 'self'");
    expect(doc.querySelector('script[src$="js/motion-boot.js"]')).not.toBeNull();
    // O modo apresentação é script clássico no head: marca o html antes da pintura, sem flash.
    const presentation = doc.querySelector('head script[src$="js/presentation.js"]');
    expect(presentation).not.toBeNull();
    expect(presentation.hasAttribute('type')).toBe(false);
    expect(doc.querySelector('script[type="module"][src$="js/main.js"]')).not.toBeNull();
    expect(doc.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('has a skip link, header, footer and a hero marked for the page transition', () => {
    expect(doc.querySelector('a.skip-link[href="#conteudo"]')).not.toBeNull();
    expect(doc.querySelector('header.site-header')).not.toBeNull();
    expect(doc.querySelector('footer.site-footer')).not.toBeNull();
    expect(doc.querySelector('[data-vt="hero"]')).not.toBeNull();
  });
});

describe('uniqueness', () => {
  it('gives each page its own title, description and canonical', () => {
    const titles = pages.map(([, doc]) => doc.title);
    const descriptions = pages.map(([, doc]) => meta(doc, 'meta[name="description"]'));
    const canonicals = pages.map(([, doc]) => doc.querySelector('link[rel="canonical"]').href);
    for (const list of [titles, descriptions, canonicals]) expect(new Set(list).size).toBe(list.length);
  });

  it('lets the 404 stay out of the sitemap and index', () => {
    expect(site.pages['404.html'].noindex).toBe(true);
    const notFound = pages.find(([path]) => path === '404.html')[1];
    expect(meta(notFound, 'meta[name="robots"]')).toMatch(/^noindex/);
  });
});
