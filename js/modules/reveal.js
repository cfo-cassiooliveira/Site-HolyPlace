// Revelação ao rolar e contadores animados.
//
// Contrato de marcação (o CSS está em css/components/motion.css):
//   [data-reveal="up|down|left|right|scale|fade"]  revela o próprio elemento (padrão: sobe um pouco)
//   [data-reveal-delay="200"]                       atraso extra em ms
//   [data-reveal-stagger="up|..."]                  revela os filhos diretos em sequência (escalonado)
//   [data-count="1200"] + data-count-prefix/-suffix número que sobe de 0 até o valor (texto final já no HTML)
//
// Sem JS, ou com `prefers-reduced-motion: reduce`, nada é escondido e nada anima.

export const STAGGER_STEP_MS = 90;
export const STAGGER_MAX_STEPS = 8;
export const REVEAL_DURATION_MS = 800;
export const COUNT_DURATION_MS = 1600;
export const MOTION_CLASS = 'js-motion';
export const REVEALED_CLASS = 'is-revealed';
export const REVEALING_CLASS = 'is-revealing';

const prefersReducedMotion = (win) => Boolean(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function revealElement(el, delayMs, win) {
  el.style.setProperty('--reveal-delay', `${delayMs}ms`);
  el.classList.add(REVEALING_CLASS, REVEALED_CLASS);
  // Terminada a transição, o elemento volta aos próprios estilos (hover de cards, por exemplo).
  win.setTimeout(() => {
    el.classList.remove(REVEALING_CLASS);
    el.style.removeProperty('--reveal-delay');
  }, delayMs + REVEAL_DURATION_MS + 100);
}

function revealUnit(unit, win) {
  if (unit.hasAttribute('data-reveal-stagger')) {
    [...unit.children].forEach((child, index) => {
      revealElement(child, Math.min(index, STAGGER_MAX_STEPS) * STAGGER_STEP_MS, win);
    });
    unit.classList.add(REVEALED_CLASS);
    return;
  }
  revealElement(unit, Number(unit.dataset.revealDelay) || 0, win);
}

/**
 * @param {ParentNode} root
 * @returns {{ observed: number, destroy: () => void }}
 */
export function initReveal(root) {
  const doc = root.ownerDocument ?? root;
  const win = doc.defaultView;
  const motionOn = doc.documentElement.classList.contains(MOTION_CLASS);
  if (!win || !motionOn || !('IntersectionObserver' in win)) return { observed: 0, destroy() {} };

  // Filhos de um contêiner escalonado são revelados pelo contêiner, nunca sozinhos.
  const units = [...root.querySelectorAll('[data-reveal], [data-reveal-stagger]')]
    .filter((el) => !el.parentElement?.closest('[data-reveal-stagger]') || el.hasAttribute('data-reveal-stagger'));

  const observer = new win.IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      revealUnit(entry.target, win);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
  units.forEach((unit) => observer.observe(unit));

  return { observed: units.length, destroy: () => observer.disconnect() };
}

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

function formatCount(value, el, formatter) {
  return `${el.dataset.countPrefix ?? ''}${formatter.format(value)}${el.dataset.countSuffix ?? ''}`;
}

/**
 * Contadores: o texto final já está no HTML; com movimento, volta a 0 e sobe ao entrar na tela.
 * @param {ParentNode} root
 * @returns {{ observed: number, destroy: () => void }}
 */
export function initCounters(root) {
  const doc = root.ownerDocument ?? root;
  const win = doc.defaultView;
  if (!win || prefersReducedMotion(win) || !('IntersectionObserver' in win)) return { observed: 0, destroy() {} };

  const formatter = new win.Intl.NumberFormat('pt-BR');
  const counters = [...root.querySelectorAll('[data-count]')]
    .filter((el) => Number.isFinite(Number(el.dataset.count)));
  const frames = new Set();

  const animate = (el) => {
    const target = Number(el.dataset.count);
    const startedAt = win.performance.now();
    const step = (now) => {
      const progress = Math.min((now - startedAt) / COUNT_DURATION_MS, 1);
      el.textContent = formatCount(Math.round(target * easeOutCubic(progress)), el, formatter);
      if (progress < 1) frames.add(win.requestAnimationFrame(step));
    };
    frames.add(win.requestAnimationFrame(step));
  };

  const observer = new win.IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      animate(entry.target);
    }
  }, { threshold: 0.4 });

  counters.forEach((el) => {
    el.textContent = formatCount(0, el, formatter);
    observer.observe(el);
  });

  return {
    observed: counters.length,
    destroy() {
      observer.disconnect();
      frames.forEach((id) => win.cancelAnimationFrame(id));
    },
  };
}
