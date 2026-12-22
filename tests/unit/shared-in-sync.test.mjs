import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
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
