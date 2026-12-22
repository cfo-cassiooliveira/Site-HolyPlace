// Salvar a data (US-03): gera o arquivo .ics (RFC 5545) e dispara o download.
// Os dados da edição são injetados; este módulo não lê arquivos nem usa o relógio por conta própria.
import { parseInstant } from './edition-state.js';

/** Textos exibidos ao usuário (PT-BR), num só lugar para a revisão do Lucas. */
export const ICS_MESSAGES = Object.freeze({
  saved: 'Pronto! Abra o arquivo para adicionar à sua agenda.',
  // {date} é trocado pela data por extenso passada por quem chama.
  failed: 'Não deu para salvar agora. Anota aí: {date}',
});

/** Resultado de `saveDate`: a página decide o que mostrar a partir de `status`. */
export const SAVE_STATUS = Object.freeze({
  SAVED: 'saved',
  UNAVAILABLE: 'unavailable',
  FAILED: 'failed',
});

const CRLF = '\r\n';
const MAX_LINE_OCTETS = 75;
// Atraso antes de revogar a URL do Blob: no iOS Safari revogar cedo demais cancela o download.
export const REVOKE_DELAY_MS = 2000;
const encoder = new TextEncoder();

/**
 * Escapa um valor de texto conforme RFC 5545 §3.3.11: barra, ponto e vírgula, vírgula e quebras de linha.
 * @param {string} value
 */
export function escapeIcsText(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * Dobra uma linha em pedaços de até 75 octetos UTF-8 (RFC 5545 §3.1), sem partir um caractere ao meio.
 * As continuações começam com um espaço, que conta no limite.
 * @param {string} line
 * @returns {string} linhas unidas por CRLF.
 */
export function foldLine(line) {
  const parts = [];
  let current = '';
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? MAX_LINE_OCTETS : MAX_LINE_OCTETS - 1;
    if (octets + size > limit) {
      parts.push(current);
      current = '';
      octets = 0;
    }
    current += char;
    octets += size;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
}

/** Formata milissegundos como data-hora UTC do iCalendar (YYYYMMDDTHHMMSSZ). */
function formatUtc(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Início e fim válidos da edição, ou null quando não há data (estado "em breve"). */
function resolveWindow(edition) {
  const start = parseInstant(edition?.startDate);
  if (start === null) return null;
  const end = parseInstant(edition?.endDate);
  if (end === null || end <= start) return null;
  return { start, end };
}

/** O botão "Salvar a data" só existe com início e fim confirmados (RN-02). */
export function canSaveDate(edition) {
  return resolveWindow(edition) !== null;
}

/**
 * Nome do arquivo baixado: holy-place-<número>.ics.
 * @param {{ number: number | string }} edition
 */
export function getIcsFilename(edition) {
  const slug = String(edition?.number ?? '').replace(/[^0-9a-z-]/gi, '');
  return slug ? `holy-place-${slug}.ics` : 'holy-place.ics';
}

/** UID estável por edição: baixar duas vezes atualiza o mesmo evento na agenda em vez de duplicar. */
function buildUid(edition) {
  let host = 'holy-place';
  try {
    host = new URL(edition.url).hostname || host;
  } catch {
    // Sem URL válida o UID continua estável, só sem domínio.
  }
  return `holy-place-${edition.number}@${host}`;
}

/**
 * Monta o conteúdo do .ics de uma edição.
 * @param {{ number: number | string, title: string, startDate: string, endDate: string,
 *           location?: string, url?: string, description?: string }} edition
 * @param {number} [now] instante usado no DTSTAMP (injetável nos testes).
 * @returns {string | null} null quando a edição não tem data.
 */
export function buildIcs(edition, now = Date.now()) {
  const window = resolveWindow(edition);
  if (!window) return null;
  const description = [edition.description, edition.url].filter(Boolean).join('\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Holy Place//Site//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${buildUid(edition)}`,
    `DTSTAMP:${formatUtc(now)}`,
    `DTSTART:${formatUtc(window.start)}`,
    `DTEND:${formatUtc(window.end)}`,
    `SUMMARY:${escapeIcsText(edition.title)}`,
    edition.location ? `LOCATION:${escapeIcsText(edition.location)}` : null,
    description ? `DESCRIPTION:${escapeIcsText(description)}` : null,
    edition.url ? `URL:${edition.url}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return lines.map(foldLine).join(CRLF) + CRLF;
}

/**
 * Gera o .ics e dispara o download.
 * @param {object} edition dados da edição (ver `buildIcs`).
 * @param {{ window: Window, document: Document, now?: number, dateText?: string }} deps
 *   `dateText` é a data por extenso usada na mensagem de falha.
 * @returns {{ status: string, message: string | null }}
 */
export function saveDate(edition, { window, document, now = Date.now(), dateText = '' }) {
  const content = buildIcs(edition, now);
  if (content === null) return { status: SAVE_STATUS.UNAVAILABLE, message: null };
  let url = null;
  try {
    url = window.URL.createObjectURL(new window.Blob([content], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = getIcsFilename(edition);
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return { status: SAVE_STATUS.SAVED, message: ICS_MESSAGES.saved };
  } catch {
    return { status: SAVE_STATUS.FAILED, message: ICS_MESSAGES.failed.replace('{date}', dateText).trim() };
  } finally {
    // Libera com folga depois do clique, para o navegador terminar de ler o Blob.
    if (url) window.setTimeout(() => window.URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  }
}
