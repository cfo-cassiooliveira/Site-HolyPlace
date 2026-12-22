// Agenda de missões: mostra só as futuras, em ordem de data, ou o estado vazio.
// Sem JS a lista publicada aparece inteira (RN-11); aqui só se remove o que já passou.
import { parseInstant } from './edition-state.js';

/** Textos visíveis (PT-BR), em um só lugar; podem ser substituídos pelo chamador. */
export const DEFAULT_LABELS = Object.freeze({
  empty: 'Nenhuma missão marcada agora. Segue a gente no Instagram para saber das próximas.',
});

const TIME_ZONE = 'America/Sao_Paulo';
// Sem horário de verão desde 2019: o fuso do evento é fixo em -03:00.
const OFFSET = '-03:00';
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/**
 * Converte `data-date` em início (ms). Aceita data simples (meia-noite -03:00) ou ISO com offset.
 * @param {string | undefined} value
 * @returns {number | null} null quando ausente ou inválido.
 */
export function parseStart(value) {
  if (typeof value !== 'string') return null;
  if (DATE_ONLY.test(value)) {
    const time = Date.parse(`${value}T00:00:00.000${OFFSET}`);
    return Number.isNaN(time) ? null : time;
  }
  return parseInstant(value);
}

/**
 * Fim da missão (ms): `data-end` quando válido; senão, o fim do dia do início no fuso de São Paulo.
 * @param {number} start
 * @param {string | undefined} endValue
 */
export function resolveEnd(start, endValue) {
  const explicit = parseStart(endValue);
  // Fim anterior ao início é inconsistente: ignora e vale o fim do dia, para não esconder missão futura.
  if (explicit !== null && explicit >= start) return explicit;
  return Date.parse(`${DAY_FORMAT.format(start)}T23:59:59.999${OFFSET}`);
}

/**
 * Separa as missões futuras (ou em andamento) das passadas. Item sem data válida fica na lista, no fim,
 * porque esconder por engano custa mais caro do que mostrar de mais.
 * @param {HTMLElement[]} items
 * @param {number} nowMs
 */
export function partitionItems(items, nowMs) {
  const upcoming = [];
  const past = [];
  const undated = [];
  for (const item of items) {
    const start = parseStart(item.dataset.date);
    if (start === null) {
      undated.push(item);
    } else if (resolveEnd(start, item.dataset.end) < nowMs) {
      past.push(item);
    } else {
      upcoming.push({ item, start });
    }
  }
  upcoming.sort((a, b) => a.start - b.start);
  return { upcoming: upcoming.map((entry) => entry.item), past, undated };
}

/** Mensagem vazia da própria lista: irmã seguinte, para duas agendas na página não colidirem. */
function findEmptyMessage(list) {
  const next = list.nextElementSibling;
  return next?.matches('[data-agenda-empty]') ? next : null;
}

function ensureEmptyMessage(list, labels) {
  let message = findEmptyMessage(list);
  if (!message) {
    message = list.ownerDocument.createElement('p');
    message.dataset.agendaEmpty = '';
    message.className = 'agenda__empty';
    list.after(message);
  }
  if (!message.textContent.trim()) message.textContent = labels.empty;
  message.hidden = false;
  return message;
}

/**
 * Aplica a agenda à lista.
 *
 * Contrato de markup: `list` é o contêiner com `data-module="agenda"`; cada missão é um filho direto
 * `[data-agenda-item]` com `data-date` (AAAA-MM-DD ou ISO com offset) e `data-end` opcional.
 * Mensagem vazia opcional em `[data-agenda-empty]` (com `hidden`), irmã logo após a lista; sem ela, o módulo cria uma.
 *
 * @param {HTMLElement} list
 * @param {object} [options]
 * @param {() => number} [options.now] relógio injetável (ms)
 * @param {typeof DEFAULT_LABELS} [options.labels]
 * @returns {{ upcomingCount: number }}
 */
export function initAgenda(list, options = {}) {
  const { now = () => Date.now(), labels = DEFAULT_LABELS } = options;
  const items = [...list.querySelectorAll(':scope > [data-agenda-item]')];
  const { upcoming, past, undated } = partitionItems(items, now());

  for (const item of past) item.remove();
  list.append(...upcoming, ...undated);

  const visible = upcoming.length + undated.length;
  list.hidden = visible === 0;
  if (visible === 0) {
    ensureEmptyMessage(list, labels);
  } else {
    const existing = findEmptyMessage(list);
    if (existing) existing.hidden = true;
  }
  return { upcomingCount: visible };
}
