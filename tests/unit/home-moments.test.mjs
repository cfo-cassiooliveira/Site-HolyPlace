import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');

it('shows the approved text of each Holy Place moment, in order', () => {
  const { document } = new JSDOM(readFileSync(join(root, 'index.html'), 'utf8')).window;
  const cards = [...document.querySelectorAll('.moments__track .story-card:not(.story-card--announce)')];
  const texts = cards.map((card) => [card.querySelector('.story-card__title').textContent, card.querySelector('.story-card__text').textContent]);
  expect(texts).toEqual([
    ['Louvor', 'Onde a música se torna oração e os corações se elevam a Deus.'],
    ['Palavra', 'A voz de Deus que ilumina caminhos e transforma vidas.'],
    ['Adoração', 'Diante de Jesus, o silêncio se transforma em encontro.'],
    ['Missa', 'Encontramos o próprio Cristo, fonte e centro da nossa fé.'],
    ['Amizades', 'Uma família, laços de fé que nos aproximam de Deus.'],
  ]);
});

it('styles the moments as quotes, not the announcement card', () => {
  const { document } = new JSDOM(readFileSync(join(root, 'index.html'), 'utf8')).window;
  expect(document.querySelectorAll('.moments__track .story-card__text--quote')).toHaveLength(5);
  expect(document.querySelector('.story-card--announce .story-card__text--quote')).toBeNull();
});

it('shows the approved photo captions', () => {
  const { document } = new JSDOM(readFileSync(join(root, 'index.html'), 'utf8')).window;
  const captions = [...document.querySelectorAll('figcaption')].map((caption) => caption.textContent);
  expect(captions).toContain('5ª edição: Luau');
  expect(captions).toContain('Acústico ao vivo');
  expect(captions.join(' ')).not.toMatch(/roda de oração/i);
});

it('shows the approved hero subtitle', () => {
  const { document } = new JSDOM(readFileSync(join(root, 'index.html'), 'utf8')).window;
  expect(document.querySelector('.hero__subtitle').textContent).toBe('Um Santo lugar!');
});
