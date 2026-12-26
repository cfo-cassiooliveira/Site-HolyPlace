// Faixa de rolagem horizontal da Home (galeria-faixa): scroll-snap nativo + botões + arrasto com o mouse.
// Nada depende de gesto: os botões "Anterior" e "Próximo" e as setas do teclado (faixa focável) rolam igual.
//
// Contrato de marcação:
//   <div data-strip>
//     <ul data-strip-track tabindex="0" aria-label="...">…</ul>
//     <div data-strip-controls hidden><button data-strip-prev>…</button><button data-strip-next>…</button></div>
//   </div>
// Os controles nascem com `hidden` e só aparecem com JS e quando há mais conteúdo do que cabe na tela.
// A posição (0 a 1) vai para a variável CSS `--strip-progress` do contêiner (barra de progresso).

export const EDGE_TOLERANCE_PX = 2;
export const DRAG_THRESHOLD_PX = 6;
export const STEP_RATIO = 0.8;

/**
 * Estado da rolagem a partir das medidas do trilho.
 * @param {{ scrollLeft: number, clientWidth: number, scrollWidth: number }} metrics
 */
export function getStripState({ scrollLeft, clientWidth, scrollWidth }) {
  const max = Math.max(0, scrollWidth - clientWidth);
  const position = Math.abs(scrollLeft);
  return {
    scrollable: max > EDGE_TOLERANCE_PX,
    atStart: position <= EDGE_TOLERANCE_PX,
    atEnd: position >= max - EDGE_TOLERANCE_PX,
    progress: max === 0 ? 1 : Math.min(1, Math.max(0, position / max)),
  };
}

function setDisabled(button, disabled) {
  if (!button) return;
  button.setAttribute('aria-disabled', String(disabled));
}

/** Liga uma faixa. Devolve `destroy` para soltar os ouvintes. */
function initStrip(strip, win) {
  const track = strip.querySelector('[data-strip-track]');
  if (!track) return null;
  const controls = strip.querySelector('[data-strip-controls]');
  const prev = strip.querySelector('[data-strip-prev]');
  const next = strip.querySelector('[data-strip-next]');
  const reduced = () => Boolean(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  const update = () => {
    const state = getStripState(track);
    strip.dataset.stripScrollable = String(state.scrollable);
    if (controls) controls.hidden = !state.scrollable;
    setDisabled(prev, state.atStart);
    setDisabled(next, state.atEnd);
    strip.style.setProperty('--strip-progress', state.progress.toFixed(3));
  };

  const step = (direction) => () => {
    const state = getStripState(track);
    if ((direction < 0 && state.atStart) || (direction > 0 && state.atEnd)) return;
    track.scrollBy({ left: direction * track.clientWidth * STEP_RATIO, behavior: reduced() ? 'auto' : 'smooth' });
  };
  const onPrev = step(-1);
  const onNext = step(1);
  prev?.addEventListener('click', onPrev);
  next?.addEventListener('click', onNext);

  // Arrasto só com mouse: no toque, o rolar nativo já funciona; no teclado, as setas da faixa focável.
  let drag = null;
  const onMove = (event) => {
    if (!drag) return;
    const delta = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(delta) < DRAG_THRESHOLD_PX) return;
    if (!drag.moved) {
      drag.moved = true;
      track.classList.add('is-dragging');
    }
    track.scrollLeft = drag.startScroll - delta;
  };
  const onUp = () => {
    if (!drag) return;
    const { moved } = drag;
    drag = null;
    win.removeEventListener('pointermove', onMove);
    win.removeEventListener('pointerup', onUp);
    win.removeEventListener('pointercancel', onUp);
    track.classList.remove('is-dragging');
    // Quem arrastou não queria clicar: engole o clique que vem logo depois do soltar.
    if (moved) track.addEventListener('click', (click) => click.preventDefault(), { capture: true, once: true });
  };
  const onDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { startX: event.clientX, startScroll: track.scrollLeft, moved: false };
    win.addEventListener('pointermove', onMove);
    win.addEventListener('pointerup', onUp);
    win.addEventListener('pointercancel', onUp);
  };
  const onDragStart = (event) => event.preventDefault();
  track.addEventListener('pointerdown', onDown);
  track.addEventListener('dragstart', onDragStart);

  track.addEventListener('scroll', update, { passive: true });
  const resizeObserver = 'ResizeObserver' in win ? new win.ResizeObserver(update) : null;
  resizeObserver?.observe(track);
  win.addEventListener('resize', update);
  update();

  return {
    destroy() {
      prev?.removeEventListener('click', onPrev);
      next?.removeEventListener('click', onNext);
      track.removeEventListener('pointerdown', onDown);
      track.removeEventListener('dragstart', onDragStart);
      track.removeEventListener('scroll', update);
      resizeObserver?.disconnect();
      win.removeEventListener('resize', update);
      onUp();
    },
  };
}

/**
 * @param {ParentNode} root
 * @returns {{ started: number, destroy: () => void }}
 */
export function initStrips(root = document) {
  const doc = root.ownerDocument ?? root;
  const win = doc.defaultView;
  if (!win) return { started: 0, destroy() {} };
  const handles = [...root.querySelectorAll('[data-strip]')].map((strip) => initStrip(strip, win)).filter(Boolean);
  return { started: handles.length, destroy: () => handles.forEach((handle) => handle.destroy()) };
}
