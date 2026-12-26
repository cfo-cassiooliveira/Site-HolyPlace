// Cabeçalho que compacta ao rolar. Usa uma sentinela no topo da página (IntersectionObserver),
// sem ouvinte de `scroll`: quando a sentinela sai da tela, o cabeçalho ganha fundo e encolhe.

export const COMPACT_CLASS = 'is-compact';
export const SENTINEL_CLASS = 'scroll-sentinel';

/**
 * @param {HTMLElement} header elemento `[data-site-header]`
 * @returns {{ destroy: () => void }}
 */
export function initNav(header) {
  const doc = header.ownerDocument;
  const win = doc.defaultView;
  if (!win || !('IntersectionObserver' in win)) return { destroy() {} };

  const sentinel = doc.createElement('div');
  sentinel.className = SENTINEL_CLASS;
  sentinel.setAttribute('aria-hidden', 'true');
  doc.body.prepend(sentinel);

  const observer = new win.IntersectionObserver(([entry]) => {
    header.classList.toggle(COMPACT_CLASS, !entry.isIntersecting);
  });
  observer.observe(sentinel);

  return {
    destroy() {
      observer.disconnect();
      sentinel.remove();
    },
  };
}
