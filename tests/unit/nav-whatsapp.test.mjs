import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { initNav } from '../../js/modules/nav.js';
import { initWhatsappFloat } from '../../js/modules/whatsapp-float.js';
import { freshDom, installObserver } from './helpers/dom.mjs';

let observers;
beforeEach(() => {
  freshDom('<header data-site-header></header><a data-hero-cta href="#">cta</a><a data-module="whatsapp" href="#">w</a><footer class="site-footer"></footer>');
  observers = installObserver(window);
});

describe('initNav', () => {
  it('compacts the header when the top sentinel leaves the viewport', () => {
    const header = document.querySelector('header');
    const nav = initNav(header);
    const sentinel = document.querySelector('.scroll-sentinel');
    expect(sentinel.getAttribute('aria-hidden')).toBe('true');
    observers[0].emit([{ isIntersecting: false }]);
    expect(header.classList.contains('is-compact')).toBe(true);
    observers[0].emit([{ isIntersecting: true }]);
    expect(header.classList.contains('is-compact')).toBe(false);
    nav.destroy();
    expect(document.querySelector('.scroll-sentinel')).toBeNull();
  });

  it('does nothing without IntersectionObserver', () => {
    delete window.IntersectionObserver;
    const result = initNav(document.querySelector('header'));
    expect(document.querySelector('.scroll-sentinel')).toBeNull();
    expect(() => result.destroy()).not.toThrow();
  });
});

describe('initWhatsappFloat', () => {
  const root = () => document.documentElement;
  const handles = [];
  const start = () => {
    const handle = initWhatsappFloat(document.querySelector('[data-module="whatsapp"]'));
    handles.push(handle);
    return handle;
  };
  // Os ouvintes de document vazam entre testes se não forem removidos.
  afterEach(() => handles.splice(0).forEach((handle) => handle.destroy()));

  it('shows after the hero leaves through the top, not before it is reached', () => {
    start();
    observers[0].emit([{ isIntersecting: false, boundingClientRect: { bottom: -10 } }]);
    expect(root().hasAttribute('data-past-hero')).toBe(true);
    observers[0].emit([{ isIntersecting: false, boundingClientRect: { bottom: 900 } }]);
    expect(root().hasAttribute('data-past-hero')).toBe(false);
  });

  it('follows the latest entry when a busy device delivers several at once', () => {
    start();
    observers[0].emit([{ isIntersecting: true, boundingClientRect: { bottom: 600 } }, { isIntersecting: false, boundingClientRect: { bottom: -10 } }]);
    expect(root().hasAttribute('data-past-hero')).toBe(true);
    observers[1].emit([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(root().hasAttribute('data-footer-visible')).toBe(true);
  });

  it('hides when the footer is visible and while the menu is open', () => {
    const handle = start();
    observers[1].emit([{ isIntersecting: true }]);
    expect(root().hasAttribute('data-footer-visible')).toBe(true);
    document.dispatchEvent(new Event('show.bs.offcanvas'));
    expect(root().hasAttribute('data-menu-open')).toBe(true);
    document.dispatchEvent(new Event('hidden.bs.offcanvas'));
    expect(root().hasAttribute('data-menu-open')).toBe(false);
    handle.destroy();
    document.dispatchEvent(new Event('show.bs.offcanvas'));
    expect(root().hasAttribute('data-menu-open')).toBe(false);
  });

  it('uses the hero element when there is no hero CTA and releases at once when there is no hero', () => {
    document.querySelector('[data-hero-cta]').remove();
    start();
    expect(root().hasAttribute('data-past-hero')).toBe(true);
  });
});
