// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTER_MAX_STEPS, ENTER_STEP_MS, ENTER_DURATION_MS, HIDDEN_GROUP, LEAVE_MS, initGalleryFilter, statusMessage } from '../../js/modules/gallery-filter.js';
import { REGISTRY } from '../../js/main.js';
import { setReducedMotion } from './helpers/dom.mjs';

const ALBUMS = ['2026', '2026', 'edicoes', 'missoes', 'holyzinho'];

function build() {
  document.body.innerHTML = `
    <div id="root">
      <button data-gallery-filter="all" data-status="" aria-pressed="true">Todas</button>
      <button data-gallery-filter="2026" data-status=" do 5º Holy Place" aria-pressed="false">5º</button>
      <button data-gallery-filter="holyzinho" data-status=" do Holyzinho" aria-pressed="false">Holyzinho</button>
      <p data-gallery-status role="status"></p>
      <ul data-gallery-grid>${ALBUMS.map((a) => `<li data-gallery-item data-album="${a}" data-reveal="up"><a href="/x.jpg" data-lightbox-item></a></li>`).join('')}</ul>
    </div>`;
  return document.getElementById('root');
}

const visible = () => [...document.querySelectorAll('[data-gallery-item]')].filter((item) => !item.hidden);

describe('statusMessage', () => {
  it('usa singular e plural', () => {
    expect(statusMessage(1)).toBe('Mostrando 1 foto');
    expect(statusMessage(17, ' do 5º Holy Place')).toBe('Mostrando 17 fotos do 5º Holy Place');
  });
});

describe('registro no carregador', () => {
  it('declara o módulo gallery-filter', () => {
    expect(REGISTRY['gallery-filter'].file).toBe('gallery-filter');
  });
});

describe('initGalleryFilter com movimento reduzido', () => {
  let root;
  let api;
  beforeEach(() => {
    setReducedMotion(window, true);
    root = build();
    api = initGalleryFilter(root);
  });
  afterEach(() => api.destroy());

  it('filtra na hora, marca aria-pressed, avisa e separa o grupo do lightbox', () => {
    document.querySelector('[data-gallery-filter="2026"]').click();
    expect(visible()).toHaveLength(2);
    expect(document.querySelector('[data-gallery-filter="2026"]').getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('[data-gallery-filter="all"]').getAttribute('aria-pressed')).toBe('false');
    expect(document.querySelector('[data-gallery-status]').textContent).toBe('Mostrando 2 fotos do 5º Holy Place');
    const hidden = [...document.querySelectorAll('[data-gallery-item]')].filter((item) => item.hidden);
    expect(hidden.every((item) => item.querySelector('a').dataset.lightboxGroup === HIDDEN_GROUP)).toBe(true);
    expect(visible().every((item) => !item.querySelector('a').hasAttribute('data-lightbox-group'))).toBe(true);
    expect(document.querySelector('[data-gallery-grid]').dataset.state).toBeUndefined();
  });

  it('volta a mostrar tudo em "Todas"', () => {
    document.querySelector('[data-gallery-filter="holyzinho"]').click();
    expect(visible()).toHaveLength(1);
    document.querySelector('[data-gallery-filter="all"]').click();
    expect(visible()).toHaveLength(5);
    expect(document.querySelector('[data-gallery-status]').textContent).toBe('Mostrando 5 fotos');
  });

  it('ignora clique no filtro já ativo e em filtro desconhecido', () => {
    expect(api.select('all')).toBe(5);
    expect(api.select('inexistente')).toBe(5);
    document.body.click();
    expect(visible()).toHaveLength(5);
  });

  it('marca as fotos exibidas como reveladas (nada fica invisível depois do filtro)', () => {
    api.select('2026');
    expect(visible().every((item) => item.classList.contains('is-revealed'))).toBe(true);
  });
});

describe('initGalleryFilter com movimento', () => {
  let api;
  beforeEach(() => {
    vi.useFakeTimers();
    setReducedMotion(window, false);
    api = initGalleryFilter(build());
  });
  afterEach(() => {
    api.destroy();
    vi.useRealTimers();
  });

  it('sai, troca e entra em cascata', () => {
    const grid = document.querySelector('[data-gallery-grid]');
    api.select('2026');
    expect(grid.dataset.state).toBe('leaving');
    expect(visible()).toHaveLength(5);

    vi.advanceTimersByTime(LEAVE_MS);
    expect(grid.dataset.state).toBe('entering');
    expect(visible()).toHaveLength(2);
    const [first, second] = visible();
    expect(first.style.getPropertyValue('--enter-delay')).toBe('0ms');
    expect(second.style.getPropertyValue('--enter-delay')).toBe(`${ENTER_STEP_MS}ms`);

    vi.advanceTimersByTime(ENTER_MAX_STEPS * ENTER_STEP_MS + ENTER_DURATION_MS);
    expect(grid.dataset.state).toBeUndefined();
  });

  it('uma troca nova cancela a anterior', () => {
    api.select('2026');
    vi.advanceTimersByTime(LEAVE_MS / 2);
    api.select('holyzinho');
    vi.advanceTimersByTime(LEAVE_MS);
    expect(visible()).toHaveLength(1);
  });

  it('destroy cancela a troca pendente e solta o clique', () => {
    api.select('2026');
    api.destroy();
    vi.advanceTimersByTime(LEAVE_MS * 2);
    expect(visible()).toHaveLength(5);
    document.querySelector('[data-gallery-filter="holyzinho"]').click();
    expect(document.querySelector('[data-gallery-grid]').dataset.state).toBe('leaving');
  });
});

describe('initGalleryFilter sem estrutura', () => {
  it('não quebra quando falta a grade ou os botões', () => {
    document.body.innerHTML = '<div id="root"></div>';
    const api = initGalleryFilter(document.getElementById('root'));
    expect(api.select('x')).toBe(0);
    expect(() => api.destroy()).not.toThrow();
  });

  it('assume "todas" quando nenhum botão vem marcado e funciona sem aviso', () => {
    setReducedMotion(window, true);
    document.body.innerHTML = `<div id="root"><button data-gallery-filter="all">T</button><button data-gallery-filter="a">A</button>
      <ul data-gallery-grid><li data-gallery-item data-album="a"></li><li data-gallery-item data-album="b"></li></ul></div>`;
    const api = initGalleryFilter(document.getElementById('root'));
    expect(api.select('a')).toBe(1);
    expect(visible()).toHaveLength(1);
  });
});
