import { beforeEach, describe, expect, it } from 'vitest';
import { HIDDEN_ATTRIBUTE, STORAGE_KEY, hidePending, initPresentation, requestFromSearch } from '../../js/presentation.js';
import { freshDom } from './helpers/dom.mjs';

const PAGE = '<p data-pending="PC-02" class="pending-host">Data</p><img data-pending="PC-24" class="pending-quiet" alt=""><p>Texto final</p>';

function open(search) {
  window.history.pushState({}, '', `/about/${search}`);
}

beforeEach(() => {
  freshDom(PAGE);
  document.documentElement.removeAttribute('data-presentation');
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

describe('hidePending', () => {
  it('moves every pending marker out of the way and counts them', () => {
    expect(hidePending(document)).toBe(2);
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(0);
    expect(document.querySelector(`[${HIDDEN_ATTRIBUTE}="PC-24"]`)).not.toBeNull();
  });
});

describe('initPresentation', () => {
  it('leaves the markers alone without the parameter', () => {
    expect(initPresentation(document)).toBe(false);
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(2);
    expect(document.documentElement.hasAttribute('data-presentation')).toBe(false);
  });

  it('turns on with ?apresentacao, hides every label and remembers it', () => {
    open('?apresentacao');
    expect(initPresentation(document)).toBe(true);
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(0);
    expect(document.documentElement.hasAttribute('data-presentation')).toBe(true);
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBe('1');
  });

  it('stays on when navigating to another page of the same tab', () => {
    window.sessionStorage.setItem(STORAGE_KEY, '1');
    open('');
    expect(initPresentation(document)).toBe(true);
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(0);
  });

  it('turns off with ?apresentacao=0 and forgets the choice', () => {
    window.sessionStorage.setItem(STORAGE_KEY, '1');
    open('?apresentacao=0');
    expect(initPresentation(document)).toBe(false);
    expect(document.querySelectorAll('[data-pending]')).toHaveLength(2);
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('still works when the storage is blocked', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'sessionStorage');
    Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new Error('denied'); } });
    open('?apresentacao');
    try {
      expect(() => initPresentation(document)).not.toThrow();
    } finally {
      Object.defineProperty(window, 'sessionStorage', original);
    }
  });
});
