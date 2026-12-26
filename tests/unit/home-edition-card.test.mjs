import { beforeEach, describe, expect, it } from 'vitest';
import { initEditionCard } from '../../js/modules/edition-card.js';
import { activateDeferredStyles, initHome } from '../../js/modules/home-boot.js';
import { freshDom } from './helpers/dom.mjs';

const card = (data) => `
  ${data === null ? '' : `<script type="application/json" id="edition-data">${JSON.stringify(data)}</script>`}
  <section data-edition-card><p data-edition-countdown hidden></p></section>`;

const NOW = new Date('2027-03-01T12:00:00-03:00');

describe('initEditionCard', () => {
  beforeEach(() => freshDom());

  it('returns null when the page has no card', () => {
    freshDom('<main></main>');
    expect(initEditionCard(document, NOW)).toBeNull();
  });

  it('stays "soon" and keeps the countdown hidden while there is no confirmed date', () => {
    freshDom(card({ number: 6, title: '6º Holy Place' }));
    expect(initEditionCard(document, NOW)).toBe('soon');
    expect(document.querySelector('[data-edition-card]').dataset.editionState).toBe('soon');
    expect(document.querySelector('[data-edition-countdown]').hidden).toBe(true);
  });

  it('treats a date without UTC offset as not confirmed', () => {
    freshDom(card({ startDate: '2027-11-19T19:00', endDate: '2027-11-21T22:00' }));
    expect(initEditionCard(document, NOW)).toBe('soon');
  });

  it('shows the countdown when the date is in the future', () => {
    freshDom(card({ startDate: '2027-11-19T19:00:00-03:00', endDate: '2027-11-21T22:00:00-03:00' }));
    expect(initEditionCard(document, NOW)).toBe('scheduled');
    expect(document.querySelector('[data-edition-countdown]').hidden).toBe(false);
  });

  it('marks the other two states and works without a countdown element or data block', () => {
    freshDom('<section data-edition-card></section>');
    expect(initEditionCard(document, NOW)).toBe('soon');
    freshDom(card({ startDate: '2027-03-01T10:00:00-03:00', endDate: '2027-03-02T10:00:00-03:00' }));
    expect(initEditionCard(document, NOW)).toBe('happening');
    freshDom(card({ startDate: '2027-02-01T10:00:00-03:00', endDate: '2027-02-02T10:00:00-03:00' }));
    expect(initEditionCard(document, NOW)).toBe('finished');
  });
});

describe('activateDeferredStyles', () => {
  it('turns print-only stylesheets into regular ones, once', () => {
    document.head.innerHTML = '<link rel="stylesheet" href="a.css" media="print" data-deferred-style><link rel="stylesheet" href="b.css">';
    expect(activateDeferredStyles(document)).toBe(1);
    const [deferred, regular] = document.head.querySelectorAll('link');
    expect(deferred.media).toBe('all');
    expect(deferred.hasAttribute('data-deferred-style')).toBe(false);
    expect(regular.media).toBe('');
    expect(activateDeferredStyles(document)).toBe(0);
    document.head.innerHTML = '';
  });
});

describe('initHome', () => {
  it('starts the styles, the strips and the edition card on the page', () => {
    window.ResizeObserver = class { observe() {} disconnect() {} };
    freshDom(`${card(null)}<div data-strip><ul data-strip-track></ul></div>`);
    const result = initHome(document);
    expect(result).toMatchObject({ styles: 0, edition: 'soon' });
    expect(result.strips.started).toBe(1);
  });
});
