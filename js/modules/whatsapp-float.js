// Estados globais da navegação do celular, em atributos do <html> que o CSS lê:
//   data-past-hero       o CTA (ou o hero) saiu pela parte de cima: libera o WhatsApp flutuante e o CTA do dock
//   data-footer-visible  o rodapé (que já tem o WhatsApp) está na tela: o botão flutuante some
//   data-menu-open       a folha de menu está aberta: o botão flutuante some
// Regras do plan.md §6.

/**
 * @param {HTMLElement} floatLink o botão flutuante (`[data-module="whatsapp"]`)
 * @returns {{ destroy: () => void }}
 */
export function initWhatsappFloat(floatLink) {
  const doc = floatLink.ownerDocument;
  const win = doc.defaultView;
  const root = doc.documentElement;
  const observers = [];
  const cleanups = [];

  const hero = doc.querySelector('[data-hero-cta]') ?? doc.querySelector('[data-hero]');
  if (!hero || !win || !('IntersectionObserver' in win)) {
    root.setAttribute('data-past-hero', '');
  } else {
    const heroObserver = new win.IntersectionObserver((entries) => {
      // Aparelho ocupado entrega vários avisos juntos: só o último vale.
      const entry = entries.at(-1);
      // "Passou do hero" = saiu pelo topo; antes de chegar (abaixo da tela) não conta.
      const passed = !entry.isIntersecting && entry.boundingClientRect.bottom < 0;
      root.toggleAttribute('data-past-hero', passed);
    });
    heroObserver.observe(hero);
    observers.push(heroObserver);
  }

  const footer = doc.querySelector('.site-footer');
  if (footer && win && 'IntersectionObserver' in win) {
    const footerObserver = new win.IntersectionObserver((entries) => {
      root.toggleAttribute('data-footer-visible', entries.at(-1).isIntersecting);
    });
    footerObserver.observe(footer);
    observers.push(footerObserver);
  }

  const setMenu = (open) => () => root.toggleAttribute('data-menu-open', open);
  const onShow = setMenu(true);
  const onHide = setMenu(false);
  doc.addEventListener('show.bs.offcanvas', onShow);
  doc.addEventListener('hidden.bs.offcanvas', onHide);
  cleanups.push(() => doc.removeEventListener('show.bs.offcanvas', onShow), () => doc.removeEventListener('hidden.bs.offcanvas', onHide));

  return {
    destroy() {
      observers.forEach((observer) => observer.disconnect());
      cleanups.forEach((cleanup) => cleanup());
    },
  };
}
