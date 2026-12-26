import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LABELS, formatRemainingText, msUntilNextMinute, startCountdown as start } from '../../js/modules/countdown.js';

const MIN = 60_000;
const target = Date.parse('2027-03-12T19:00:00-03:00');

const running = [];

/** Registra cada contagem para encerrá-la no afterEach (o document é compartilhado entre testes). */
function startCountdown(...args) {
  const handle = start(...args);
  running.push(handle);
  return handle;
}

let clock;
let element;
let observerCallback;
let observerInstance;
let reducedMotion;

/** Janela falsa: injeta IntersectionObserver, matchMedia e timers falsos do Vitest. */
function makeWindow({ withObserver = true } = {}) {
  const win = {
    setTimeout: (...args) => globalThis.setTimeout(...args),
    clearTimeout: (...args) => globalThis.clearTimeout(...args),
    matchMedia: () => ({ matches: reducedMotion }),
  };
  if (withObserver) {
    win.IntersectionObserver = class {
      constructor(callback) {
        observerCallback = callback;
        this.observe = vi.fn();
        this.disconnect = vi.fn();
        observerInstance = this;
      }
    };
  }
  return win;
}

function setTabVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

const text = () => element.querySelector('.countdown__text').textContent;
const advance = (ms) => {
  clock += ms;
  vi.advanceTimersByTime(ms);
};

beforeEach(() => {
  vi.useFakeTimers();
  clock = target - (2 * 86_400_000 + 3 * 3_600_000 + 5 * MIN + 20_000);
  reducedMotion = false;
  observerCallback = undefined;
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  document.body.innerHTML = '<div id="cd"></div>';
  element = document.getElementById('cd');
});

afterEach(() => {
  running.splice(0).forEach((handle) => handle.stop());
  vi.useRealTimers();
});

describe('formatRemainingText', () => {
  it('uses singular and plural', () => {
    expect(formatRemainingText({ days: 1, hours: 1, minutes: 1 })).toBe('Faltam 1 dia, 1 hora e 1 minuto');
    expect(formatRemainingText({ days: 12, hours: 0, minutes: 30 })).toBe('Faltam 12 dias, 0 horas e 30 minutos');
  });

  it('accepts custom labels', () => {
    const labels = { ...DEFAULT_LABELS, prefix: 'Left:', and: 'and' };
    expect(formatRemainingText({ days: 2, hours: 3, minutes: 4 }, labels)).toBe('Left: 2 dias, 3 horas and 4 minutos');
  });
});

describe('msUntilNextMinute', () => {
  it('returns the remainder to the minute boundary, never zero', () => {
    expect(msUntilNextMinute(5 * MIN + 20_000)).toBe(20_001);
    expect(msUntilNextMinute(5 * MIN)).toBe(250);
    expect(msUntilNextMinute(30_000)).toBe(30_001);
    expect(msUntilNextMinute(100)).toBe(250);
  });
});

describe('startCountdown', () => {
  it('renders visual and accessible text with role timer and no aria-live', () => {
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    expect(element.getAttribute('role')).toBe('timer');
    expect(element.hasAttribute('aria-live')).toBe(false);
    expect(element.querySelector('[aria-live]')).toBeNull();
    expect(element.querySelector('.countdown__visual').getAttribute('aria-hidden')).toBe('true');
    expect(text()).toBe('Faltam 2 dias, 3 horas e 5 minutos');
    const values = [...element.querySelectorAll('.countdown__value')].map((n) => n.textContent);
    expect(values).toEqual(['02', '03', '05']);
  });

  it('removes a pre-existing aria-live from the markup', () => {
    element.setAttribute('aria-live', 'polite');
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    expect(element.hasAttribute('aria-live')).toBe(false);
  });

  it('updates the accessible text once per minute, not every second', () => {
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    // Restam 5 min 20 s: mostra 5 até faltar menos de 5 min cheios (20 s + 1 ms) e depois muda a cada minuto.
    advance(20_000);
    expect(text()).toBe('Faltam 2 dias, 3 horas e 5 minutos');
    advance(1);
    expect(text()).toBe('Faltam 2 dias, 3 horas e 4 minutos');
    advance(59_999);
    expect(text()).toBe('Faltam 2 dias, 3 horas e 4 minutos');
    advance(1);
    expect(text()).toBe('Faltam 2 dias, 3 horas e 3 minutos');
    // Um único timer pendente: a contagem não agenda ticks por segundo.
    expect(vi.getTimerCount()).toBe(1);
    const spy = vi.spyOn(globalThis, 'setTimeout');
    advance(5 * MIN);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(5);
  });

  it('shows 0 minutes, not 1, when 30 s remain', () => {
    clock = target - 30_000;
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    expect(text()).toBe('Faltam 0 dias, 0 horas e 0 minutos');
  });

  it('never lags the exact floor value after each scheduled tick', () => {
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    for (let i = 0; i < 200; i += 1) {
      advance(7_919);
      const remaining = Math.max(0, target - clock);
      const minutes = Math.floor(remaining / MIN);
      const shown = Number(/(\d+) minutos?$/.exec(text())[1]);
      // Tolerância: o texto pode estar 1 minuto à frente só dentro do mesmo 1 ms do tick.
      expect(shown).toBe(minutes % 60);
    }
  });

  it('pauses when scrolled out of view and resumes with fresh values', () => {
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    observerCallback([{ isIntersecting: false }]);
    expect(vi.getTimerCount()).toBe(0);
    clock += 10 * MIN;
    expect(text()).toBe('Faltam 2 dias, 3 horas e 5 minutos');
    observerCallback([{ isIntersecting: true }]);
    expect(text()).toBe('Faltam 2 dias, 2 horas e 55 minutos');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('pauses with the tab hidden and resumes when visible again', () => {
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    setTabVisibility('hidden');
    expect(vi.getTimerCount()).toBe(0);
    clock += 5 * MIN;
    setTabVisibility('visible');
    expect(text()).toBe('Faltam 2 dias, 3 horas e 0 minutos');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('stays paused when only one of the conditions comes back', () => {
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    observerCallback([{ isIntersecting: false }]);
    setTabVisibility('hidden');
    setTabVisibility('visible');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not start ticking when the tab is already hidden', () => {
    setTabVisibility('hidden');
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    expect(vi.getTimerCount()).toBe(0);
    expect(text()).toBe('Faltam 2 dias, 3 horas e 5 minutos');
  });

  it('works without IntersectionObserver', () => {
    startCountdown(element, { target, now: () => clock, win: makeWindow({ withObserver: false }) });
    expect(vi.getTimerCount()).toBe(1);
  });

  it('marks motion as reduced or full from prefers-reduced-motion', () => {
    reducedMotion = true;
    startCountdown(element, { target, now: () => clock, win: makeWindow() });
    expect(element.dataset.motion).toBe('reduced');
    reducedMotion = false;
    advance(20_001);
    expect(element.dataset.motion).toBe('full');
  });

  it('tolerates a window without matchMedia', () => {
    const win = makeWindow();
    delete win.matchMedia;
    startCountdown(element, { target, now: () => clock, win });
    expect(element.dataset.motion).toBe('full');
  });

  it('expires once at zero, calls onExpire and stops timers', () => {
    const onExpire = vi.fn();
    startCountdown(element, { target, now: () => clock, win: makeWindow(), onExpire });
    advance(target - clock);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(text()).toBe('Faltam 0 dias, 0 horas e 0 minutos');
    expect(vi.getTimerCount()).toBe(0);
    advance(10 * MIN);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('stop() clears timers, disconnects the observer and ignores later visibility events', () => {
    const { stop } = startCountdown(element, { target, now: () => clock, win: makeWindow() });
    stop();
    expect(vi.getTimerCount()).toBe(0);
    expect(observerInstance.disconnect).toHaveBeenCalled();
    setTabVisibility('hidden');
    setTabVisibility('visible');
    expect(vi.getTimerCount()).toBe(0);
  });
});
