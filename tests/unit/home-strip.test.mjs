import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAG_THRESHOLD_PX, getStripState, initStrips } from '../../js/modules/strip.js';
import { freshDom, setReducedMotion } from './helpers/dom.mjs';

const HTML = `
  <div data-strip>
    <ul data-strip-track tabindex="0"><li><a href="#a" id="link">a</a></li></ul>
    <div data-strip-controls hidden>
      <button type="button" data-strip-prev>Anterior</button>
      <button type="button" data-strip-next>Próximo</button>
    </div>
  </div>`;

/** Define as medidas que o jsdom não calcula (sem layout). */
function measure(track, { scrollWidth, clientWidth, scrollLeft = 0 }) {
  Object.defineProperty(track, 'scrollWidth', { configurable: true, value: scrollWidth });
  Object.defineProperty(track, 'clientWidth', { configurable: true, value: clientWidth });
  track.scrollLeft = scrollLeft;
  track.scrollBy = vi.fn();
}

function setup(metrics) {
  freshDom(HTML);
  const strip = document.querySelector('[data-strip]');
  const track = strip.querySelector('[data-strip-track]');
  measure(track, metrics);
  const handle = initStrips(document);
  return { strip, track, handle, prev: strip.querySelector('[data-strip-prev]'), next: strip.querySelector('[data-strip-next]'), controls: strip.querySelector('[data-strip-controls]') };
}

const pointer = (type, init) => window.dispatchEvent(Object.assign(new Event(type), init));

beforeEach(() => {
  setReducedMotion(window, false);
  window.ResizeObserver = class { observe() {} disconnect() {} };
});

describe('getStripState', () => {
  it('reports start, end, progress and whether there is anything to scroll', () => {
    expect(getStripState({ scrollLeft: 0, clientWidth: 300, scrollWidth: 900 })).toEqual({ scrollable: true, atStart: true, atEnd: false, progress: 0 });
    expect(getStripState({ scrollLeft: 300, clientWidth: 300, scrollWidth: 900 })).toMatchObject({ atStart: false, atEnd: false, progress: 0.5 });
    expect(getStripState({ scrollLeft: 600, clientWidth: 300, scrollWidth: 900 })).toMatchObject({ atEnd: true, progress: 1 });
    expect(getStripState({ scrollLeft: 0, clientWidth: 900, scrollWidth: 900 })).toMatchObject({ scrollable: false, progress: 1 });
  });
});

describe('initStrips', () => {
  it('shows the controls only when the content overflows', () => {
    const wide = setup({ scrollWidth: 900, clientWidth: 300 });
    expect(wide.controls.hidden).toBe(false);
    expect(wide.strip.dataset.stripScrollable).toBe('true');
    expect(wide.strip.style.getPropertyValue('--strip-progress')).toBe('0.000');

    const fits = setup({ scrollWidth: 300, clientWidth: 300 });
    expect(fits.controls.hidden).toBe(true);
    expect(fits.strip.dataset.stripScrollable).toBe('false');
  });

  it('scrolls by 80% of the width with the buttons and respects the edges', () => {
    const { track, prev, next } = setup({ scrollWidth: 900, clientWidth: 300 });
    expect(prev.getAttribute('aria-disabled')).toBe('true');
    prev.click();
    expect(track.scrollBy).not.toHaveBeenCalled();
    next.click();
    expect(track.scrollBy).toHaveBeenCalledWith({ left: 240, behavior: 'smooth' });

    track.scrollLeft = 600;
    track.dispatchEvent(new Event('scroll'));
    expect(next.getAttribute('aria-disabled')).toBe('true');
    expect(prev.getAttribute('aria-disabled')).toBe('false');
    next.click();
    expect(track.scrollBy).toHaveBeenCalledTimes(1);
    prev.click();
    expect(track.scrollBy).toHaveBeenLastCalledWith({ left: -240, behavior: 'smooth' });
  });

  it('does not animate the button scroll with reduced motion', () => {
    setReducedMotion(window, true);
    freshDom(HTML);
    const track = document.querySelector('[data-strip-track]');
    measure(track, { scrollWidth: 900, clientWidth: 300 });
    initStrips(document);
    document.querySelector('[data-strip-next]').click();
    expect(track.scrollBy).toHaveBeenCalledWith({ left: 240, behavior: 'auto' });
  });

  it('drags with the mouse and swallows the click that follows a drag', () => {
    const { track } = setup({ scrollWidth: 900, clientWidth: 300, scrollLeft: 100 });
    const link = document.getElementById('link');
    track.dispatchEvent(Object.assign(new Event('pointerdown', { bubbles: true }), { pointerType: 'mouse', button: 0, clientX: 200 }));
    pointer('pointermove', { clientX: 200 + DRAG_THRESHOLD_PX - 1 });
    expect(track.classList.contains('is-dragging')).toBe(false);
    pointer('pointermove', { clientX: 150 });
    expect(track.classList.contains('is-dragging')).toBe(true);
    expect(track.scrollLeft).toBe(150);
    pointer('pointerup', {});
    expect(track.classList.contains('is-dragging')).toBe(false);

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    const second = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);
  });

  it('ignores touch, a small movement and the secondary button', () => {
    const { track } = setup({ scrollWidth: 900, clientWidth: 300 });
    track.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch', button: 0, clientX: 10 }));
    pointer('pointermove', { clientX: -100 });
    expect(track.scrollLeft).toBe(0);
    track.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'mouse', button: 2, clientX: 10 }));
    pointer('pointermove', { clientX: -100 });
    expect(track.scrollLeft).toBe(0);

    track.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'mouse', button: 0, clientX: 10 }));
    pointer('pointermove', { clientX: 12 });
    pointer('pointerup', {});
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.getElementById('link').dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  it('blocks the native image drag and stops listening after destroy', () => {
    const { track, next, handle } = setup({ scrollWidth: 900, clientWidth: 300 });
    const dragStart = new Event('dragstart', { cancelable: true });
    track.dispatchEvent(dragStart);
    expect(dragStart.defaultPrevented).toBe(true);
    handle.destroy();
    next.click();
    expect(track.scrollBy).not.toHaveBeenCalled();
  });

  it('works without controls, without a track and without ResizeObserver', () => {
    delete window.ResizeObserver;
    freshDom('<div data-strip><ul data-strip-track></ul></div><div data-strip></div>');
    const track = document.querySelector('[data-strip-track]');
    measure(track, { scrollWidth: 900, clientWidth: 300 });
    expect(initStrips(document).started).toBe(1);
  });
});
