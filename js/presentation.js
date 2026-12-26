// Modo apresentação (revisão das pendências): o padrão é o site limpo, igual ao publicado, sem etiqueta, selo,
// pontilhado nem espaço reservado, e isso vale também sem JavaScript (o CSS só desenha as marcas com html.show-pending).
// Com `?apresentacao` na URL as etiquetas "Conteúdo provisório (PC-xx)" aparecem, para revisar o que falta com o fundador.
// A escolha fica em sessionStorage (vale só nesta aba, sem cookie nem dado pessoal) e sai com `?apresentacao=0`.
// Os atributos `data-pending` continuam no HTML: o check:release olha o HTML-fonte e barra o lançamento enquanto existirem.
// Script clássico e síncrono no <head> (sem import/export) para marcar o <html> antes da primeira pintura e evitar flash.
(function presentation(global) {
  var PARAM = 'apresentacao';
  var STORAGE_KEY = 'holyplace-presentation';
  var CLASS_NAME = 'show-pending';

  /** Valor da URL: ausente = sem pedido; "0", "false" ou "off" = sair; qualquer outro (inclusive vazio) = entrar. */
  function requestFromSearch(search) {
    var params = new URLSearchParams(search);
    if (!params.has(PARAM)) return null;
    return ['0', 'false', 'off'].indexOf(params.get(PARAM).trim().toLowerCase()) === -1;
  }

  /** Em navegadores com cookies bloqueados, só ler sessionStorage já lança erro. */
  function getStorage(win) {
    try {
      return win && win.sessionStorage;
    } catch {
      return undefined;
    }
  }

  function readStored(storage) {
    try {
      return !!storage && storage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  function writeStored(storage, on) {
    try {
      if (!storage) return;
      if (on) storage.setItem(STORAGE_KEY, '1');
      else storage.removeItem(STORAGE_KEY);
    } catch {
      // Sem armazenamento o modo vale só para esta página.
    }
  }

  /** @returns {boolean} se as etiquetas de pendência estão ligadas nesta página */
  function init(doc) {
    var win = doc.defaultView;
    var storage = getStorage(win);
    var requested = requestFromSearch((win && win.location && win.location.search) || '');
    if (requested !== null) writeStored(storage, requested);
    var on = requested === null ? readStored(storage) : requested;
    doc.documentElement.classList.toggle(CLASS_NAME, on);
    return on;
  }

  global.HolyPlacePresentation = { PARAM: PARAM, STORAGE_KEY: STORAGE_KEY, CLASS_NAME: CLASS_NAME, requestFromSearch: requestFromSearch, init: init };
  if (global.document && global.document.documentElement) init(global.document);
})(window);
