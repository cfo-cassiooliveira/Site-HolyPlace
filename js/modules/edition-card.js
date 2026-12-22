// Cartão da próxima edição na Home: lê o estado (T05) a partir de #edition-data e o expõe ao CSS.
// Sem data confirmada o estado é "soon" (texto "em breve" já está no HTML); com data futura, mostra a contagem.

import { readEditionData } from './actions.js';
import { getEditionState, EDITION_STATES } from './edition-state.js';

/**
 * @param {ParentNode} root
 * @param {Date | number} [now] instante injetável nos testes
 * @returns {string | null} estado aplicado ou null quando a Home não tem o cartão
 */
export function initEditionCard(root = document, now = new Date()) {
  const card = root.querySelector('[data-edition-card]');
  if (!card) return null;
  const doc = card.ownerDocument;
  const state = getEditionState(readEditionData(doc), now);
  card.dataset.editionState = state;
  const countdown = card.querySelector('[data-edition-countdown]');
  if (countdown) countdown.hidden = state !== EDITION_STATES.SCHEDULED;
  return state;
}
