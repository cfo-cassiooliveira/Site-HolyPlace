import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANNOUNCE_DELAY_MS, STATE_RESET_MS, initPixCopy } from '../../js/modules/pix-copy.js';
import { freshDom } from './helpers/dom.mjs';

const MARKUP = `
  <div data-module="pix">
    <p data-pix-key>  chave-de-teste  </p>
    <button type="button" data-pix-copy hidden>Copiar</button>
    <p data-pix-status role="status"></p>
    <div data-pix-fallback></div>
  </div>`;

function setClipboard(writeText) {
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
}

let root;
beforeEach(() => {
  vi.useFakeTimers();
  freshDom(MARKUP);
  root = document.querySelector('[data-module="pix"]');
});
afterEach(() => {
  vi.useRealTimers();
  delete window.navigator.clipboard;
});

describe('initPixCopy', () => {
  it('is registered in the module loader as "pix"', async () => {
    const { REGISTRY } = await import('../../js/main.js');
    expect(REGISTRY.pix.file).toBe('pix-copy');
    const init = vi.fn();
    REGISTRY.pix.init({ initPixCopy: init }, root);
    expect(init).toHaveBeenCalledWith(root);
  });

  it('reveals the button only when the script runs and starts idle', () => {
    expect(root.querySelector('[data-pix-copy]').hidden).toBe(true);
    initPixCopy(root);
    expect(root.querySelector('[data-pix-copy]').hidden).toBe(false);
    expect(root.dataset.state).toBe('idle');
  });

  it('copies data-pix-value instead of the displayed text when present', async () => {
    const writeText = vi.fn().mockResolvedValue();
    setClipboard(writeText);
    root.querySelector('[data-pix-key]').dataset.pixValue = '50853557000143';
    root.querySelector('[data-pix-key]').textContent = '50.853.557/0001-43';
    initPixCopy(root);
    root.querySelector('[data-pix-copy]').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledWith('50853557000143');
  });

  it('does nothing without the key or the button', () => {
    freshDom('<div data-module="pix"><p data-pix-key>x</p></div>');
    expect(initPixCopy(document.querySelector('[data-module="pix"]'))).toBeNull();
    freshDom('<div data-module="pix"><button data-pix-copy></button></div>');
    expect(initPixCopy(document.querySelector('[data-module="pix"]'))).toBeNull();
  });

  it('copies the trimmed key, announces the success and goes back to idle', async () => {
    const writeText = vi.fn().mockResolvedValue();
    setClipboard(writeText);
    initPixCopy(root);
    root.querySelector('[data-pix-copy]').click();
    await vi.advanceTimersByTimeAsync(0);

    expect(writeText).toHaveBeenCalledWith('chave-de-teste');
    expect(root.dataset.state).toBe('copied');
    const status = root.querySelector('[data-pix-status]');
    expect(status.textContent).toBe('');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(status.textContent).toBe('Chave PIX copiada. Deus abençoe sua oferta!');
    await vi.advanceTimersByTimeAsync(STATE_RESET_MS);
    expect(root.dataset.state).toBe('idle');
  });

  it('restarts the countdown when the person copies twice in a row', async () => {
    setClipboard(vi.fn().mockResolvedValue());
    initPixCopy(root);
    const button = root.querySelector('[data-pix-copy]');
    button.click();
    await vi.advanceTimersByTimeAsync(STATE_RESET_MS - 500);
    button.click();
    await vi.advanceTimersByTimeAsync(1000);
    expect(root.dataset.state).toBe('copied');
    await vi.advanceTimersByTimeAsync(STATE_RESET_MS);
    expect(root.dataset.state).toBe('idle');
  });

  it('falls back to a selected field when the clipboard is denied', async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    initPixCopy(root);
    const button = root.querySelector('[data-pix-copy]');
    button.click();
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);

    expect(root.dataset.state).toBe('manual');
    const field = root.querySelector('[data-pix-fallback] .copy-fallback');
    expect(field.value).toBe('chave-de-teste');
    expect(root.querySelector('[data-pix-status]').textContent).toBe('Segure para copiar');

    // Nova tentativa não acumula campos.
    button.click();
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(root.querySelectorAll('.copy-fallback')).toHaveLength(1);
  });

  it('works without a status region or fallback host', async () => {
    freshDom('<div data-module="pix"><p data-pix-key>k</p><button data-pix-copy></button></div>');
    const bare = document.querySelector('[data-module="pix"]');
    setClipboard(vi.fn().mockResolvedValue());
    initPixCopy(bare);
    bare.querySelector('[data-pix-copy]').click();
    await vi.advanceTimersByTimeAsync(0);
    expect(bare.dataset.state).toBe('copied');
  });

  it('destroy stops the clicks and cancels the timers', async () => {
    const writeText = vi.fn().mockResolvedValue();
    setClipboard(writeText);
    const control = initPixCopy(root);
    root.querySelector('[data-pix-copy]').click();
    await vi.advanceTimersByTimeAsync(0);
    control.destroy();
    root.querySelector('[data-pix-copy]').click();
    await vi.advanceTimersByTimeAsync(STATE_RESET_MS * 2);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(root.dataset.state).toBe('copied');
  });
});
