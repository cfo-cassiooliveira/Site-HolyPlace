// @vitest-environment node
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const dom = (path) => new JSDOM(read(path)).window.document;

describe('privacy page', () => {
  const doc = dom('privacy/index.html');
  const main = doc.querySelector('main');

  it('has a single h1 and a table of contents whose anchors all exist', () => {
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    const links = [...main.querySelectorAll('.legal-toc a')];
    expect(links.length).toBeGreaterThanOrEqual(5);
    for (const link of links) {
      const target = doc.getElementById(link.getAttribute('href').slice(1));
      expect(target, link.getAttribute('href')).not.toBeNull();
      expect(target.querySelector('h2')).not.toBeNull();
    }
  });

  it('names the third-party embeds that load only after a click', () => {
    const text = main.textContent;
    for (const name of ['YouTube', 'OpenStreetMap', 'Spotify']) expect(text).toContain(name);
    expect(text).toMatch(/depois (do|que você toca)/);
  });

  it('gives the photo removal channel and the update date', () => {
    expect(main.querySelector('#imagens a[href="mailto:holyplacebatatais@gmail.com"]')).not.toBeNull();
    expect(main.querySelector('time').getAttribute('datetime')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('marks the unconfirmed legal data as pending PC-15 and invents none', () => {
    const pending = [...main.querySelectorAll('#controlador [data-pending]')];
    expect(pending).toHaveLength(2);
    expect(pending.every((node) => node.dataset.pending === 'PC-15')).toBe(true);
    expect(main.querySelector('#controlador').textContent).not.toMatch(/\d{2}\.\d{3}\.\d{3}/);
  });

  it('has no form, photo of people, sponsor or missionaries', () => {
    expect(main.querySelector('form, input, textarea, img, picture')).toBeNull();
    expect(main.textContent).not.toMatch(/yamaha|missionári/i);
  });
});

describe('404 page', () => {
  const doc = dom('404.html');
  const main = doc.querySelector('main');

  it('is noindex, has a single h1 and uses root-absolute links', () => {
    expect(doc.querySelector('meta[name="robots"]').content).toMatch(/^noindex/);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    const hrefs = [...main.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    for (const path of ['/', '/about/', '/missions/', '/gallery/']) expect(hrefs).toContain(path);
    expect(hrefs.filter((h) => h.startsWith('https://')).length).toBe(3);
  });

  it('shows the Good Shepherd symbol, the quote and no photos', () => {
    const images = [...main.querySelectorAll('img')].map((img) => img.getAttribute('src'));
    expect(images).toEqual(['/images/brand/shepherd-line.webp']);
    expect(main.querySelector('.lost__quote footer').textContent).toBe('Lucas 15,4');
    expect(main.querySelector('picture')).toBeNull();
    expect(main.querySelector('.lost__scene').getAttribute('aria-hidden')).toBe('true');
  });

  it('animates only inside the no-preference media query, using transform and opacity', () => {
    const css = read('css/pages/not-found.css');
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/, '');
    expect(outside).not.toMatch(/animation:/);
    const frames = [...css.matchAll(/@keyframes [\w-]+ \{([\s\S]*?)\n\}/g)].map((m) => m[1]);
    expect(frames.length).toBeGreaterThan(0);
    const props = frames.join('\n').match(/[a-z-]+(?=:)/g).filter((p) => !['from', 'to'].includes(p));
    expect(new Set(props)).toEqual(new Set(['transform', 'opacity']));
  });
});

describe('dev server and the real 404 page', () => {
  const { createServer } = createRequire(import.meta.url)('../../server.js');
  let server;
  let port;
  beforeAll(async () => {
    server = createServer(root);
    await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
    port = server.address().port;
  });
  afterAll(() => new Promise((resolveClose) => server.close(resolveClose)));

  const get = (path) => new Promise((resolveGet, reject) => {
    request({ host: '127.0.0.1', port, path }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolveGet({ status: res.statusCode, body }));
    }).on('error', reject).end();
  });

  it('answers a missing path with status 404 and the friendly page', async () => {
    const res = await get('/nao-existe/');
    expect(res.status).toBe(404);
    expect(res.body).toContain('Parece que você se perdeu');
  });
});
