// Compartilhar e copiar (US-04; reutilizado para a chave PIX na página Apoie).
// `navigator`, `window` e `document` chegam por injeção para facilitar os testes.

/** Textos exibidos ao usuário (PT-BR), num só lugar para a revisão do Lucas. */
export const SHARE_MESSAGES = Object.freeze({
  linkCopied: 'Link copiado! Cola no seu story ou no grupo.',
  pixCopied: 'Chave PIX copiada. Deus abençoe sua oferta!',
  manualCopy: 'Segure para copiar',
  shareFailed: 'Não deu para abrir o compartilhamento. Use "Enviar no WhatsApp" ou "Copiar link".',
});

export const SHARE_STATUS = Object.freeze({
  SHARED: 'shared',
  CANCELLED: 'cancelled',
  UNSUPPORTED: 'unsupported',
  FAILED: 'failed',
});

export const COPY_STATUS = Object.freeze({
  COPIED: 'copied',
  MANUAL: 'manual',
});

/** True quando o navegador tem a Web Share API. */
export function canNativeShare(navigator) {
  return typeof navigator?.share === 'function';
}

/**
 * Link do WhatsApp com texto e URL já codificados.
 * @param {{ text?: string, url: string }} content
 */
export function buildWhatsAppUrl({ text, url }) {
  const message = [text, url].filter(Boolean).join(' ');
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/**
 * Abre a folha de compartilhamento do sistema.
 * Cancelar (AbortError) não é erro: a pessoa só desistiu.
 * @param {{ title?: string, text?: string, url: string }} content
 * @param {{ navigator: Navigator }} deps
 * @returns {Promise<{ status: string, message: string | null }>}
 */
export async function shareNative(content, { navigator }) {
  if (!canNativeShare(navigator)) return { status: SHARE_STATUS.UNSUPPORTED, message: null };
  try {
    await navigator.share(content);
    return { status: SHARE_STATUS.SHARED, message: null };
  } catch (error) {
    if (error?.name === 'AbortError') return { status: SHARE_STATUS.CANCELLED, message: null };
    return { status: SHARE_STATUS.FAILED, message: SHARE_MESSAGES.shareFailed };
  }
}

/**
 * Campo de texto somente leitura com o conteúdo selecionado, para copiar à mão.
 * Fica visível (não escondido) para o toque longo funcionar no celular.
 */
function showSelectedField(text, document, container) {
  const input = document.createElement('input');
  input.type = 'text';
  input.readOnly = true;
  input.value = text;
  input.className = 'form-control copy-fallback';
  input.setAttribute('aria-label', SHARE_MESSAGES.manualCopy);
  (container ?? document.body).appendChild(input);
  input.focus();
  input.select();
  return input;
}

/**
 * Copia um texto: Clipboard API; se negada, campo selecionado (e tentativa de `execCommand`).
 * @param {string} text
 * @param {{ navigator: Navigator, document: Document }} deps
 * @param {{ successMessage?: string, container?: Element }} [options]
 *   `container` recebe o campo de fallback (padrão: `document.body`).
 * @returns {Promise<{ status: string, message: string, field?: HTMLInputElement }>}
 */
export async function copyText(text, { navigator, document }, options = {}) {
  const successMessage = options.successMessage ?? SHARE_MESSAGES.linkCopied;
  try {
    await navigator.clipboard.writeText(text);
    return { status: COPY_STATUS.COPIED, message: successMessage };
  } catch {
    // Permissão negada, contexto sem HTTPS ou navegador sem Clipboard API: segue para o campo.
  }
  const field = showSelectedField(text, document, options.container);
  let copied;
  try {
    copied = document.execCommand('copy') === true;
  } catch {
    copied = false;
  }
  if (copied) {
    field.remove();
    return { status: COPY_STATUS.COPIED, message: successMessage };
  }
  return { status: COPY_STATUS.MANUAL, message: SHARE_MESSAGES.manualCopy, field };
}

/** Copia o link da página com a mensagem de US-04. */
export function copyLink(url, deps, options = {}) {
  return copyText(url, deps, { ...options, successMessage: SHARE_MESSAGES.linkCopied });
}

/** Copia a chave PIX com a mensagem da página Apoie. */
export function copyPixKey(key, deps, options = {}) {
  return copyText(key, deps, { ...options, successMessage: SHARE_MESSAGES.pixCopied });
}
