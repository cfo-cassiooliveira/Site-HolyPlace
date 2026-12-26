import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const html = readFileSync(join(root, 'about/index.html'), 'utf8');
const doc = new JSDOM(html).window.document;
const jsonLd = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((node) => JSON.parse(node.textContent));
const byType = (type) => jsonLd.find((item) => item['@type'] === type);
const visibleText = doc.querySelector('main').textContent;

describe('about page: content decisions', () => {
  it('styles the three pillar cards as quotes, like the home cards', () => {
    expect(doc.querySelectorAll('.tripod .story-card__text--quote')).toHaveLength(3);
  });

  it('shows the approved text of the music card', () => {
    const card = [...doc.querySelectorAll('.story-card')].find((item) => item.querySelector('.story-card__title').textContent === 'Música');
    expect(card.querySelector('.story-card__text').textContent).toBe('Cada acorde, uma oração. Cada canção, um encontro com Deus.');
  });

  it('mentions Saint Joseph as patron, the archdiocese and the founders', () => {
    expect(visibleText).toMatch(/São José/);
    expect(visibleText).toMatch(/Arquidiocese de Ribeirão Preto/);
    expect(visibleText).toMatch(/Amanda Louise Canavez Menegolo/);
    expect(visibleText).toMatch(/Lucas Boldrin Menegolo/);
  });

  it('never names the sponsor, missionaries or band members', () => {
    expect(html).not.toMatch(/yamaha/i);
    expect(visibleText).not.toMatch(/missionári/i);
  });

  it('marks pending content with the right codes', () => {
    const codes = new Set([...doc.querySelectorAll('[data-pending]')].map((node) => node.dataset.pending));
    ['PC-07', 'PC-14', 'PC-19', 'PC-20', 'PC-22', 'PC-24'].forEach((code) => expect(codes.has(code)).toBe(true));
  });
});

describe('about page: timeline', () => {
  const items = [...doc.querySelectorAll('.chronicle__item')];

  it('lists the origin and the six editions in chronological order', () => {
    const labels = items.map((item) => item.querySelector('.chronicle__tag').textContent.replace(/\s+/g, ' ').trim());
    expect(labels).toEqual(['A origem', 'A inspiração', '1ª edição', '2ª edição', '3ª edição', '4ª edição', '5ª edição', 'Em breve']);
    const dates = items.map((item) => item.querySelector('time').getAttribute('datetime'));
    expect(dates).toEqual(['2021-12', '2022-03-05', '2022-10', '2023-11', '2024-11', '2025', '2026-11-20/2026-11-22', '2027']);
  });

  it('keeps decorative parts out of the accessibility tree and reveals each item', () => {
    expect(doc.querySelector('.chronicle__line').getAttribute('aria-hidden')).toBe('true');
    items.forEach((item) => {
      expect(item.querySelector('.chronicle__node').getAttribute('aria-hidden')).toBe('true');
      expect(item.hasAttribute('data-reveal')).toBe(true);
    });
  });

  it('flags the editions with unconfirmed details as PC-07 and the next one as PC-22', () => {
    const pendingByEdition = items.map((item) => item.querySelector('[data-pending]:not(img)')?.dataset.pending ?? null);
    expect(pendingByEdition).toEqual([null, null, null, 'PC-07', 'PC-07', 'PC-07', null, 'PC-22']);
  });
});

describe('about page: video facade', () => {
  const facade = doc.querySelector('[data-embed="youtube"]');

  it('loads nothing from YouTube before activation and exposes a plain link as a fallback', () => {
    expect(facade.dataset.embedId).toBe('eq4Hb35CUyk');
    expect(facade.querySelector('iframe')).toBeNull();
    expect(facade.querySelector('button[data-embed-trigger]')).not.toBeNull();
    expect(doc.querySelector('a[href="https://www.youtube.com/watch?v=eq4Hb35CUyk"]').rel).toContain('noopener');
    expect(doc.body.dataset.module.split(' ')).toContain('embed');
  });
});

describe('about page: structured data', () => {
  it('describes the page as AboutPage with the program as VideoObject', () => {
    const about = byType('AboutPage');
    expect(about.url).toBe(doc.querySelector('link[rel="canonical"]').href);
    expect(about.description).toBe(doc.querySelector('meta[name="description"]').content);
    expect(about.video['@type']).toBe('VideoObject');
    expect(about.video.uploadDate).toBe('2026-01-08');
  });

  it('keeps FAQPage identical to the visible questions and answers', () => {
    const visible = [...doc.querySelectorAll('.faq-item')].map((item) => [
      item.querySelector('summary').textContent.trim(),
      item.querySelector('.faq-item__answer').textContent.trim(),
    ]);
    const structured = byType('FAQPage').mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);
    expect(structured).toEqual(visible);
  });

  it('does not publish Person data for the founders while PC-14 is open', () => {
    expect(jsonLd.some((item) => item['@type'] === 'Person' || item.founder)).toBe(false);
  });
});

describe('about page: markup hygiene', () => {
  it('has unique ids and every in-page anchor points to an existing id', () => {
    const ids = [...doc.querySelectorAll('[id]')].map((node) => node.id);
    expect(new Set(ids).size).toBe(ids.length);
    [...doc.querySelectorAll('a[href^="#"]')].forEach((link) => expect(ids).toContain(link.getAttribute('href').slice(1)));
  });

  it('gives every photo a size, and a text alternative unless it is decorative', () => {
    const images = [...doc.querySelectorAll('main img')];
    expect(images.length).toBeGreaterThan(8);
    images.forEach((img) => {
      expect(img.getAttribute('width')).toBeTruthy();
      expect(img.hasAttribute('alt')).toBe(true);
    });
  });

  it('labels every section with its heading', () => {
    doc.querySelectorAll('main > section').forEach((section) => {
      const heading = doc.getElementById(section.getAttribute('aria-labelledby'));
      expect(heading, section.id).not.toBeNull();
    });
  });
});
