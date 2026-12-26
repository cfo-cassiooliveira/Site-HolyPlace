import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatRemainingText, startCountdown } from '../../js/modules/countdown.js';

const MIN = 60_000;
const target = Date.parse('2026-11-20T00:00:00-03:00');
let element;
let clock;
let observerCallback;
let disconnect;
const handles = [];

function makeWindow() {
  return {
    setTimeout: (...args) => globalThis.setTimeout(...args),
    clearTimeout: (...args) => globalThis.clearTimeout(...args),
    matchMedia: () => ({ matches: false }),
    IntersectionObserver: class {
      constructor(callback) {
        observerCallback = callback;
        this.observe = vi.fn();
        this.disconnect = disconnect;
      }
    },
  };
}

const start = (options) => {
  const handle = startCountdown(element, { target, now: () => clock, win: makeWindow(), ...options });
  handles.push(handle);
  return handle;
};
const text = () => element.querySelector('.countdown__text').textContent;
const advance = (ms) => {
  clock += ms;
  vi.advanceTimersByTime(ms);
};

beforeEach(() => {
  vi.useFakeTimers();
  disconnect = vi.fn();
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  document.body.innerHTML = '<div id="cd"></div>';
  element = document.getElementById('cd');
});

afterEach(() => {
  handles.splice(0).forEach((h) => h.stop());
  vi.useRealTimers();
});

describe('countdown text: singular and plural', () => {
  it.each([
    [{ days: 1, hours: 1, minutes: 1 }, 'Faltam 1 dia, 1 hora e 1 minuto'],
    [{ days: 0, hours: 0, minutes: 0 }, 'Faltam 0 dias, 0 horas e 0 minutos'],
    [{ days: 0, hours: 0, minutes: 1 }, 'Faltam 0 dias, 0 horas e 1 minuto'],
    [{ days: 2, hours: 1, minutes: 0 }, 'Faltam 2 dias, 1 hora e 0 minutos'],
    [{ days: 21, hours: 23, minutes: 59 }, 'Faltam 21 dias, 23 horas e 59 minutos'],
  ])('formats %j', (remaining, expected) => {
    expect(formatRemainingText(remaining)).toBe(expected);
  });

  it('shows singular units and captions in the DOM at exactly 1 day, 1 hour and 1 minute', () => {
    clock = target - (86_400_000 + 3_600_000 + MIN);
    start();
    expect(text()).toBe('Faltam 1 dia, 1 hora e 1 minuto');
    const captions = [...element.querySelectorAll('.countdown__label')].map((n) => n.textContent);
    expect(captions).toEqual(['dia', 'hora', 'minuto']);
  });

  it('switches to plural captions at 0 and keeps two-digit padding', () => {
    clock = target - 30_000;
    start();
    expect(text()).toBe('Faltam 0 dias, 0 horas e 0 minutos');
    expect([...element.querySelectorAll('.countdown__value')].map((n) => n.textContent)).toEqual(['00', '00', '00']);
  });
});

describe('countdown: device clock and lifecycle', () => {
  it('expires immediately (once) when the device clock is ahead of the target', () => {
    clock = target + 5 * 86_400_000;
    const onExpire = vi.fn();
    start({ onExpire });
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(text()).toBe('Faltam 0 dias, 0 horas e 0 minutos');
    vi.advanceTimersByTime(10 * MIN);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('shows a large countdown (not a crash) when the device clock is days behind', () => {
    clock = target - 400 * 86_400_000;
    const onExpire = vi.fn();
    start({ onExpire });
    expect(text()).toBe('Faltam 400 dias, 0 horas e 0 minutos');
    advance(MIN);
    expect(text()).toBe('Faltam 399 dias, 23 horas e 59 minutos');
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('calling stop() twice is harmless and leaves no timers', () => {
    clock = target - 10 * MIN;
    const handle = start();
    handle.stop();
    expect(() => handle.stop()).not.toThrow();
    expect(vi.getTimerCount()).toBe(0);
    expect(disconnect).toHaveBeenCalled();
  });

  it('stop() after expiry does not call onExpire again nor throw', () => {
    clock = target - MIN;
    const onExpire = vi.fn();
    const handle = start({ onExpire });
    advance(MIN);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(() => handle.stop()).not.toThrow();
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('with the element off screen, no timer runs; expiry is reported once when it comes back', () => {
    clock = target - 2 * MIN;
    const onExpire = vi.fn();
    start({ onExpire });
    observerCallback([{ isIntersecting: false }]);
    expect(vi.getTimerCount()).toBe(0);
    clock += 10 * MIN; // o tempo passa fora da tela
    vi.advanceTimersByTime(10 * MIN);
    expect(onExpire).not.toHaveBeenCalled();
    observerCallback([{ isIntersecting: true }]);
    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(text()).toBe('Faltam 0 dias, 0 horas e 0 minutos');
    observerCallback([{ isIntersecting: true }]);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('does not restart ticking after stop() when the observer or the tab fires late', () => {
    clock = target - 10 * MIN;
    const handle = start();
    handle.stop();
    observerCallback([{ isIntersecting: true }]);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never schedules a timeout above the 32-bit setTimeout limit, even months before the event', () => {
    clock = target - 400 * 86_400_000;
    const spy = vi.spyOn(globalThis, 'setTimeout');
    start();
    for (const call of spy.mock.calls) expect(call[1]).toBeLessThanOrEqual(MIN);
    spy.mockRestore();
  });
});
