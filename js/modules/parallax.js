// Parallax leve: desloca o elemento `[data-parallax="0.12"]` em Y por transform (sem custo de layout).
// O elemento deve ser filho de um contêiner que recorta (overflow hidden); o CSS amplia a imagem
// (`--parallax-scale`) para a folga nunca deixar borda à mostra. Desligado com `prefers-reduced-motion`.

export const DEFAULT_SPEED = 0.12;
export const SCALE_MARGIN = 0.075;

/**
 * Deslocamento em px para um elemento cujo contêiner tem o retângulo dado.
 * Limitado à folga do `scale`, para nunca mostrar a borda da imagem.
 */
export function computeOffset(rect, viewportHeight, speed) {
  const centerDelta = rect.top + rect.height / 2 - viewportHeight / 2;
  const limit = rect.height * SCALE_MARGIN;
  return Math.max(-limit, Math.min(limit, -centerDelta * speed));
}

/**
 * @param {ParentNode} root
 * @returns {{ active: boolean, destroy: () => void }}
 */
export function initParallax(root) {
  const doc = root.ownerDocument ?? root;
  const win = doc.defaultView;
  const items = [...root.querySelectorAll('[data-parallax]')].filter((el) => el.parentElement);
  const reduced = win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  if (!win || items.length === 0 || reduced || !('IntersectionObserver' in win)) {
    return { active: false, destroy() {} };
  }

  // O observador vigia o contêiner (que não se move); o elemento animado é o filho.
  const byContainer = new Map(items.map((el) => [el.parentElement, el]));
  const visible = new Set();
  let frame = 0;

  const update = () => {
    frame = 0;
    const height = win.innerHeight;
    // Leituras primeiro, escritas depois: evita forçar layout em sequência.
    const offsets = [...visible].map((container) => {
      const el = byContainer.get(container);
      return [el, computeOffset(container.getBoundingClientRect(), height, Number(el.dataset.parallax) || DEFAULT_SPEED)];
    });
    offsets.forEach(([el, offset]) => el.style.setProperty('--parallax-y', `${offset.toFixed(1)}px`));
  };
  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(update);
  };

  const observer = new win.IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
    schedule();
  });
  byContainer.forEach((_, container) => observer.observe(container));
  win.addEventListener('scroll', schedule, { passive: true });
  win.addEventListener('resize', schedule);

  return {
    active: true,
    destroy() {
      observer.disconnect();
      win.removeEventListener('scroll', schedule);
      win.removeEventListener('resize', schedule);
      if (frame) win.cancelAnimationFrame(frame);
    },
  };
}
