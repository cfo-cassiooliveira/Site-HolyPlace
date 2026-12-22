// Controle "Pausar animações" (WCAG 2.2.2): pausa todo movimento contínuo da página e lembra a escolha na aba.
// Marcação: <button data-module="motion-toggle" hidden aria-pressed="false">…<span data-motion-label>…</span></button>
// Sem JS o botão fica oculto (`hidden`); com prefers-reduced-motion já não existe animação, então também fica oculto.

export const STORAGE_KEY = 'holyplace-motion';
export const LABELS = Object.freeze({ pause: 'Pausar animações', resume: 'Retomar animações' });
const ICONS = Object.freeze({ pause: '#i-pause', resume: '#i-play' });
// Indicadores de carregamento informam um estado real: continuam girando.
const ESSENTIAL = '[data-embed-state="loading"], [data-motion-essential]';

/** Em navegadores com cookies bloqueados, só ler sessionStorage já lança erro. */
function getStorage(win) {
  try {
    return win.sessionStorage;
  } catch {
    return undefined;
  }
}

/** Lê a escolha guardada; sessionStorage pode estar bloqueado, então falha em silêncio. */
export function readStoredPause(storage) {
  try {
    return storage?.getItem(STORAGE_KEY) === 'paused';
  } catch {
    return false;
  }
}

function storePause(storage, paused) {
  try {
    if (paused) storage?.setItem(STORAGE_KEY, 'paused');
    else storage?.removeItem(STORAGE_KEY);
  } catch {
    // Sem armazenamento a escolha vale só para esta página.
  }
}

/** Animação contínua = repete para sempre e não é um indicador de carregamento. */
export function isContinuous(animation) {
  const iterations = animation.effect?.getComputedTiming?.().iterations;
  if (iterations !== Infinity) return false;
  const target = animation.effect?.target;
  return !(target?.closest?.(ESSENTIAL));
}

/**
 * @param {HTMLButtonElement} button
 * @returns {{ paused: () => boolean }}
 */
export function initMotionToggle(button) {
  const doc = button.ownerDocument;
  const win = doc.defaultView;
  const root = doc.documentElement;
  const label = button.querySelector('[data-motion-label]');
  const icon = button.querySelector('use');
  const held = new Set();
  const storage = getStorage(win);
  let paused = readStoredPause(storage);

  const continuous = () => (typeof doc.getAnimations === 'function' ? doc.getAnimations().filter(isContinuous) : []);

  function holdAnimations() {
    for (const animation of continuous()) {
      if (animation.playState === 'running') {
        animation.pause();
        held.add(animation);
      }
    }
  }

  function releaseAnimations() {
    for (const animation of held) animation.play();
    held.clear();
  }

  function render() {
    const key = paused ? 'resume' : 'pause';
    button.setAttribute('aria-pressed', String(paused));
    if (label) label.textContent = LABELS[key];
    icon?.setAttribute('href', ICONS[key]);
    root.toggleAttribute('data-motion-paused', paused);
  }

  function apply() {
    render();
    if (paused) holdAnimations();
    else releaseAnimations();
  }

  button.addEventListener('click', () => {
    paused = !paused;
    storePause(storage, paused);
    apply();
  });

  // Animações que começam depois (letreiro clonado pelo JS, seção que entra na tela) também nascem pausadas.
  doc.addEventListener('animationstart', () => {
    if (paused) holdAnimations();
  });

  const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const syncVisibility = () => {
    button.hidden = Boolean(reduced?.matches);
  };
  syncVisibility();
  reduced?.addEventListener?.('change', syncVisibility);

  apply();
  return { paused: () => paused };
}
