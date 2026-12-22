import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computeOffset, initParallax } from '../../js/modules/parallax.js';
import { HINTS, copiesNeeded, initMarquee } from '../../js/modules/marquee.js';
import { freshDom, installObserver, setReducedMotion } from './helpers/dom.mjs';

let observers;
beforeEach(() => {
  observers = installObserver(window);
  setReducedMotion(window, false);
});

describe('computeOffset', () => {
  it('is zero when the container is centered and clamped to the scale margin', () => {
    expect(computeOffset({ top: 150, height: 600 }, 900, 0.12)).toBeCloseTo(0);
    expect(computeOffset({ top: -3000, height: 600 }, 900, 0.5)).toBeCloseTo(45);
    expect(computeOffset({ top: 4000, height: 600 }, 900, 0.5)).toBeCloseTo(-45);
  });
});

describe('initParallax', () => {
  const html = '<div id="frame"><div data-parallax="0.2">x</div></div>';

  it('is off with reduced motion', () => {
    setReducedMotion(window, true);
    freshDom(html);
    expect(initParallax(document).active).toBe(false);
  });

  it('moves only the visible layers, through a CSS variable, on the next frame', () => {
    freshDom(html);
    const frame = document.getElementById('frame');
    frame.getBoundingClientRect = () => ({ top: 0, height: 400 });
    window.requestAnimationFrame = vi.fn((cb) => cb());
    window.innerHeight = 800;
    const handle = initParallax(document);
    expect(handle.active).toBe(true);
    const layer = frame.firstElementChild;
    observers[0].emit([{ isIntersecting: true, target: frame }]);
    expect(layer.style.getPropertyValue('--parallax-y')).toMatch(/px$/);
    layer.style.removeProperty('--parallax-y');
    observers[0].emit([{ isIntersecting: false, target: frame }]);
    expect(layer.style.getPropertyValue('--parallax-y')).toBe('');
    window.dispatchEvent(new Event('scroll'));
    handle.destroy();
    expect(observers[0].disconnect).toHaveBeenCalled();
  });

  it('does nothing without layers', () => {
    freshDom('<p></p>');
    expect(initParallax(document).active).toBe(false);
  });
});

describe('copiesNeeded', () => {
  it('covers the viewport plus one group, at least two copies', () => {
    expect(copiesNeeded(0, 1000)).toBe(2);
    expect(copiesNeeded(2000, 1000)).toBe(2);
    expect(copiesNeeded(400, 1000)).toBe(4);
  });
});

describe('initMarquee', () => {
  const html = '<div class="marquee" data-marquee><div class="marquee__track"><ul class="marquee__group"><li>a</li></ul></div></div>';

  it('clones the group for the loop, hides clones from assistive tech and starts once', () => {
    freshDom(html);
    expect(initMarquee(document).started).toBe(1);
    const groups = document.querySelectorAll('.marquee__group');
    expect(groups.length).toBeGreaterThanOrEqual(2);
    expect(groups[1].getAttribute('aria-hidden')).toBe('true');
    expect(groups[1].hasAttribute('inert')).toBe(true);
    expect(document.querySelector('.marquee').classList.contains('is-running')).toBe(true);
    expect(document.querySelector('.marquee').style.getPropertyValue('--marquee-shift')).toMatch(/%$/);
    expect(initMarquee(document).started).toBe(0);
  });

  it('stays still with reduced motion and ignores incomplete markup', () => {
    setReducedMotion(window, true);
    freshDom(html);
    expect(initMarquee(document).started).toBe(0);
    setReducedMotion(window, false);
    freshDom('<div data-marquee></div>');
    expect(initMarquee(document).started).toBe(0);
  });

  describe('pause without a visible button (WCAG 2.2.2)', () => {
    const labelled = html.replace('data-marquee>', 'data-marquee data-marquee-label="Atrações">');
    const start = () => {
      freshDom(labelled);
      initMarquee(document);
      const marquee = document.querySelector('.marquee');
      return { marquee, hint: document.getElementById(marquee.getAttribute('aria-describedby')) };
    };

    it('makes the container a focusable, labelled group with a hidden hint saying how to pause', () => {
      const { marquee, hint } = start();
      expect(marquee.getAttribute('role')).toBe('group');
      expect(marquee.getAttribute('tabindex')).toBe('0');
      expect(marquee.getAttribute('aria-label')).toBe('Atrações');
      expect(hint.getAttribute('role')).toBe('status');
      expect(hint.textContent).toBe(HINTS.running);
    });

    it('toggles pause on click and on Enter or Space, announcing the new state', () => {
      const { marquee, hint } = start();
      marquee.click();
      expect(marquee.classList.contains('is-paused')).toBe(true);
      expect(hint.textContent).toBe(HINTS.paused);
      marquee.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      expect(marquee.classList.contains('is-paused')).toBe(false);
      const space = new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
      marquee.dispatchEvent(space);
      expect(space.defaultPrevented).toBe(true);
      expect(marquee.classList.contains('is-paused')).toBe(true);
      expect(hint.textContent).toBe(HINTS.paused);
    });

    it('ignores other keys and clicks on links inside the marquee', () => {
      freshDom(labelled.replace('<li>a</li>', '<li><a href="#x">a</a></li>'));
      initMarquee(document);
      const marquee = document.querySelector('.marquee');
      marquee.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'a', bubbles: true }));
      document.querySelector('a').click();
      expect(marquee.classList.contains('is-paused')).toBe(false);
    });

    it('does not make a still marquee (reduced motion) focusable', () => {
      setReducedMotion(window, true);
      freshDom(labelled);
      initMarquee(document);
      expect(document.querySelector('.marquee').hasAttribute('tabindex')).toBe(false);
      setReducedMotion(window, false);
    });
  });
});
