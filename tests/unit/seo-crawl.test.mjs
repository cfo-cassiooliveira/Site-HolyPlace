// Coerência entre robots.txt, sitemap.xml, llms.txt, site.json e os canonicals das páginas.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildSitemap } from '../../scripts/sync-shared.mjs';

const root = resolve(import.meta.dirname, '../..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const site = JSON.parse(read('data/site.json'));
const sitemap = read('sitemap.xml');
const robots = read('robots.txt');
const llms = read('llms.txt');
const origin = site.url.replace(/\/$/, '');

/** Agrupa o robots.txt em {agents, rules}; linhas User-agent seguidas formam um só grupo (RFC 9309). */
function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const [key, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    const name = key.trim().toLowerCase();
    if (name === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value);
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (current && (name === 'allow' || name === 'disallow')) current.rules.push([name, value]);
    }
  }
  return groups;
}

const groups = parseRobots(robots);
const groupOf = (agent) => groups.find((group) => group.agents.includes(agent));
const canonicalOf = (file) => new JSDOM(read(file)).window.document.querySelector('link[rel="canonical"]').href;
const indexable = Object.entries(site.pages).filter(([, page]) => !page.noindex);
const sitemapLocs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);

describe('robots.txt', () => {
  it('allows everyone by default and blocks nothing', () => {
    expect(groupOf('*').rules).toEqual([['allow', '/']]);
    for (const group of groups) {
      expect(group.rules.some(([kind, value]) => kind === 'disallow' && value !== '')).toBe(false);
    }
  });

  it.each([
    'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
  ])('explicitly allows the AI search and citation robot %s', (agent) => {
    expect(groupOf(agent)?.rules).toEqual([['allow', '/']]);
  });

  it.each(['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot'])('names the training robot %s', (agent) => {
    expect(groupOf(agent)).toBeDefined();
  });

  it('documents that the training policy waits for decision P8', () => {
    expect(robots).toMatch(/P8/);
  });

  it('points to the absolute sitemap of the site host', () => {
    expect(robots.match(/^Sitemap:\s*(\S+)$/m)?.[1]).toBe(`${origin}/sitemap.xml`);
  });
});

describe('sitemap.xml', () => {
  it('is exactly what the sync script generates from site.json', () => {
    expect(sitemap).toBe(buildSitemap(site));
  });

  it('lists every indexable page once, with the canonical of its HTML', () => {
    expect(new Set(sitemapLocs).size).toBe(sitemapLocs.length);
    expect(sitemapLocs).toHaveLength(indexable.length);
    expect(sitemapLocs.sort()).toEqual(indexable.map(([path]) => canonicalOf(path)).sort());
  });

  it('leaves out the 404 and every noindex page', () => {
    for (const [path, page] of Object.entries(site.pages).filter(([, entry]) => entry.noindex)) {
      expect(sitemap).not.toContain(path.replace(/index\.html$/, ''));
      expect(sitemapLocs).not.toContain(canonicalOf(path));
      expect(read(path)).toMatch(/<meta name="robots" content="noindex"/);
      expect(page.lastmod).toBeUndefined();
    }
    expect(sitemap).not.toContain('404');
  });

  it('gives every URL a valid lastmod that is not in the future', () => {
    const lastmods = [...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((match) => match[1]);
    expect(lastmods).toHaveLength(sitemapLocs.length);
    const today = new Date().toISOString().slice(0, 10);
    for (const value of lastmods) {
      expect(value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(value <= today).toBe(true);
    }
  });

  it('only uses absolute HTTPS URLs on the site host', () => {
    for (const loc of sitemapLocs) expect(loc.startsWith(`${origin}/`)).toBe(true);
  });
});

describe('llms.txt', () => {
  it('starts with the title and a summary in the llms.txt format', () => {
    expect(llms).toMatch(/^# Holy Place\n\n> .{40,}/);
  });

  it('links each indexable page by its canonical URL and nothing else on the site', () => {
    const links = [...llms.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((match) => match[1]);
    expect(links.sort()).toEqual(indexable.map(([path]) => canonicalOf(path)).sort());
  });

  it('names the official social handles from site.json', () => {
    for (const handle of site.social.filter((item) => item.tier === 'primary').map((item) => item.handle)) {
      expect(llms).toContain(handle);
    }
  });

  it('exists next to the other crawler files at the root', () => {
    for (const file of ['robots.txt', 'sitemap.xml', 'llms.txt']) expect(existsSync(join(root, file))).toBe(true);
  });
});
