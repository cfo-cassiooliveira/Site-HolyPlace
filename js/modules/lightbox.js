// Lightbox da galeria, sobre o Modal do Bootstrap 5.3.9.
// O Modal já cuida de Esc, foco preso no diálogo e rolagem do fundo. Ele só devolve o foco sozinho quando
// aberto pelo atributo data-bs-toggle; abrindo por JS (aqui) o retorno do foco é feito neste módulo.
// Ficam também aqui a navegação entre fotos, a legenda e o contador.

/** Textos visíveis (PT-BR), em um só lugar; podem ser substituídos pelo chamador. */
export const DEFAULT_LABELS = Object.freeze({
  /** Contador visual e acessível, ex.: "3 de 12". */
  counter: (position, total) => `${position} de ${total}`,
});

const KEY_PREVIOUS = 'ArrowLeft';
const KEY_NEXT = 'ArrowRight';

/**
 * Classe Modal do Bootstrap: na CDN ela vem em `window.bootstrap`; nos testes, é injetada.
 * @param {Window | undefined} win
 */
function resolveModalClass(win) {
  return win?.bootstrap?.Modal ?? null;
}

/**
 * Posição circular: depois da última foto vem a primeira, e antes da primeira vem a última.
 * @param {number} index
 * @param {number} step
 * @param {number} total
 */
export function wrapIndex(index, step, total) {
  return (((index + step) % total) + total) % total;
}

/**
 * Lê os dados de uma foto a partir do item da galeria (link ou botão).
 * Contrato: `data-lightbox-src` (ou `href`), `data-lightbox-alt`, `data-lightbox-caption` (opcional).
 * @param {HTMLElement} item
 */
export function readPhoto(item) {
  return {
    src: item.dataset.lightboxSrc || item.getAttribute('href') || '',
    alt: item.dataset.lightboxAlt ?? '',
    caption: item.dataset.lightboxCaption ?? '',
  };
}

/**
 * Liga o lightbox a uma galeria.
 *
 * Contrato de markup:
 * - `container`: elemento com `data-module="lightbox"`; os itens `[data-lightbox-item]` ficam dentro dele.
 *   Itens com o mesmo `data-lightbox-group` (ou sem o atributo) formam a sequência navegável.
 * - Diálogo (padrão: o primeiro `[data-lightbox-dialog]` do documento), um `.modal` do Bootstrap com:
 *   `[data-lightbox-image]` (img), `[data-lightbox-caption]`, `[data-lightbox-counter]`,
 *   `[data-lightbox-prev]`, `[data-lightbox-next]` e o botão de fechar com `data-bs-dismiss="modal"`.
 *
 * @param {HTMLElement} container
 * @param {object} [options]
 * @param {HTMLElement} [options.dialog] elemento do diálogo
 * @param {typeof import('bootstrap').Modal} [options.Modal] classe Modal (injeção; padrão `window.bootstrap.Modal`)
 * @param {typeof DEFAULT_LABELS} [options.labels]
 * @returns {{ open: (index: number, trigger?: HTMLElement) => void, next: () => void, previous: () => void, destroy: () => void }}
 */
export function initLightbox(container, options = {}) {
  const doc = container.ownerDocument;
  const win = doc.defaultView;
  const dialog = options.dialog ?? doc.querySelector('[data-lightbox-dialog]');
  const Modal = options.Modal ?? resolveModalClass(win);
  const labels = options.labels ?? DEFAULT_LABELS;

  if (!dialog) throw new Error('lightbox: dialog element [data-lightbox-dialog] not found');
  if (!Modal) throw new Error('lightbox: Bootstrap Modal class not available');

  const image = dialog.querySelector('[data-lightbox-image]');
  const caption = dialog.querySelector('[data-lightbox-caption]');
  const counter = dialog.querySelector('[data-lightbox-counter]');
  const previousButton = dialog.querySelector('[data-lightbox-prev]');
  const nextButton = dialog.querySelector('[data-lightbox-next]');
  if (!image) throw new Error('lightbox: image element [data-lightbox-image] not found');

  // Região viva: o leitor de tela anuncia "3 de 12" a cada troca de foto.
  counter?.setAttribute('aria-live', 'polite');
  counter?.setAttribute('aria-atomic', 'true');

  const modal = Modal.getOrCreateInstance(dialog);
  /** @type {HTMLElement[]} */
  let items = [];
  let index = 0;
  /** @type {HTMLElement | null} elemento que abriu o diálogo, para devolver o foco ao fechar */
  let origin = null;

  const groupOf = (item) => item.dataset.lightboxGroup ?? '';

  function collectGroup(trigger) {
    const group = groupOf(trigger);
    return [...container.querySelectorAll('[data-lightbox-item]')].filter((item) => groupOf(item) === group);
  }

  function render() {
    const photo = readPhoto(items[index]);
    image.dataset.state = 'loading';
    image.setAttribute('alt', photo.alt);
    image.setAttribute('src', photo.src);
    if (caption) caption.textContent = photo.caption;
    if (counter) counter.textContent = labels.counter(index + 1, items.length);
    const single = items.length < 2;
    if (previousButton) previousButton.hidden = single;
    if (nextButton) nextButton.hidden = single;
  }

  function go(step) {
    if (items.length < 2) return;
    index = wrapIndex(index, step, items.length);
    render();
  }

  function open(position, trigger) {
    items = trigger ? collectGroup(trigger) : [...container.querySelectorAll('[data-lightbox-item]')];
    if (items.length === 0) return;
    index = Math.min(Math.max(position, 0), items.length - 1);
    render();
    origin = trigger ?? items[index];
    modal.show(origin);
  }

  const onContainerClick = (event) => {
    const item = event.target.closest?.('[data-lightbox-item]');
    if (!item || !container.contains(item)) return;
    event.preventDefault();
    const group = collectGroup(item);
    open(group.indexOf(item), item);
  };

  const onKeydown = (event) => {
    if (event.key === KEY_PREVIOUS) {
      event.preventDefault();
      go(-1);
    } else if (event.key === KEY_NEXT) {
      event.preventDefault();
      go(1);
    }
  };

  const onHidden = () => {
    if (origin?.isConnected) origin.focus();
    origin = null;
  };
  const onPrevious = () => go(-1);
  const onNext = () => go(1);
  const onImageLoad = () => { image.dataset.state = 'loaded'; };
  const onImageError = () => { image.dataset.state = 'error'; };

  container.addEventListener('click', onContainerClick);
  dialog.addEventListener('keydown', onKeydown);
  dialog.addEventListener('hidden.bs.modal', onHidden);
  previousButton?.addEventListener('click', onPrevious);
  nextButton?.addEventListener('click', onNext);
  image.addEventListener('load', onImageLoad);
  image.addEventListener('error', onImageError);

  return {
    open,
    next: () => go(1),
    previous: () => go(-1),
    destroy() {
      container.removeEventListener('click', onContainerClick);
      dialog.removeEventListener('keydown', onKeydown);
      dialog.removeEventListener('hidden.bs.modal', onHidden);
      previousButton?.removeEventListener('click', onPrevious);
      nextButton?.removeEventListener('click', onNext);
      image.removeEventListener('load', onImageLoad);
      image.removeEventListener('error', onImageError);
    },
  };
}
