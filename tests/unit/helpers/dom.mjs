// Utilitários de teste: IntersectionObserver falso (jsdom não tem) e matchMedia controlável.
import { vi } from 'vitest';


/** Instala um IntersectionObserver falso na janela e devolve as instâncias criadas. */
export function installObserver(win) {
  const instances = [];
  win.IntersectionObserver = class {
    constructor(callback, options) {
      this.callback = callback;
      this.options = options;
      this.observed = new Set();
      this.disconnect = vi.fn(() => this.observed.clear());
      instances.push(this);
    }

    observe(el) { this.observed.add(el); }

    unobserve(el) { this.observed.delete(el); }

    /** Dispara o callback para os alvos informados. */
    emit(entries) { this.callback(entries, this); }
  };
  return instances;
}

export function setReducedMotion(win, reduced) {
  win.matchMedia = vi.fn(() => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
}

export function freshDom(html = '') {
  document.documentElement.className = '';
  document.documentElement.removeAttribute('data-past-hero');
  document.documentElement.removeAttribute('data-footer-visible');
  document.documentElement.removeAttribute('data-menu-open');
  document.body.innerHTML = html;
  return window;
}
