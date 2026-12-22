import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LABELS, STORAGE_KEY, initMotionToggle, isContinuous, readStoredPause } from '../../js/modules/motion-toggle.js';
import { freshDom, setReducedMotion } from './helpers/dom.mjs';

const BUTTON = '<button type="button" aria-pressed="false" hidden><svg><use href="#i-pause"/></svg><span data-motion-label>Pausar animações</span></button>';

/** Animação falsa no formato mínimo da Web Animations API. */
function fakeAnimation({ iterations = Infinity, target = document.body, playState = 'running' } = {}) {
  const animation = {
    playState,
    effect: { target, getComputedTiming: () => ({ iterations }) },
    pause: vi.fn(() => { animation.playState = 'paused'; }),
    play: vi.fn(() => { animation.playState = 'running'; }),
  };
  return animation;
}

let animations;

beforeEach(() => {
  freshDom(BUTTON);
  document.documentElement.removeAttribute('data-motion-paused');
  window.sessionStorage.clear();
  setReducedMotion(window, false);
  animations = [];
  document.getAnimations = () => animations;
});

afterEach(() => {
  delete document.getAnimations;
});

const button = () => document.querySelector('button');

describe('isContinuous', () => {
  it('accepts only infinite animations that are not loading indicators', () => {
    expect(isContinuous(fakeAnimation())).toBe(true);
    expect(isContinuous(fakeAnimation({ iterations: 1 }))).toBe(false);
    const loading = document.createElement('div');
    loading.dataset.embedState = 'loading';
    document.body.append(loading);
    expect(isContinuous(fakeAnimation({ target: loading }))).toBe(false);
    expect(isContinuous({ effect: null })).toBe(false);
  });
});

describe('initMotionToggle', () => {
  it('shows the button, starts running and not pressed', () => {
    initMotionToggle(button());
    expect(button().hidden).toBe(false);
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(button().textContent).toBe(LABELS.pause);
  });

  // Roda antes dos testes que pausam: o document é compartilhado e guarda os ouvintes de animationstart.
  it('ignores new animations while running', () => {
    initMotionToggle(button());
    const late = fakeAnimation();
    animations = [late];
    document.dispatchEvent(new Event('animationstart'));
    expect(late.pause).not.toHaveBeenCalled();
  });

  it('pauses the continuous animations on click and remembers the choice', () => {
    const loop = fakeAnimation();
    const entrance = fakeAnimation({ iterations: 1 });
    animations = [loop, entrance];
    initMotionToggle(button());
    button().click();
    expect(loop.pause).toHaveBeenCalled();
    expect(entrance.pause).not.toHaveBeenCalled();
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(button().textContent).toBe(LABELS.resume);
    expect(button().querySelector('use').getAttribute('href')).toBe('#i-play');
    expect(document.documentElement.hasAttribute('data-motion-paused')).toBe(true);
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe('paused');
  });

  it('resumes only what it paused and clears the stored choice', () => {
    const loop = fakeAnimation();
    animations = [loop];
    initMotionToggle(button());
    button().click();
    button().click();
    expect(loop.play).toHaveBeenCalledTimes(1);
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(document.documentElement.hasAttribute('data-motion-paused')).toBe(false);
  });

  it('starts paused when the choice was stored in this tab', () => {
    window.sessionStorage.setItem(STORAGE_KEY, 'paused');
    const loop = fakeAnimation();
    animations = [loop];
    initMotionToggle(button());
    expect(loop.pause).toHaveBeenCalled();
    expect(button().getAttribute('aria-pressed')).toBe('true');
  });

  it('pauses animations that start later while paused', () => {
    const toggle = initMotionToggle(button());
    button().click();
    const late = fakeAnimation();
    animations = [late];
    document.dispatchEvent(new Event('animationstart'));
    expect(late.pause).toHaveBeenCalled();
    expect(toggle.paused()).toBe(true);
  });

  it('keeps the button hidden with reduced motion', () => {
    setReducedMotion(window, true);
    initMotionToggle(button());
    expect(button().hidden).toBe(true);
  });

  it('works when the browser has no Web Animations API', () => {
    delete document.getAnimations;
    initMotionToggle(button());
    expect(() => button().click()).not.toThrow();
    expect(button().getAttribute('aria-pressed')).toBe('true');
  });
});

describe('readStoredPause', () => {
  it('survives a blocked storage', () => {
    const blocked = { getItem() { throw new Error('denied'); } };
    expect(readStoredPause(blocked)).toBe(false);
    expect(readStoredPause(undefined)).toBe(false);
  });

  it('does not break the click when saving is blocked', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    initMotionToggle(button());
    expect(() => button().click()).not.toThrow();
    spy.mockRestore();
  });
});
