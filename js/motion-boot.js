// Marca o documento para o sistema de movimento ANTES da primeira pintura (script clássico, sem defer).
// Sem esta marca, o CSS não esconde nada: sem JS (ou com falha de carga), todo o conteúdo fica visível.
(function bootMotion(win, doc) {
  var root = doc.documentElement;
  var canObserve = 'IntersectionObserver' in win;
  var reduced = typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!canObserve || reduced) return;

  root.classList.add('js-motion');
  // Rede de segurança: se o módulo principal não assumir em 4 s, mostra tudo.
  win.setTimeout(function releaseIfStuck() {
    if (!root.hasAttribute('data-motion-ready')) root.classList.remove('js-motion');
  }, 4000);
})(window, document);
