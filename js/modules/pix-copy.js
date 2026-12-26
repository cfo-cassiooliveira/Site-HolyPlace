// Botão "Copiar chave PIX" da página Apoie (US-15).
//
// Contrato de marcação (o CSS está em css/pages/support.css):
//   <div data-module="pix" data-state="idle">
//     <p data-pix-key>…chave…</p>                  texto selecionável; data-pix-value (se houver) é o que vai para a área de transferência
//     <button data-pix-copy hidden>…</button>      sem JS fica escondido e a chave segue visível como texto
//     <p data-pix-status role="status">…</p>       região anunciada pelo leitor de tela
//     <div data-pix-fallback></div>                (opcional) recebe o campo de cópia manual
//   </div>
// O estado visual vive em `data-state` no contêiner: idle | copied | manual.

import { COPY_STATUS, copyPixKey } from './share.js';

export const STATE_RESET_MS = 3200;
// Pequeno atraso para o leitor de tela reanunciar a mesma mensagem numa segunda cópia.
export const ANNOUNCE_DELAY_MS = 60;

/**
 * @param {Element} root contêiner com `data-pix-key`, `data-pix-copy` e `data-pix-status`
 * @returns {{ destroy: () => void } | null} `null` quando faltam a chave ou o botão
 */
export function initPixCopy(root) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const keyEl = root.querySelector('[data-pix-key]');
  const button = root.querySelector('[data-pix-copy]');
  const status = root.querySelector('[data-pix-status]');
  if (!keyEl || !button) return null;

  const fallbackHost = root.querySelector('[data-pix-fallback]') ?? root;
  let resetTimer = null;
  let announceTimer = null;

  const setState = (state) => {
    root.dataset.state = state;
  };

  const announce = (message) => {
    if (!status) return;
    status.textContent = '';
    win.clearTimeout(announceTimer);
    announceTimer = win.setTimeout(() => {
      status.textContent = message;
    }, ANNOUNCE_DELAY_MS);
  };

  const handler = async () => {
    win.clearTimeout(resetTimer);
    fallbackHost.querySelector('.copy-fallback')?.remove();
    const result = await copyPixKey(keyEl.dataset.pixValue ?? keyEl.textContent.trim(), { navigator: win.navigator, document: doc }, { container: fallbackHost });
    announce(result.message);
    if (result.status === COPY_STATUS.COPIED) {
      setState('copied');
      resetTimer = win.setTimeout(() => setState('idle'), STATE_RESET_MS);
    } else {
      // Sem permissão para copiar: o campo selecionado fica na tela até a pessoa copiar à mão.
      setState('manual');
    }
  };

  button.hidden = false;
  setState('idle');
  button.addEventListener('click', handler);

  return {
    destroy() {
      win.clearTimeout(resetTimer);
      win.clearTimeout(announceTimer);
      button.removeEventListener('click', handler);
    },
  };
}
