import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const html = readFileSync(join(root, 'missions/index.html'), 'utf8');
const doc = new JSDOM(html).window.document;
const main = doc.querySelector('main');

describe('missions page content', () => {
  it('shows the nine mission actions as cards with a heading each', () => {
    expect(main.querySelectorAll('#acoes article.action')).toHaveLength(9);
    for (const card of main.querySelectorAll('#acoes article.action')) {
      expect(card.querySelector('h3')?.textContent.trim()).not.toBe('');
    }
  });

  it('uses typographic cards (no photo) for Setembro Amarelo and Arroio do Meio', () => {
    const typographic = [...main.querySelectorAll('.action--type')];
    expect(typographic).toHaveLength(2);
    for (const card of typographic) expect(card.querySelector('picture')).toBeNull();
  });

  it('marks every agenda item as pending with a valid date', () => {
    const items = [...main.querySelectorAll('ol[data-module="agenda"] > [data-agenda-item]')];
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.dataset.pending).toBe('PC-11');
      expect(item.dataset.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('has the empty agenda message right after the list, hidden', () => {
    const empty = main.querySelector('ol[data-module="agenda"]').nextElementSibling;
    expect(empty.hasAttribute('data-agenda-empty')).toBe(true);
    expect(empty.hidden).toBe(true);
    expect(empty.textContent).toContain('Nenhuma missão marcada agora. Segue a gente no Instagram para saber das próximas.');
  });

  it('keeps the contact calls to action from site.json and the Saturday group pending (PC-10)', () => {
    const site = JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8'));
    const instagram = site.social.find((entry) => entry.id === 'instagram').url;
    const links = [...main.querySelectorAll('#convite a')].map((a) => a.href);
    expect(links).toContain(instagram);
    expect(links).toContain(site.contact.whatsapp);
    expect(main.querySelector('.year-card__pending').dataset.pending).toBe('PC-10');
  });

  it('follows the content decisions: no missionaries and no partners', () => {
    const text = main.textContent;
    expect(text).not.toMatch(/mission[áa]rios?|yamaha/i);
  });

  it('declares an ItemList JSON-LD with the actions', () => {
    const blocks = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
    const list = blocks.find((block) => block['@type'] === 'ItemList');
    expect(list.itemListElement).toHaveLength(9);
  });
});
