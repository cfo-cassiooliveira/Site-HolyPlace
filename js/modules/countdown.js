// Contagem regressiva da próxima edição (estado "scheduled").
// Atualiza uma vez por minuto (a contagem não mostra segundos), só enquanto o elemento está na
// tela e a aba está visível. O texto acessível acompanha o visual, sem aria-live: leitor de tela
// lê sob demanda (role="timer" é um live region implícito "off").
import { getTimeRemaining } from './edition-state.js';

const MINUTE_MS = 60_000;
// Piso do reagendamento: evita laço de timers a cada 1 ms quando o resto cai exatamente na virada.
const MIN_DELAY_MS = 250;

/** Textos visíveis (PT-BR), em um só lugar; podem ser substituídos pelo chamador. */
export const DEFAULT_LABELS = Object.freeze({
  units: Object.freeze({
    days: Object.freeze({ one: 'dia', other: 'dias' }),
    hours: Object.freeze({ one: 'hora', other: 'horas' }),
    minutes: Object.freeze({ one: 'minuto', other: 'minutos' }),
  }),
  prefix: 'Faltam',
  and: 'e',
});

const UNIT_ORDER = ['days', 'hours', 'minutes'];

function unitLabel(labels, unit, value) {
  return value === 1 ? labels.units[unit].one : labels.units[unit].other;
}

/**
 * Texto acessível, ex.: "Faltam 12 dias, 3 horas e 1 minuto".
 * @param {{ days: number, hours: number, minutes: number }} remaining
 * @param {typeof DEFAULT_LABELS} [labels]
 */
export function formatRemainingText(remaining, labels = DEFAULT_LABELS) {
  const parts = UNIT_ORDER.map((unit) => `${remaining[unit]} ${unitLabel(labels, unit, remaining[unit])}`);
  const head = parts.slice(0, -1).join(', ');
  return `${labels.prefix} ${head} ${labels.and} ${parts[parts.length - 1]}`;
}

/**
 * Milissegundos até o valor exibido mudar: a contagem usa floor em minutos, então o próximo valor
 * aparece 1 ms depois de o resto cruzar o múltiplo de 1 minuto (resto 0 nunca gera 60 s; o piso de 250 ms evita laço de timers).
 */
export function msUntilNextMinute(totalMs) {
  return Math.max(MIN_DELAY_MS, (totalMs % MINUTE_MS) + 1);
}

/** Monta, uma vez, a parte visual (aria-hidden) e a parte acessível dentro do elemento. */
function buildStructure(element, doc, labels) {
  element.textContent = '';
  const visual = doc.createElement('span');
  visual.className = 'countdown__visual';
  visual.setAttribute('aria-hidden', 'true');
  const values = {};
  const captions = {};
  for (const unit of UNIT_ORDER) {
    const cell = doc.createElement('span');
    cell.className = 'countdown__unit';
    values[unit] = doc.createElement('span');
    values[unit].className = 'countdown__value';
    captions[unit] = doc.createElement('span');
    captions[unit].className = 'countdown__label';
    cell.append(values[unit], captions[unit]);
    visual.append(cell);
  }
  const text = doc.createElement('span');
  text.className = 'visually-hidden countdown__text';
  element.append(visual, text);
  return { values, captions, text, labels };
}

/**
 * Inicia a contagem regressiva dentro de `element`.
 * Atenção: chamar duas vezes no mesmo elemento sem `stop()` acumula listeners e timers (responsabilidade do chamador).
 * O relógio padrão é o do aparelho (`Date.now()`): se estiver errado, a contagem também estará.
 * @param {HTMLElement} element contêiner (recebe role="timer")
 * @param {object} options
 * @param {number} options.target instante alvo em ms (use parseInstant do edition-state)
 * @param {() => number} [options.now] relógio injetável
 * @param {typeof DEFAULT_LABELS} [options.labels]
 * @param {() => void} [options.onExpire] chamado uma vez quando chega a zero
 * @param {Window} [options.win] janela injetável (IntersectionObserver, matchMedia, timers)
 * @returns {{ stop: () => void }}
 */
export function startCountdown(element, options) {
  const doc = element.ownerDocument;
  const {
    target,
    now = () => Date.now(),
    labels = DEFAULT_LABELS,
    onExpire = () => {},
    win = doc.defaultView,
  } = options;

  element.setAttribute('role', 'timer');
  element.removeAttribute('aria-live');
  const parts = buildStructure(element, doc, labels);

  let inView = true;
  let tabVisible = doc.visibilityState !== 'hidden';
  let timer = null;
  let stopped = false;
  let observer = null;

  const prefersReducedMotion = () => Boolean(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  function render() {
    const remaining = getTimeRemaining(target, now());
    for (const unit of UNIT_ORDER) {
      parts.values[unit].textContent = String(remaining[unit]).padStart(2, '0');
      parts.captions[unit].textContent = unitLabel(labels, unit, remaining[unit]);
    }
    parts.text.textContent = formatRemainingText(remaining, labels);
    // CSS só anima a troca de valor quando data-motion="full"; reduzida = sem animação.
    element.dataset.motion = prefersReducedMotion() ? 'reduced' : 'full';
    return remaining;
  }

  function clearTimer() {
    if (timer !== null) {
      win.clearTimeout(timer);
      timer = null;
    }
  }

  function tick() {
    timer = null;
    const remaining = render();
    if (remaining.totalMs === 0) {
      stop();
      onExpire();
      return;
    }
    timer = win.setTimeout(tick, msUntilNextMinute(remaining.totalMs));
  }

  function sync() {
    if (stopped) return;
    clearTimer();
    if (inView && tabVisible) tick();
  }

  function stop() {
    stopped = true;
    clearTimer();
    observer?.disconnect();
    doc.removeEventListener('visibilitychange', onVisibilityChange);
  }

  function onVisibilityChange() {
    tabVisible = doc.visibilityState !== 'hidden';
    sync();
  }

  doc.addEventListener('visibilitychange', onVisibilityChange);

  if (typeof win.IntersectionObserver === 'function') {
    // Enquanto o observer não responde, presume-se visível para não deixar o texto vazio.
    observer = new win.IntersectionObserver((entries) => {
      inView = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer.observe(element);
  }

  render();
  sync();
  return { stop };
}
