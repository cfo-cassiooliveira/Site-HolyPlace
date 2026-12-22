import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STAGGER_MAX_STEPS, STAGGER_STEP_MS, initCounters, initReveal } from '../../js/modules/reveal.js';
import { freshDom, installObserver, setReducedMotion } from './helpers/dom.mjs';

let observers;
beforeEach(() => {
  vi.useFakeTimers();
  observers = installObserver(window);
  setReducedMotion(window, false);
});
afterEach(() => vi.useRealTimers());

describe('initReveal', () => {
  it('does nothing without the js-motion mark (no JS or reduced motion): content stays visible', () => {
    freshDom('<p data-reveal>a</p>');
    expect(initReveal(document).observed).toBe(0);
    expect(observers).toHaveLength(0);
  });

  it('reveals a single element with its own delay and returns it to its own styles afterwards', () => {
    freshDom('<p data-reveal data-reveal-delay="200">a</p>');
    document.documentElement.classList.add('js-motion');
    initReveal(document);
    const el = document.querySelector('p');
    observers[0].emit([{ isIntersecting: false, target: el }]);
    expect(el.classList.contains('is-revealed')).toBe(false);
    observers[0].emit([{ isIntersecting: true, target: el }]);
    expect(el.classList.contains('is-revealed')).toBe(true);
    expect(el.classList.contains('is-revealing')).toBe(true);
    expect(el.style.getPropertyValue('--reveal-delay')).toBe('200ms');
    expect(observers[0].observed.has(el)).toBe(false);
    vi.runAllTimers();
    expect(el.classList.contains('is-revealing')).toBe(false);
    expect(el.classList.contains('is-revealed')).toBe(true);
    expect(el.style.getPropertyValue('--reveal-delay')).toBe('');
  });

  it('staggers the children of a container, capped, and does not observe the children alone', () => {
    const items = Array.from({ length: 12 }, (_, i) => `<li>${i}</li>`).join('');
    freshDom(`<ul data-reveal-stagger="up">${items}</ul>`);
    document.documentElement.classList.add('js-motion');
    const { observed } = initReveal(document);
    expect(observed).toBe(1);
    const list = document.querySelector('ul');
    observers[0].emit([{ isIntersecting: true, target: list }]);
    const kids = [...list.children];
    expect(kids[0].style.getPropertyValue('--reveal-delay')).toBe('0ms');
    expect(kids[2].style.getPropertyValue('--reveal-delay')).toBe(`${2 * STAGGER_STEP_MS}ms`);
    expect(kids[11].style.getPropertyValue('--reveal-delay')).toBe(`${STAGGER_MAX_STEPS * STAGGER_STEP_MS}ms`);
    expect(kids.every((kid) => kid.classList.contains('is-revealed'))).toBe(true);
  });

  it('ignores [data-reveal] inside a stagger container and can be destroyed', () => {
    freshDom('<ul data-reveal-stagger><li data-reveal>x</li></ul>');
    document.documentElement.classList.add('js-motion');
    const handle = initReveal(document);
    expect(handle.observed).toBe(1);
    handle.destroy();
    expect(observers[0].disconnect).toHaveBeenCalled();
  });
});

describe('initCounters', () => {
  const frames = [];
  beforeEach(() => {
    frames.length = 0;
    window.requestAnimationFrame = vi.fn((cb) => frames.push(cb));
    window.cancelAnimationFrame = vi.fn();
    window.performance.now = vi.fn(() => 0);
  });

  it('keeps the final number with reduced motion', () => {
    setReducedMotion(window, true);
    freshDom('<span data-count="1200">1.200</span>');
    expect(initCounters(document).observed).toBe(0);
    expect(document.querySelector('span').textContent).toBe('1.200');
  });

  it('counts up from zero with pt-BR formatting, prefix and suffix, once visible', () => {
    freshDom('<span data-count="1500" data-count-prefix="+" data-count-suffix=" pessoas">1.500</span><span data-count="abc">x</span>');
    const handle = initCounters(document);
    const el = document.querySelector('span');
    expect(handle.observed).toBe(1);
    expect(el.textContent).toBe('+0 pessoas');
    observers[0].emit([{ isIntersecting: false, target: el }]);
    expect(frames).toHaveLength(0);
    observers[0].emit([{ isIntersecting: true, target: el }]);
    window.performance.now = vi.fn(() => 800);
    frames.shift()(800);
    expect(el.textContent).not.toBe('+0 pessoas');
    frames.shift()(5000);
    expect(el.textContent).toBe('+1.500 pessoas');
    handle.destroy();
    expect(window.cancelAnimationFrame).not.toThrow;
  });
});
