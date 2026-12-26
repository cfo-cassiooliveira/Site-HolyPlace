import { describe, expect, it, vi } from 'vitest';
import { REGISTRY, bootModules, loadModule, parseModuleNames } from '../../js/main.js';
import { freshDom } from './helpers/dom.mjs';

describe('parseModuleNames', () => {
  it('keeps only registered names with a valid shape', () => {
    expect(parseModuleNames('reveal count')).toEqual(['reveal', 'count']);
    expect(parseModuleNames('reveal ../evil Nav constructor __proto__ nope')).toEqual(['reveal']);
  });

  it('handles empty and missing values', () => {
    expect(parseModuleNames('')).toEqual([]);
    expect(parseModuleNames(undefined)).toEqual([]);
  });

  it('maps every registered name to an init function', () => {
    for (const entry of Object.values(REGISTRY)) {
      expect(typeof entry.file).toBe('string');
      expect(typeof entry.init).toBe('function');
    }
  });
});

describe('loadModule', () => {
  it('imports the file and calls the initializer with the element', async () => {
    const el = document.createElement('div');
    const initNav = vi.fn();
    const importer = vi.fn().mockResolvedValue({ initNav });
    expect(await loadModule('nav', el, importer)).toBe(true);
    expect(importer).toHaveBeenCalledWith('nav');
    expect(initNav).toHaveBeenCalledWith(el);
  });

  it('does not break the page when the module is missing or throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = document.createElement('div');
    expect(await loadModule('nav', el, () => Promise.reject(new Error('404')))).toBe(false);
    expect(await loadModule('nav', el, () => Promise.resolve({ initNav() { throw new Error('boom'); } }))).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('bootModules', () => {
  it('starts every declared module, ignores invalid names and marks the page as ready', async () => {
    freshDom('<div data-module="nav"></div><div data-module="reveal ../x"></div><p></p>');
    const importer = vi.fn().mockResolvedValue({ initNav: vi.fn(), initReveal: vi.fn() });
    expect(await bootModules(document, importer)).toBe(2);
    expect(importer).toHaveBeenCalledTimes(2);
    expect(document.documentElement.hasAttribute('data-motion-ready')).toBe(true);
  });

  it('releases the hidden content when the reveal module fails to load', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    freshDom('<div data-module="nav reveal"></div><p data-reveal="up">texto</p>');
    document.documentElement.removeAttribute('data-motion-ready');
    document.documentElement.classList.add('js-motion');
    const importer = vi.fn((file) => (file === 'reveal' ? Promise.reject(new Error('404')) : Promise.resolve({ initNav: vi.fn() })));
    expect(await bootModules(document, importer)).toBe(1);
    expect(document.documentElement.classList.contains('js-motion')).toBe(false);
    expect(document.documentElement.hasAttribute('data-motion-ready')).toBe(false);
    warn.mockRestore();
  });

  it('keeps the motion on when at least one reveal element started', async () => {
    freshDom('<div data-module="reveal"></div>');
    document.documentElement.classList.add('js-motion');
    await bootModules(document, vi.fn().mockResolvedValue({ initReveal: vi.fn() }));
    expect(document.documentElement.classList.contains('js-motion')).toBe(true);
    expect(document.documentElement.hasAttribute('data-motion-ready')).toBe(true);
  });

  it('works on a page without modules', async () => {
    freshDom('<p>oi</p>');
    expect(await bootModules(document, vi.fn())).toBe(0);
  });
});
