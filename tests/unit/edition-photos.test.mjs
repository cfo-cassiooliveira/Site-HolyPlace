import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const read = (file) => new JSDOM(readFileSync(join(root, file), 'utf8')).window.document;

/** Fotos de cada edição (EXIF dos originais): nenhuma foto pode aparecer como de outra edição. */
const EDITION_PHOTOS = {
  '1ª edição': ['100', '101', '104', '108', '110'],
  '2ª edição': ['113', '114', '116', '117'],
  '3ª edição': ['057', '058', '059', '075'],
};
const UNDATED = ['editions-209', 'hero-203', 'hero-208'];
const CAPTION_BY_EDITION = { '100': '1º Holy Place, 2022', '113': '2º Holy Place, 2023', '057': '3º Holy Place, 2024' };

const slugsIn = (node) => [...node.querySelectorAll('img')].map((img) => /\/([a-z0-9-]+)-\d+\.jpg$/.exec(img.getAttribute('src'))?.[1]);

describe('about page: timeline photos stay in their own edition', () => {
  const doc = read('about/index.html');
  const cards = [...doc.querySelectorAll('.chronicle__card')];
  const cardOf = (tag) => cards.find((card) => card.querySelector('.chronicle__tag')?.textContent.trim() === tag);

  for (const [tag, numbers] of Object.entries(EDITION_PHOTOS)) {
    it(`${tag} only uses photos from its own range`, () => {
      const slugs = slugsIn(cardOf(tag));
      expect(slugs.length).toBe(1);
      expect(numbers.map((n) => `editions-${n}`)).toContain(slugs[0]);
    });
  }

  it('the 4th edition has no photo and stays pending (PC-07)', () => {
    const card = cardOf('4ª edição');
    expect(card.querySelector('img, picture')).toBeNull();
    expect(card.getAttribute('data-pending')).toBe('PC-07');
  });

  it('dates the 2nd and 3rd editions by month', () => {
    expect(cardOf('2ª edição').querySelector('time').getAttribute('datetime')).toBe('2023-11');
    expect(cardOf('3ª edição').querySelector('time').getAttribute('datetime')).toBe('2024-11');
  });
});

describe('home page: previous editions carousel', () => {
  it('never shows the Natal Encantado photos as an edition', () => {
    const slugs = slugsIn(read('index.html').querySelector('.photo-card')?.closest('ul') ?? read('index.html'));
    expect(slugs).not.toContain('editions-084');
    expect(slugs).not.toContain('editions-085');
  });
});

describe('gallery page: album and caption per edition', () => {
  const doc = read('gallery/index.html');
  const tiles = [...doc.querySelectorAll('[data-gallery-item]')];
  const tileOf = (slug) => tiles.find((tile) => slugsIn(tile)[0] === slug);

  it('keeps editions-084 and editions-085 out of the editions album', () => {
    for (const slug of ['editions-084', 'editions-085']) {
      const tile = tileOf(slug);
      expect(tile.getAttribute('data-album')).toBe('missoes');
      expect(tile.querySelector('[data-lightbox-item]').getAttribute('data-lightbox-caption')).toMatch(/Natal Encantado, dezembro de 2022/);
    }
  });

  it('captions name the edition and year for every dated edition photo', () => {
    for (const [tag, numbers] of Object.entries(EDITION_PHOTOS)) {
      const expected = CAPTION_BY_EDITION[numbers[0]];
      for (const number of numbers) {
        const tile = tileOf(`editions-${number}`);
        if (!tile) continue;
        expect(tile.querySelector('[data-lightbox-item]').getAttribute('data-lightbox-caption'), `${tag} editions-${number}`).toContain(expected);
      }
    }
  });

  it('undated photos carry no year', () => {
    for (const slug of UNDATED) {
      const caption = tileOf(slug).querySelector('[data-lightbox-item]').getAttribute('data-lightbox-caption');
      expect(caption).not.toMatch(/20\d\d/);
    }
  });

  it('filter counts match the tiles', () => {
    const count = (album) => tiles.filter((tile) => tile.getAttribute('data-album') === album).length;
    const chip = (filter) => Number(doc.querySelector(`[data-gallery-filter="${filter}"] .gallery-chip__count`).textContent);
    expect(chip('all')).toBe(tiles.length);
    for (const album of ['2026', 'edicoes', 'missoes', 'holyzinho']) expect(chip(album)).toBe(count(album));
  });
});

describe('missions page: no photo is passed off as another action', () => {
  it('the Clamando pelo Impossível photo has a neutral alt', () => {
    const doc = read('missions/index.html');
    const card = [...doc.querySelectorAll('.year-card')].find((item) => /Clamando/.test(item.textContent));
    expect(card.querySelector('img').getAttribute('alt')).not.toMatch(/adora/i);
  });
});
