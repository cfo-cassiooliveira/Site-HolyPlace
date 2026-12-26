// Letreiro (marquee) infinito feito só de CSS + cópias do grupo.
// Marcação: <div class="marquee" data-marquee><div class="marquee__track"><ul class="marquee__group">…</ul></div></div>
// Sem JS (ou com movimento reduzido) o grupo fica parado e quebra em várias linhas, todo visível.
//
// Pausa (WCAG 2.2.2), sem botão visível: o CSS pausa com o mouse em cima e com foco dentro; este módulo acrescenta o
// alternar por toque/clique e por Enter/Espaço (classe is-paused). Semântica: o contêiner vira role="group" focável
// (tabindex=0) com rótulo e uma dica oculta (aria-describedby) que diz como pausar; role="button" esconderia os itens do
// letreiro da tecnologia assistiva e aria-pressed só vale em botão. Por isso o estado vai na dica, que é um role="status"
// (anunciado só quando muda). As cópias do grupo para o laço seguem aria-hidden e inert.

export const RUNNING_CLASS = 'is-running';
export const MIN_SECONDS = 24;
export const PX_PER_SECOND = 55;
export const PAUSED_CLASS = 'is-paused';
export const HINTS = Object.freeze({
  running: 'Letreiro em movimento. Toque ou pressione Enter ou Espaço para pausar.',
  paused: 'Letreiro pausado. Toque ou pressione Enter ou Espaço para retomar.',
});
const DEFAULT_LABEL = 'Letreiro';
const INTERACTIVE = 'a, button, input, select, textarea, summary';

let hintCount = 0;

/** Liga o alternar pausa/retoma no letreiro e expõe o estado para tecnologia assistiva. */
export function initPauseControl(marquee) {
  const doc = marquee.ownerDocument;
  hintCount += 1;
  const hint = doc.createElement('span');
  hint.id = `marquee-hint-${hintCount}`;
  hint.className = 'visually-hidden';
  hint.setAttribute('role', 'status');
  marquee.append(hint);

  marquee.setAttribute('role', 'group');
  marquee.setAttribute('tabindex', '0');
  marquee.setAttribute('aria-roledescription', 'letreiro');
  marquee.setAttribute('aria-label', marquee.dataset.marqueeLabel || DEFAULT_LABEL);
  marquee.setAttribute('aria-describedby', hint.id);

  const render = () => {
    hint.textContent = marquee.classList.contains(PAUSED_CLASS) ? HINTS.paused : HINTS.running;
  };
  const toggle = () => {
    marquee.classList.toggle(PAUSED_CLASS);
    render();
  };
  // Texto do status só muda a partir do primeiro uso: o estado inicial já vem pela dica (aria-describedby).
  hint.textContent = HINTS.running;

  marquee.addEventListener('click', (event) => {
    if (event.target.closest?.(INTERACTIVE)) return;
    toggle();
  });
  marquee.addEventListener('keydown', (event) => {
    if (event.target !== marquee || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    toggle();
  });
  return { toggle };
}

/**
 * Quantas cópias do grupo são necessárias para o trilho cobrir a tela + um grupo (laço contínuo).
 */
export function copiesNeeded(groupWidth, viewportWidth) {
  if (!(groupWidth > 0)) return 2;
  return Math.max(2, Math.ceil(viewportWidth / groupWidth) + 1);
}

/**
 * @param {ParentNode} root
 * @returns {{ started: number }}
 */
export function initMarquee(root) {
  const doc = root.ownerDocument ?? root;
  const win = doc.defaultView;
  const reduced = win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (!win || reduced) return { started: 0 };

  let started = 0;
  root.querySelectorAll('[data-marquee]').forEach((marquee) => {
    const track = marquee.querySelector('.marquee__track');
    const group = track?.querySelector('.marquee__group');
    if (!track || !group || marquee.classList.contains(RUNNING_CLASS)) return;

    const copies = copiesNeeded(group.getBoundingClientRect().width, win.innerWidth);
    for (let i = 1; i < copies; i += 1) {
      const clone = group.cloneNode(true);
      // Cópias são só visuais: fora da leitura de tela e do foco do teclado.
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('inert', '');
      track.append(clone);
    }
    const seconds = Math.max(MIN_SECONDS, (group.getBoundingClientRect().width || 0) / PX_PER_SECOND);
    marquee.style.setProperty('--marquee-shift', `${(-100 / copies).toFixed(4)}%`);
    marquee.style.setProperty('--marquee-duration', `${seconds.toFixed(1)}s`);
    marquee.classList.add(RUNNING_CLASS);
    initPauseControl(marquee);
    started += 1;
  });
  return { started };
}
