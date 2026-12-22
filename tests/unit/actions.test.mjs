import { afterEach, describe, expect, it, vi } from 'vitest';
import { initCountdown, initSaveDate, initShare, readEditionData } from '../../js/modules/actions.js';
import { freshDom } from './helpers/dom.mjs';

const edition = { number: 6, title: '6º Holy Place', startDate: '2027-03-19T19:00:00-03:00', endDate: '2027-03-21T22:00:00-03:00' };
const withEdition = (data, extra = '') => freshDom(`<script type="application/json" id="edition-data">${data}</script>${extra}`);

afterEach(() => vi.restoreAllMocks());

describe('readEditionData', () => {
  it('reads valid JSON and tolerates missing or broken data', () => {
    withEdition(JSON.stringify(edition));
    expect(readEditionData(document).number).toBe(6);
    withEdition('{oops');
    expect(readEditionData(document)).toBeNull();
    freshDom('');
    expect(readEditionData(document)).toBeNull();
  });
});

describe('initCountdown', () => {
  it('starts a timer from startDate and skips when there is no date', () => {
    withEdition(JSON.stringify(edition), '<div id="c"></div>');
    const handle = initCountdown(document.getElementById('c'));
    expect(document.getElementById('c').getAttribute('role')).toBe('timer');
    handle.stop();
    withEdition(JSON.stringify({ number: 6 }), '<div id="c"></div>');
    expect(initCountdown(document.getElementById('c'))).toBeNull();
  });
});

describe('initSaveDate', () => {
  it('hides the button without confirmed dates (RN-02)', () => {
    withEdition(JSON.stringify({ number: 6, title: 'x' }), '<button id="b">Salvar</button>');
    expect(initSaveDate(document.getElementById('b'))).toBeNull();
    expect(document.getElementById('b').hidden).toBe(true);
  });

  it('downloads the .ics and reports in the status element', () => {
    withEdition(JSON.stringify(edition), '<button id="b" data-ics-status="s">Salvar</button><p id="s"></p>');
    window.URL.createObjectURL = vi.fn(() => 'blob:x');
    window.URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    initSaveDate(document.getElementById('b'));
    document.getElementById('b').click();
    expect(click).toHaveBeenCalled();
    expect(document.getElementById('s').textContent).not.toBe('');
  });
});

describe('initShare', () => {
  it('uses the native share sheet when available', async () => {
    freshDom('<button id="b">Compartilhar</button>');
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, 'share', { value: share, configurable: true });
    initShare(document.getElementById('b'));
    document.getElementById('b').click();
    await vi.waitFor(() => expect(share).toHaveBeenCalled());
    delete window.navigator.share;
  });

  it('copies the link and says so when sharing is unavailable', async () => {
    freshDom('<div><button id="b" data-share-url="https://holyplace.pending.invalid/" data-share-status="s">Compartilhar</button></div><p id="s"></p>');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
    initShare(document.getElementById('b'));
    document.getElementById('b').click();
    await vi.waitFor(() => expect(document.getElementById('s').textContent).toMatch(/copiado/i));
    expect(writeText).toHaveBeenCalledWith('https://holyplace.pending.invalid/');
  });
});
