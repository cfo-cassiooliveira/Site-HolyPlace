import { beforeEach, describe, expect, it } from 'vitest';
import '../../js/presentation.js';
import { freshDom } from './helpers/dom.mjs';

const PAGE = '<p data-pending="PC-02" class="pending-host">Data</p><img data-pending="PC-24" class="pending-quiet" alt=""><p>Texto final</p>';
const { STORAGE_KEY, CLASS_NAME, requestFromSearch, init } = window.HolyPlacePresentation;
const isShowing = () => document.documentElement.classList.contains(CLASS_NAME);

function open(search) {
  window.history.pushState({}, '', `/about/${search}`);
}

beforeEach(() => {
  freshDom(PAGE);
  document.documentElement.classList.remove(CLASS_NAME);
  window.sessionStorage.clear();
  open('');
});

describe('requestFromSearch', () => {
  it.each([
    ['', null],
    ['?outro=1', null],
    ['?apresentacao', true],
    ['?apresentacao=1', true],
    ['?apresentacao=sim', true],
    ['?apresentacao=0', false],
    ['?apresentacao=OFF', false],
    ['?apresentacao=false', false],
  ])('reads %s as %s', (search, expected) => {
    expect(requestFromSearch(search)).toBe(expected);
  });
});

describe('init (default is the clean site)', () => {
  it('keeps the page clean without the parameter, leaving the data-pending attributes for check:release', () => {
    expect(init(document)).toBe(false);
    expect(isShowing()).toBe(false);
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(2);
  });

  it('shows the labels with ?apresentacao and remembers it in the tab', () => {
    open('?apresentacao');
    expect(init(document)).toBe(true);
    expect(isShowing()).toBe(true);
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe('1');
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(2);
  });

  it('stays on when navigating to another page of the same tab', () => {
    window.sessionStorage.setItem(STORAGE_KEY, '1');
    open('');
    expect(init(document)).toBe(true);
    expect(isShowing()).toBe(true);
  });

  it('goes back to the clean site with ?apresentacao=0 and forgets the choice', () => {
    window.sessionStorage.setItem(STORAGE_KEY, '1');
    document.documentElement.classList.add(CLASS_NAME);
    open('?apresentacao=0');
    expect(init(document)).toBe(false);
    expect(isShowing()).toBe(false);
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('stays clean and does not throw when the storage is blocked', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
    Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new Error('denied'); } });
    try {
      expect(() => init(document)).not.toThrow();
      expect(isShowing()).toBe(false);
      open('?apresentacao');
      expect(init(document)).toBe(true);
    } finally {
      Object.defineProperty(window, 'sessionStorage', original);
    }
  });
});
