// Cola entre o HTML e os módulos de edição: contagem regressiva, compartilhar e "Salvar a data".
// Os dados da edição vêm do bloco <script type="application/json" id="edition-data"> (contrato do T13).

import { startCountdown } from './countdown.js';
import { parseInstant } from './edition-state.js';
import { canSaveDate, saveDate } from './ics.js';
import { copyLink, shareNative, SHARE_STATUS } from './share.js';

/** Lê os dados da edição; ausente ou inválido vira `null` (os botões dependentes ficam de fora). */
export function readEditionData(doc) {
  const node = doc.getElementById('edition-data');
  if (!node) return null;
  try {
    return JSON.parse(node.textContent);
  } catch {
    return null;
  }
}

function showStatus(el, attribute, message) {
  const target = el.dataset[attribute] ? el.ownerDocument.getElementById(el.dataset[attribute]) : null;
  if (target && message) target.textContent = message;
}

/** Contagem regressiva até `startDate` (ou `data-countdown-target`). */
export function initCountdown(el) {
  const doc = el.ownerDocument;
  const target = parseInstant(readEditionData(doc)?.startDate ?? el.dataset.countdownTarget);
  if (target === null) return null;
  return startCountdown(el, {
    target,
    onExpire: () => el.dispatchEvent(new doc.defaultView.CustomEvent('countdown:expire', { bubbles: true })),
  });
}

/** Compartilhar: folha do sistema; sem suporte ou com falha, copia o link e avisa. */
export function initShare(el) {
  const doc = el.ownerDocument;
  const win = doc.defaultView;
  const handler = async () => {
    const url = el.dataset.shareUrl ?? doc.querySelector('link[rel="canonical"]')?.href ?? win.location.href;
    const content = { title: el.dataset.shareTitle ?? doc.title, text: el.dataset.shareText, url };
    const shared = await shareNative(content, { navigator: win.navigator });
    if (shared.status === SHARE_STATUS.SHARED || shared.status === SHARE_STATUS.CANCELLED) return;
    const copied = await copyLink(url, { navigator: win.navigator, document: doc }, { container: el.parentElement });
    showStatus(el, 'shareStatus', copied.message);
  };
  el.addEventListener('click', handler);
  return { destroy: () => el.removeEventListener('click', handler) };
}

/** "Salvar a data": baixa o .ics; sem início e fim confirmados, o botão nem aparece (RN-02). */
export function initSaveDate(el) {
  const doc = el.ownerDocument;
  const win = doc.defaultView;
  const edition = readEditionData(doc);
  if (!edition || !canSaveDate(edition)) {
    el.hidden = true;
    return null;
  }
  const handler = () => {
    const result = saveDate(edition, { window: win, document: doc, dateText: el.dataset.dateText ?? '' });
    showStatus(el, 'icsStatus', result.message);
  };
  el.addEventListener('click', handler);
  return { destroy: () => el.removeEventListener('click', handler) };
}
