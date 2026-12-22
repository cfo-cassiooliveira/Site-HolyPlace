// Letreiro (marquee) infinito feito só de CSS + cópias do grupo.
// Marcação: <div class="marquee" data-marquee><div class="marquee__track"><ul class="marquee__group">…</ul></div></div>
// Sem JS (ou com movimento reduzido) o grupo fica parado e quebra em várias linhas, todo visível.

export const RUNNING_CLASS = 'is-running';
export const MIN_SECONDS = 24;
export const PX_PER_SECOND = 55;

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
    started += 1;
  });
  return { started };
}
