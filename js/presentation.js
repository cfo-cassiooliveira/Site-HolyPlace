// Modo apresentação: com `?apresentacao` na URL o protótipo aparece sem etiquetas nem selos de pendência.
// A escolha fica em sessionStorage (vale só nesta aba, sem cookie nem dado pessoal) e sai com `?apresentacao=0`.
// Os atributos `data-pending` saem do DOM, e não só da vista, para o layout ficar igual ao do site publicado.
// Sem JavaScript as etiquetas aparecem normalmente. O check:release olha o HTML-fonte e continua barrando tudo.

export const PARAM = 'apresentacao';
export const STORAGE_KEY = 'holyplace-presentation';
export const HIDDEN_ATTRIBUTE = 'data-pending-hidden';

/** Valor da URL: ausente = sem pedido; "0", "false" ou "off" = sair; qualquer outro (inclusive vazio) = entrar. */
export function requestFromSearch(search) {
  const params = new URLSearchParams(search);
  if (!params.has(PARAM)) return null;
  return !['0', 'false', 'off'].includes(params.get(PARAM).trim().toLowerCase());
}

/** Em navegadores com cookies bloqueados, só ler sessionStorage já lança erro. */
function getStorage(win) {
  try {
    return win?.sessionStorage;
  } catch {
    return undefined;
  }
}

function readStored(storage) {
  try {
    return storage?.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStored(storage, on) {
  try {
    if (on) storage?.setItem(STORAGE_KEY, '1');
    else storage?.removeItem(STORAGE_KEY);
  } catch {
    // Sem armazenamento o modo vale só para esta página.
  }
}

/** Troca `data-pending` por `data-pending-hidden`: some a etiqueta, o pontilhado e as reservas de espaço do CSS. */
export function hidePending(root) {
  const nodes = root.querySelectorAll('[data-pending]');
  for (const node of nodes) {
    node.setAttribute(HIDDEN_ATTRIBUTE, node.getAttribute('data-pending'));
    node.removeAttribute('data-pending');
  }
  return nodes.length;
}

/**
 * @param {Document} doc
 * @returns {boolean} se o modo apresentação está ligado
 */
export function initPresentation(doc = document) {
  const win = doc.defaultView;
  const storage = getStorage(win);
  const requested = requestFromSearch(win?.location?.search ?? '');
  if (requested !== null) writeStored(storage, requested);
  const on = requested ?? readStored(storage);
  if (on) {
    hidePending(doc);
    doc.documentElement.setAttribute('data-presentation', '');
  }
  return on;
}

if (typeof document !== 'undefined') {
  initPresentation();
}
