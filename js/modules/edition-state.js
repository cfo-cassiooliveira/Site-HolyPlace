// Estado da próxima edição (RN-01/RN-02): funções puras, sem DOM e sem relógio próprio.
// Quem chama injeta os dados (lidos do <script id="edition-data">) e o instante "agora".

/** Os quatro estados possíveis da edição exibida na Home. */
export const EDITION_STATES = Object.freeze({
  SOON: 'soon',
  SCHEDULED: 'scheduled',
  HAPPENING: 'happening',
  FINISHED: 'finished',
});

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

// Exige data e hora com fuso explícito (-03:00 ou Z): sem offset, o navegador usaria
// o fuso do aparelho e o relógio de quem está fora de Batatais-SP sairia errado.
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Converte uma data ISO 8601 com offset em milissegundos desde a época.
 * @param {unknown} value
 * @returns {number | null} null quando ausente, sem offset ou inválida.
 */
export function parseInstant(value) {
  if (typeof value !== 'string' || !ISO_WITH_OFFSET.test(value)) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

/**
 * Resolve início e fim da edição em milissegundos.
 * ATALHO: sem `endDate` válido, o fim é início + 24 h; ajustar quando o dado da edição sempre trouxer o fim (RN-02).
 * @param {{ startDate?: string, endDate?: string } | null | undefined} edition
 * @returns {{ start: number, end: number } | null} null quando não há início válido.
 */
export function getEditionWindow(edition) {
  const start = parseInstant(edition?.startDate);
  if (start === null) return null;
  const parsedEnd = parseInstant(edition?.endDate);
  const end = parsedEnd !== null && parsedEnd >= start ? parsedEnd : start + DAY_MS;
  return { start, end };
}

/**
 * Calcula o estado da edição no instante `now`.
 * Fronteiras: no instante exato do início já está "happening"; no instante exato do fim ainda está "happening".
 * @param {{ startDate?: string, endDate?: string } | null | undefined} edition
 * @param {Date | number} now
 * @returns {'soon' | 'scheduled' | 'happening' | 'finished'} 'soon' também quando `now` não é um instante finito (NaN, Infinity, Date inválida): nunca anuncia "encerrada" por relógio quebrado.
 */
export function getEditionState(edition, now) {
  const window = getEditionWindow(edition);
  if (window === null) return EDITION_STATES.SOON;
  const instant = now instanceof Date ? now.getTime() : now;
  if (!Number.isFinite(instant)) return EDITION_STATES.SOON;
  if (instant < window.start) return EDITION_STATES.SCHEDULED;
  if (instant <= window.end) return EDITION_STATES.HAPPENING;
  return EDITION_STATES.FINISHED;
}

/**
 * Tempo restante até `target`, em dias, horas e minutos inteiros (sem segundos, de propósito:
 * a contagem muda uma vez por minuto). Passado ou agora = tudo zero.
 * @param {number} target milissegundos do alvo
 * @param {Date | number} now
 * @returns {{ totalMs: number, days: number, hours: number, minutes: number }}
 */
export function getTimeRemaining(target, now) {
  const instant = now instanceof Date ? now.getTime() : now;
  const totalMs = Math.max(0, target - instant);
  const wholeMinutes = Math.floor(totalMs / MINUTE_MS);
  return {
    totalMs,
    days: Math.floor(wholeMinutes / (24 * 60)),
    hours: Math.floor((wholeMinutes % (24 * 60)) / 60),
    minutes: wholeMinutes % 60,
  };
}
