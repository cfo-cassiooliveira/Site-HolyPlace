// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Modal } from 'bootstrap';
import { DEFAULT_LABELS, initLightbox, readPhoto, wrapIndex } from '../../js/modules/lightbox.js';

const TOTAL = 12;

function buildPage(total = TOTAL) {
  const items = Array.from({ length: total }, (_, i) =>
    `<a href="/img/${i + 1}.jpg" data-lightbox-item data-lightbox-alt="Foto ${i + 1}" data-lightbox-caption="Legenda ${i + 1}">Foto ${i + 1}</a>`).join('');
  document.body.innerHTML = `
    <main><div id="gallery" data-module="lightbox">${items}</div></main>
    <div class="modal" id="lb" tabindex="-1" aria-labelledby="lb-caption" aria-modal="true" role="dialog" data-lightbox-dialog>
      <div class="modal-dialog"><div class="modal-content">
        <img data-lightbox-image alt="">
        <p id="lb-caption" data-lightbox-caption></p>
        <p data-lightbox-counter></p>
        <button type="button" data-lightbox-prev>Anterior</button>
        <button type="button" data-lightbox-next>Próxima</button>
        <button type="button" data-bs-dismiss="modal">Fechar</button>
      </div></div>
    </div>`;
  return {
    gallery: document.getElementById('gallery'),
    dialog: document.getElementById('lb'),
    items: [...document.querySelectorAll('[data-lightbox-item]')],
  };
}

// Escopo no diálogo: os itens da galeria também usam data-lightbox-caption.
const q = (selector) => document.querySelector(`[data-lightbox-dialog] ${selector}`);
const key = (target, name) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const waitFor = (target, event) => new Promise((resolve) => target.addEventListener(event, resolve, { once: true }));

describe('wrapIndex e readPhoto', () => {
  it('dá a volta nas pontas', () => {
    expect(wrapIndex(0, -1, 5)).toBe(4);
    expect(wrapIndex(4, 1, 5)).toBe(0);
    expect(wrapIndex(2, 1, 5)).toBe(3);
  });

  it('lê src de data-lightbox-src e cai para href', () => {
    const a = document.createElement('a');
    a.href = '/x.jpg';
    expect(readPhoto(a).src).toContain('/x.jpg');
    a.dataset.lightboxSrc = '/big.jpg';
    expect(readPhoto(a)).toEqual({ src: '/big.jpg', alt: '', caption: '' });
  });
});

describe('lightbox (lógica, Modal falso)', () => {
  let page;
  let fakeModal;
  let FakeModal;
  let lightbox;

  beforeEach(() => {
    page = buildPage();
    fakeModal = { show: vi.fn(), hide: vi.fn() };
    FakeModal = { getOrCreateInstance: vi.fn(() => fakeModal) };
    lightbox = initLightbox(page.gallery, { Modal: FakeModal });
  });

  it('abre na foto clicada com legenda, alt e contador "3 de 12"', () => {
    page.items[2].click();
    expect(q('[data-lightbox-image]').getAttribute('src')).toBe('/img/3.jpg');
    expect(q('[data-lightbox-image]').getAttribute('alt')).toBe('Foto 3');
    expect(q('[data-lightbox-caption]').textContent).toBe('Legenda 3');
    expect(q('[data-lightbox-counter]').textContent).toBe('3 de 12');
    expect(fakeModal.show).toHaveBeenCalledWith(page.items[2]);
  });

  it('não segue o link (preventDefault) ao ativar a foto', () => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    page.items[0].dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('o contador é uma região viva educada', () => {
    expect(q('[data-lightbox-counter]').getAttribute('aria-live')).toBe('polite');
    expect(q('[data-lightbox-counter]').getAttribute('aria-atomic')).toBe('true');
  });

  it('setas navegam e dão a volta; botões Anterior e Próxima também', () => {
    page.items[0].click();
    key(page.dialog, 'ArrowLeft');
    expect(q('[data-lightbox-counter]').textContent).toBe('12 de 12');
    key(page.dialog, 'ArrowRight');
    expect(q('[data-lightbox-counter]').textContent).toBe('1 de 12');
    q('[data-lightbox-next]').click();
    expect(q('[data-lightbox-counter]').textContent).toBe('2 de 12');
    q('[data-lightbox-prev]').click();
    expect(q('[data-lightbox-counter]').textContent).toBe('1 de 12');
  });

  it('seta previne a rolagem e outras teclas são ignoradas', () => {
    page.items[0].click();
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    page.dialog.dispatchEvent(arrow);
    expect(arrow.defaultPrevented).toBe(true);
    key(page.dialog, 'a');
    expect(q('[data-lightbox-counter]').textContent).toBe('2 de 12');
  });

  it('com uma só foto esconde Anterior/Próxima e a seta não faz nada', () => {
    page = buildPage(1);
    lightbox = initLightbox(page.gallery, { Modal: FakeModal });
    page.items[0].click();
    expect(q('[data-lightbox-prev]').hidden).toBe(true);
    expect(q('[data-lightbox-next]').hidden).toBe(true);
    key(page.dialog, 'ArrowRight');
    expect(q('[data-lightbox-counter]').textContent).toBe('1 de 1');
  });

  it('navega só dentro do grupo da foto aberta', () => {
    page.items.forEach((item, i) => { item.dataset.lightboxGroup = i < 4 ? 'a' : 'b'; });
    page.items[5].click();
    expect(q('[data-lightbox-counter]').textContent).toBe('2 de 8');
    page.items[0].click();
    expect(q('[data-lightbox-counter]').textContent).toBe('1 de 4');
  });

  it('API: open sem gatilho usa toda a galeria, limita o índice e ignora galeria vazia', () => {
    lightbox.open(99);
    expect(q('[data-lightbox-counter]').textContent).toBe('12 de 12');
    lightbox.open(-5);
    expect(q('[data-lightbox-counter]').textContent).toBe('1 de 12');
    lightbox.next();
    lightbox.previous();
    expect(q('[data-lightbox-counter]').textContent).toBe('1 de 12');

    const empty = buildPage(0);
    const noPhotos = initLightbox(empty.gallery, { Modal: FakeModal });
    fakeModal.show.mockClear();
    noPhotos.open(0);
    expect(fakeModal.show).not.toHaveBeenCalled();
  });

  it('marca o estado da imagem: carregando, carregada e com erro', () => {
    page.items[0].click();
    const image = q('[data-lightbox-image]');
    expect(image.dataset.state).toBe('loading');
    image.dispatchEvent(new Event('load'));
    expect(image.dataset.state).toBe('loaded');
    image.dispatchEvent(new Event('error'));
    expect(image.dataset.state).toBe('error');
  });

  it('textos substituíveis e destroy remove os ouvintes', () => {
    lightbox.destroy();
    page.items[0].click();
    expect(fakeModal.show).not.toHaveBeenCalled();

    page = buildPage();
    const custom = initLightbox(page.gallery, { Modal: FakeModal, labels: { counter: (p, t) => `${p}/${t}` } });
    page.items[3].click();
    expect(q('[data-lightbox-counter]').textContent).toBe('4/12');
    custom.destroy();
  });

  it('ignora clique fora dos itens', () => {
    page.gallery.click();
    expect(fakeModal.show).not.toHaveBeenCalled();
  });

  it('contador padrão em PT-BR', () => {
    expect(DEFAULT_LABELS.counter(3, 12)).toBe('3 de 12');
  });
});

describe('lightbox (erros de configuração)', () => {
  it('falha em inglês sem diálogo, sem Modal ou sem imagem', () => {
    document.body.innerHTML = '<div id="g"></div>';
    const gallery = document.getElementById('g');
    expect(() => initLightbox(gallery, { Modal })).toThrow('dialog element');
    const page = buildPage();
    expect(() => initLightbox(page.gallery)).toThrow('Modal class not available');
    q('[data-lightbox-image]').remove();
    expect(() => initLightbox(page.gallery, { Modal })).toThrow('image element');
  });

  it('usa window.bootstrap.Modal quando não há injeção (CDN)', () => {
    const page = buildPage();
    window.bootstrap = { Modal };
    try {
      expect(() => initLightbox(page.gallery)).not.toThrow();
    } finally {
      delete window.bootstrap;
    }
  });
});

describe('lightbox com o Modal real do Bootstrap 5.3.9', () => {
  let page;
  beforeEach(() => {
    page = buildPage();
    initLightbox(page.gallery, { Modal });
  });
  afterEach(() => { document.body.innerHTML = ''; });

  async function openFrom(item) {
    item.focus();
    const shown = waitFor(page.dialog, 'shown.bs.modal');
    item.click();
    await shown;
  }

  it('Esc fecha e o foco volta para a foto de origem', async () => {
    await openFrom(page.items[4]);
    expect(page.dialog.classList.contains('show')).toBe(true);
    const hidden = waitFor(page.dialog, 'hidden.bs.modal');
    key(page.dialog, 'Escape');
    await hidden;
    expect(page.dialog.classList.contains('show')).toBe(false);
    expect(document.activeElement).toBe(page.items[4]);
  });

  it('o botão Fechar devolve o foco à origem', async () => {
    await openFrom(page.items[1]);
    const hidden = waitFor(page.dialog, 'hidden.bs.modal');
    q('[data-bs-dismiss="modal"]').click();
    await hidden;
    expect(document.activeElement).toBe(page.items[1]);
  });

  it('o foco fica preso: foco fora do diálogo volta para dentro', async () => {
    await openFrom(page.items[0]);
    expect(page.dialog.contains(document.activeElement)).toBe(true);
    page.items[7].focus();
    document.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(page.dialog.contains(document.activeElement) || document.activeElement === page.dialog).toBe(true);
  });

  it('setas trocam a foto com o diálogo aberto', async () => {
    await openFrom(page.items[2]);
    key(q('[data-lightbox-next]'), 'ArrowRight');
    expect(q('[data-lightbox-counter]').textContent).toBe('4 de 12');
  });
});
