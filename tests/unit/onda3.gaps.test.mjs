// @vitest-environment jsdom
// Lacunas da Onda 3 (T06, T07, T08): bordas, erro, teclado e estados vazios.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal } from 'bootstrap';
import { buildIcs, getIcsFilename, REVOKE_DELAY_MS, saveDate, SAVE_STATUS } from '../../js/modules/ics.js';
import { buildWhatsAppUrl, copyText, shareNative, SHARE_STATUS } from '../../js/modules/share.js';
import { activateEmbed, buildEmbed, initEmbedFacades } from '../../js/modules/embed-facade.js';
import { initAgenda, partitionItems } from '../../js/modules/agenda.js';
import { initLightbox } from '../../js/modules/lightbox.js';

const NOW = Date.UTC(2026, 11, 22, 12, 0, 0);
const edition = {
  number: 6,
  title: '6º Holy Place',
  startDate: '2027-05-07T19:00:00-03:00',
  endDate: '2027-05-09T22:00:00-03:00',
  location: 'Batatais - SP',
  url: 'https://holyplace.example/',
};

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('ics: bordas', () => {
  it('title with line breaks cannot inject new calendar properties', () => {
    const ics = buildIcs({ ...edition, title: 'Missa\r\nEND:VEVENT\r\nBEGIN:VEVENT' }, NOW);
    expect(ics.match(/^END:VEVENT$/gm)).toHaveLength(1);
    expect(ics.match(/^BEGIN:VEVENT$/gm)).toHaveLength(1);
  });

  it('filename drops path and control characters from the edition number', () => {
    expect(getIcsFilename({ number: '../6\r\n' })).toBe('holy-place-6.ics');
    expect(getIcsFilename({ number: '../' })).toBe('holy-place.ics');
  });

  it('rejects an event that ends exactly when it starts', () => {
    expect(buildIcs({ ...edition, endDate: edition.startDate }, NOW)).toBeNull();
  });

  it('saveDate removes the temporary link and revokes the blob url afterwards', () => {
    vi.useFakeTimers();
    const revoke = vi.fn();
    const win = { URL: { createObjectURL: () => 'blob:x', revokeObjectURL: revoke }, Blob, setTimeout: (fn) => setTimeout(fn, 0) };
    const result = saveDate(edition, { window: win, document, now: NOW });
    expect(result.status).toBe(SAVE_STATUS.SAVED);
    expect(document.querySelector('a[download]')).toBeNull();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith('blob:x');
  });
});

describe('share: bordas', () => {
  it('encodes ampersands, hashes and emoji in the WhatsApp text', () => {
    const url = buildWhatsAppUrl({ text: 'Fé & festa #6 🙏', url: 'https://holyplace.example/?a=1&b=2' });
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(url).not.toMatch(/text=.*[&#]/);
    expect(decodeURIComponent(url.split('text=')[1])).toBe('Fé & festa #6 🙏 https://holyplace.example/?a=1&b=2');
  });

  it('treats a rejection without an error object as a failure, not a cancellation', async () => {
    const result = await shareNative({ url: 'https://x.example/' }, { navigator: { share: () => Promise.reject(null) } });
    expect(result.status).toBe(SHARE_STATUS.FAILED);
  });

  it('puts the manual-copy field inside the given container and focuses it', async () => {
    document.body.innerHTML = '<div id="box"></div>';
    document.execCommand = () => false;
    const box = document.getElementById('box');
    const result = await copyText('chave-pix', { navigator: {}, document }, { container: box });
    expect(box.contains(result.field)).toBe(true);
    expect(document.activeElement).toBe(result.field);
    expect(result.field.readOnly).toBe(true);
  });
});

describe('embed-facade: bordas', () => {
  const YT = 'dQw4w9WgXcQ';
  const html = (attrs) => {
    document.body.innerHTML = `<div id="f" ${attrs}><button type="button" data-embed-trigger>Tocar</button></div>`;
    return document.getElementById('f');
  };

  it.each([
    ['0,0,0,0'],
    ['-47.5,-20.95,-47.6,-20.85'],
    ['-47.6,-20.95,-47.5,-90.5'],
    ['-190,-20,-47,-10'],
  ])('osm rejects an inverted or out-of-range bbox: %s', (bbox) => {
    expect(() => buildEmbed('osm', { bbox })).toThrow(/Invalid embed/);
  });

  it('osm rejects a marker out of range', () => {
    expect(() => buildEmbed('osm', { bbox: '-47.6,-20.95,-47.5,-20.85', marker: '95,10' })).toThrow(/marker/);
  });

  it('timeout error clears aria-busy, drops the iframe and keeps a single alert', () => {
    vi.useFakeTimers();
    const el = html(`data-embed="youtube" data-embed-id="${YT}" data-embed-href="https://youtu.be/${YT}"`);
    initEmbedFacades(document);
    el.querySelector('[data-embed-trigger]').click();
    expect(el.querySelector('iframe')).not.toBeNull();
    vi.advanceTimersByTime(10_001);
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.getAttribute('aria-busy')).toBeNull();
    expect(el.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(el.querySelector('a').rel).toContain('noopener');
  });

  it('keydown Enter followed by the synthetic click creates a single iframe', () => {
    const el = html(`data-embed="youtube" data-embed-id="${YT}"`);
    initEmbedFacades(document);
    const trigger = el.querySelector('[data-embed-trigger]');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    trigger.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    trigger.click();
    expect(el.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('error with no safe href shows the message and no link', () => {
    const el = html('data-embed="vimeo" data-embed-href="javascript:alert(1)"');
    initEmbedFacades(document);
    el.querySelector('[data-embed-trigger]').click();
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    expect(el.querySelector('a')).toBeNull();
    expect(el.querySelector('iframe')).toBeNull();
  });

  it('activateEmbed of an errored facade does nothing', () => {
    const el = html('data-embed="vimeo"');
    initEmbedFacades(document);
    el.querySelector('[data-embed-trigger]').click();
    expect(activateEmbed(el)).toBeNull();
  });
});

describe('agenda: bordas', () => {
  const at = (iso) => Date.parse(iso);
  const build = (rows) => {
    document.body.innerHTML = `<ul id="l">${rows
      .map(([name, date, end]) => `<li data-agenda-item data-date="${date}"${end ? ` data-end="${end}"` : ''}>${name}</li>`)
      .join('')}</ul>`;
    return document.getElementById('l');
  };

  it('a data-end before the start does not hide a still-upcoming mission', () => {
    const now = at('2027-03-10T12:00:00-03:00');
    const { upcoming, past } = partitionItems(
      [build([['X', '2027-04-01', '2027-03-01']]).firstElementChild],
      now,
    );
    // Fim inconsistente: esconder por engano custa mais caro do que mostrar de mais.
    expect(past).toHaveLength(0);
    expect(upcoming).toHaveLength(1);
  });

  it('keeps the original order of missions that happen on the same day', () => {
    const list = build([['B', '2027-05-01'], ['A', '2027-05-01'], ['C', '2027-05-01']]);
    initAgenda(list, { now: () => at('2027-03-10T12:00:00-03:00') });
    expect([...list.children].map((li) => li.textContent)).toEqual(['B', 'A', 'C']);
  });

  it('is idempotent: running twice gives the same list', () => {
    const list = build([['Z', '2027-06-01'], ['Y', '2027-05-01'], ['Old', '2027-01-01']]);
    const now = () => at('2027-03-10T12:00:00-03:00');
    initAgenda(list, { now });
    const first = list.innerHTML;
    initAgenda(list, { now });
    expect(list.innerHTML).toBe(first);
  });

  it('empty state: message is announced politely-neutral text and list is hidden', () => {
    const list = build([['Old', '2027-01-01']]);
    initAgenda(list, { now: () => at('2027-03-10T12:00:00-03:00') });
    expect(list.hidden).toBe(true);
    expect(document.querySelector('[data-agenda-empty]').textContent).toMatch(/Instagram/);
  });
});

describe('lightbox: bordas', () => {
  function page(total = 3) {
    document.body.innerHTML = `
      <div id="g">${Array.from({ length: total }, (_, i) =>
        `<a href="/i/${i}.jpg" data-lightbox-item data-lightbox-alt="F${i}"><span id="in${i}">x</span></a>`).join('')}</div>
      <div class="modal" id="lb" tabindex="-1" role="dialog" aria-modal="true" aria-label="Foto" data-lightbox-dialog>
        <div class="modal-dialog"><div class="modal-content">
          <img data-lightbox-image alt=""><p data-lightbox-caption></p><p data-lightbox-counter></p>
          <button type="button" data-lightbox-prev>Anterior</button>
          <button type="button" data-lightbox-next>Próxima</button>
          <button type="button" data-bs-dismiss="modal">Fechar</button>
        </div></div>
      </div>`;
    return document.getElementById('g');
  }

  beforeEach(() => { vi.restoreAllMocks(); });

  it('opens when the click lands on a child element of the item', () => {
    const g = page();
    const lb = initLightbox(g, { Modal });
    document.getElementById('in1').click();
    expect(document.querySelector('[data-lightbox-counter]').textContent).toBe('2 de 3');
    lb.destroy();
  });

  it('does not touch the dialog when the gallery has no items', () => {
    const g = page(0);
    const show = vi.spyOn(Modal.prototype, 'show');
    const lb = initLightbox(g, { Modal });
    lb.open(0);
    expect(show).not.toHaveBeenCalled();
    lb.destroy();
  });

  it('after destroy, arrow keys and clicks no longer change the photo', () => {
    const g = page();
    const lb = initLightbox(g, { Modal });
    lb.destroy();
    const dialog = document.getElementById('lb');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    document.getElementById('in0').click();
    expect(document.querySelector('[data-lightbox-counter]').textContent).toBe('');
  });

  it('a photo with an empty alt keeps alt="" (decorative) instead of removing it', () => {
    const g = page(1);
    g.firstElementChild.removeAttribute('data-lightbox-alt');
    const lb = initLightbox(g, { Modal });
    lb.open(0, g.firstElementChild);
    expect(document.querySelector('[data-lightbox-image]').getAttribute('alt')).toBe('');
    lb.destroy();
  });
});

describe('ics: revogação da URL do Blob', () => {
  it('waits REVOKE_DELAY_MS after the click before revoking (iOS Safari)', () => {
    vi.useFakeTimers();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const win = {
      URL: { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() },
      Blob,
      setTimeout: (fn, ms) => setTimeout(fn, ms),
    };
    saveDate(edition, { window: win, document, now: NOW });
    vi.advanceTimersByTime(REVOKE_DELAY_MS - 1);
    expect(win.URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(win.URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
    click.mockRestore();
  });
});

describe('agenda: duas listas na mesma página', () => {
  it('each list gets its own empty message', () => {
    document.body.innerHTML = `
      <ul id="a" data-module="agenda"><li data-agenda-item data-date="2020-01-01">Velha A</li></ul>
      <ul id="b" data-module="agenda"><li data-agenda-item data-date="2020-01-01">Velha B</li></ul>`;
    const now = () => Date.parse('2027-03-10T12:00:00-03:00');
    initAgenda(document.getElementById('a'), { now });
    initAgenda(document.getElementById('b'), { now });
    const messages = document.querySelectorAll('[data-agenda-empty]');
    expect(messages).toHaveLength(2);
    expect(document.getElementById('a').nextElementSibling).toBe(messages[0]);
    expect(document.getElementById('b').nextElementSibling).toBe(messages[1]);
  });

  it('a list with missions keeps only its own empty message hidden', () => {
    document.body.innerHTML = `
      <ul id="a" data-module="agenda"><li data-agenda-item data-date="2020-01-01">Velha</li></ul>
      <ul id="b" data-module="agenda"><li data-agenda-item data-date="2030-01-01">Futura</li></ul>
      <p data-agenda-empty hidden>Vazio B</p>`;
    const now = () => Date.parse('2027-03-10T12:00:00-03:00');
    initAgenda(document.getElementById('a'), { now });
    initAgenda(document.getElementById('b'), { now });
    expect(document.getElementById('a').hidden).toBe(true);
    expect(document.getElementById('a').nextElementSibling.textContent).not.toBe('Vazio B');
    expect(document.getElementById('a').nextElementSibling.hidden).toBe(false);
  });
});
