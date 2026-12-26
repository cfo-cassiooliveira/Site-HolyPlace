import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { render, sync } from '../../scripts/sync-shared.mjs';

const root = resolve(import.meta.dirname, '../..');
const site = JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8'));
const html = (path) => readFileSync(join(root, path), 'utf8');

describe('shared regions', () => {
  it('are in sync with data/ and partials/', () => {
    expect(sync({ root, check: true })).toEqual([]);
  });
});

describe('aria-current in lists', () => {
  const list = { page: { nav: 'about' }, items: [{ id: 'home', label: 'A' }, { id: 'about', label: 'B' }] };
  it('marks only the item whose id is the page nav id', () => {
    const out = render('{{#each items where="id:home"}}[{{label}}={{ariaCurrent}}]{{/each}}{{#each items where="id:about"}}[{{label}}={{ariaCurrent}}]{{/each}}', list);
    expect(out).toBe('[A=false][B=page]');
  });

  it('marks the right link on each page', () => {
    expect(html('about/index.html')).toMatch(/href="\.\.\/about\/" aria-current="page"/);
    expect(html('about/index.html')).toMatch(/href="\.\.\/missions\/" aria-current="false"/);
    expect(html('index.html')).toMatch(/href="\.\/" aria-current="page"/);
  });
});

describe('social links (single source)', () => {
  const urls = site.social.map((network) => network.url);
  it('has the six official networks, three primary then three secondary', () => {
    expect(site.social.map((n) => n.id)).toEqual(['instagram', 'tiktok', 'youtube', 'spotify', 'facebook', 'threads']);
    expect(site.social.filter((n) => n.tier === 'primary')).toHaveLength(3);
  });

  it('uses clean URLs without tracking parameters', () => {
    for (const url of urls) {
      expect(url).toMatch(/^https:\/\//);
      expect(url).not.toMatch(/__cft__|__tn__|fbclid|utm_|igsh|is_from_webapp|sender_device|[?&]si=|\/intl-[a-z]{2}\//);
    }
  });

  it('links the archdiocese and the Vatican in every footer, but never as profiles of the mission', () => {
    const churchUrls = site.church.map((entry) => entry.url);
    expect(churchUrls).toEqual(['https://arquidioceserp.org.br', 'https://www.vatican.va']);
    for (const url of churchUrls) expect(site.organization.sameAs).not.toContain(url);
    for (const path of Object.keys(site.pages)) {
      const footer = new JSDOM(readFileSync(join(root, path), 'utf8')).window.document.querySelector('footer.site-footer');
      const hrefs = [...footer.querySelectorAll('a')].map((link) => link.getAttribute('href'));
      expect(hrefs, path).toEqual(expect.arrayContaining(churchUrls));
      const titles = [...footer.querySelectorAll('.site-footer__title')].map((node) => node.textContent);
      expect(titles, path).toEqual(['Navegue', 'Redes oficiais', 'Nossa Igreja', 'Contato']);
      expect(hrefs, path).toContain('mailto:holyplacebatatais@gmail.com');
      // Nome curto na tela; o leitor de tela ouve o nome completo.
      const archdiocese = footer.querySelector(`a[href="${churchUrls[0]}"]`);
      expect(archdiocese.textContent.trim(), path).toBe('Arq. de Rib. Preto (Arquidiocese de Ribeirão Preto, abre em nova aba)');
    }
  });

  it('feeds sameAs in the JSON-LD and the footer on every page', () => {
    expect(site.organization.sameAs).toEqual(urls);
    for (const page of Object.keys(site.pages)) {
      const text = html(page);
      for (const url of urls) expect(text).toContain(`href="${url}"`);
      expect(text).toContain('"@type": "Organization"');
    }
  });

  it('opens external links safely with an accessible name', () => {
    const header = html('index.html');
    expect(header).toContain('aria-label="Instagram do Holy Place (abre em nova aba)"');
    for (const tag of header.match(/<a [^>]*target="_blank"[^>]*>/g)) expect(tag).toContain('rel="noopener"');
  });
});
