// Entrada da Home: liga o que é só dela (faixas de rolagem e cartão da próxima edição).
// Fica fora de js/main.js para não mexer no registro compartilhado entre as páginas.

import { initEditionCard } from './edition-card.js';
import { initStrips } from './strip.js';

/**
 * Ativa as folhas de estilo adiadas (abaixo da primeira dobra): saem de media="print" para "all"
 * sem bloquear a renderização do hero.
 * @returns {number} quantidade de folhas ativadas
 */
export function activateDeferredStyles(root = document) {
  const links = root.querySelectorAll('link[data-deferred-style]');
  links.forEach((link) => {
    link.media = 'all';
    link.removeAttribute('data-deferred-style');
  });
  return links.length;
}

/** Liga os módulos da Home num documento. */
export function initHome(root = document) {
  return { styles: activateDeferredStyles(root), strips: initStrips(root), edition: initEditionCard(root) };
}

if (typeof document !== 'undefined') {
  initHome(document);
}
