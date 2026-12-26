// Filtro de álbuns da galeria: botões com aria-pressed, troca suave das fotos e aviso para leitor de tela.
//
// Contrato de marcação (o CSS está em css/pages/gallery.css):
//   <div data-module="lightbox gallery-filter">                 contêiner único (filtro + grade)
//     <button data-gallery-filter="all|<álbum>" data-status=" do 5º Holy Place" aria-pressed="true|false">
//     <p data-gallery-status role="status">
//     <ul data-gallery-grid> <li data-gallery-item data-album="<álbum>"> ... </li> </ul>
//   </div>
// As fotos fora do filtro ganham `hidden` e o link `[data-lightbox-item]` recebe `data-lightbox-group="off"`: o lightbox (T08) navega só pelo
// grupo do item clicado, então a sequência ampliada acompanha o que está na tela.
// Sem JS, todas as fotos ficam visíveis e cada uma abre a imagem grande por link.

export const FILTER_ALL = 'all';
export const LEAVE_MS = 220;
export const ENTER_STEP_MS = 45;
export const ENTER_MAX_STEPS = 10;
export const ENTER_DURATION_MS = 600;
export const HIDDEN_GROUP = 'off';
export const LEAVING_STATE = 'leaving';
export const ENTERING_STATE = 'entering';

const REVEALED_CLASS = 'is-revealed';

/** Texto do aviso para leitor de tela: "Mostrando 17 fotos do 5º Holy Place". */
export function statusMessage(count, suffix = '') {
  return `Mostrando ${count} ${count === 1 ? 'foto' : 'fotos'}${suffix}`;
}

const prefersReducedMotion = (win) => Boolean(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/**
 * @param {HTMLElement} root contêiner com os botões, o aviso e a grade
 * @returns {{ select: (filter: string) => number, destroy: () => void }}
 */
export function initGalleryFilter(root) {
  const win = root.ownerDocument.defaultView;
  const grid = root.querySelector('[data-gallery-grid]');
  const buttons = [...root.querySelectorAll('[data-gallery-filter]')];
  const items = [...root.querySelectorAll('[data-gallery-item]')];
  const status = root.querySelector('[data-gallery-status]');
  if (!grid || buttons.length === 0 || items.length === 0) return { select: () => 0, destroy() {} };

  let current = buttons.find((button) => button.getAttribute('aria-pressed') === 'true')?.dataset.galleryFilter ?? FILTER_ALL;
  let timers = [];

  const later = (callback, ms) => {
    const id = win.setTimeout(callback, ms);
    timers.push(id);
  };
  const clearTimers = () => {
    timers.forEach((id) => win.clearTimeout(id));
    timers = [];
  };

  const matches = (item, filter) => filter === FILTER_ALL || item.dataset.album === filter;

  /** Troca o que aparece; devolve a quantidade de fotos visíveis. */
  function apply(filter, animate) {
    let shown = 0;
    for (const item of items) {
      const visible = matches(item, filter);
      item.hidden = !visible;
      const trigger = item.querySelector('[data-lightbox-item]') ?? item;
      if (visible) {
        trigger.removeAttribute('data-lightbox-group');
        // Fotos que ainda esperavam a revelação ao rolar já entram pela animação do filtro.
        item.classList.add(REVEALED_CLASS);
        item.style.setProperty('--enter-delay', `${Math.min(shown, ENTER_MAX_STEPS) * ENTER_STEP_MS}ms`);
        shown += 1;
      } else {
        trigger.dataset.lightboxGroup = HIDDEN_GROUP;
      }
    }
    if (animate) {
      grid.dataset.state = ENTERING_STATE;
      later(() => { delete grid.dataset.state; }, ENTER_MAX_STEPS * ENTER_STEP_MS + ENTER_DURATION_MS);
    } else {
      delete grid.dataset.state;
    }
    return shown;
  }

  function select(filter) {
    const button = buttons.find((candidate) => candidate.dataset.galleryFilter === filter);
    if (!button || filter === current) return items.filter((item) => !item.hidden).length;
    clearTimers();
    current = filter;
    buttons.forEach((candidate) => candidate.setAttribute('aria-pressed', String(candidate === button)));

    const count = items.filter((item) => matches(item, filter)).length;
    if (status) status.textContent = statusMessage(count, button.dataset.status ?? '');

    if (prefersReducedMotion(win)) {
      apply(filter, false);
    } else {
      grid.dataset.state = LEAVING_STATE;
      later(() => apply(filter, true), LEAVE_MS);
    }
    return count;
  }

  const onClick = (event) => {
    const button = event.target.closest?.('[data-gallery-filter]');
    if (button && root.contains(button)) select(button.dataset.galleryFilter);
  };
  root.addEventListener('click', onClick);

  return {
    select,
    destroy() {
      clearTimers();
      root.removeEventListener('click', onClick);
    },
  };
}
