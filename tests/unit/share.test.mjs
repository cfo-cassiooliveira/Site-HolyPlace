import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  buildWhatsAppUrl, canNativeShare, copyLink, copyPixKey, copyText, shareNative,
  SHARE_MESSAGES, SHARE_STATUS, COPY_STATUS,
} from '../../js/modules/share.js';

const content = { title: '6º Holy Place', text: 'Vem comigo!', url: 'https://holyplace.example/' };

afterEach(() => { document.body.innerHTML = ''; delete document.execCommand; });

describe('Web Share', () => {
  it('detecta presença e ausência', () => {
    expect(canNativeShare({ share: () => {} })).toBe(true);
    expect(canNativeShare({})).toBe(false);
    expect(canNativeShare(undefined)).toBe(false);
  });
  it('compartilha título, texto e link', async () => {
    const share = vi.fn().mockResolvedValue();
    const result = await shareNative(content, { navigator: { share } });
    expect(share).toHaveBeenCalledWith(content);
    expect(result.status).toBe(SHARE_STATUS.SHARED);
  });
  it('sem Web Share devolve unsupported', async () => {
    const result = await shareNative(content, { navigator: {} });
    expect(result).toEqual({ status: SHARE_STATUS.UNSUPPORTED, message: null });
  });
  it('cancelamento (AbortError) não é erro', async () => {
    const error = Object.assign(new Error('x'), { name: 'AbortError' });
    const result = await shareNative(content, { navigator: { share: vi.fn().mockRejectedValue(error) } });
    expect(result).toEqual({ status: SHARE_STATUS.CANCELLED, message: null });
  });
  it('outro erro vira falha com mensagem', async () => {
    const result = await shareNative(content, { navigator: { share: vi.fn().mockRejectedValue(new Error('boom')) } });
    expect(result).toEqual({ status: SHARE_STATUS.FAILED, message: SHARE_MESSAGES.shareFailed });
  });
});

describe('buildWhatsAppUrl', () => {
  it('codifica texto e link', () => {
    const url = buildWhatsAppUrl({ text: 'Vem & vê!', url: 'https://holyplace.example/?a=1&b=2' });
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length)))
      .toBe('Vem & vê! https://holyplace.example/?a=1&b=2');
    expect(url).not.toContain(' ');
  });
  it('funciona só com o link', () => {
    expect(buildWhatsAppUrl({ url: 'https://x.y/' })).toBe('https://wa.me/?text=https%3A%2F%2Fx.y%2F');
  });
});

describe('copyText', () => {
  it('copia pela Clipboard API e devolve a mensagem de link', async () => {
    const writeText = vi.fn().mockResolvedValue();
    const result = await copyLink(content.url, { navigator: { clipboard: { writeText } }, document });
    expect(writeText).toHaveBeenCalledWith(content.url);
    expect(result).toEqual({ status: COPY_STATUS.COPIED, message: 'Link copiado! Cola no seu story ou no grupo.' });
    expect(document.querySelector('input')).toBeNull();
  });
  it('usa a mensagem do PIX', async () => {
    const result = await copyPixKey('chave', { navigator: { clipboard: { writeText: vi.fn().mockResolvedValue() } }, document });
    expect(result.message).toBe('Chave PIX copiada. Deus abençoe sua oferta!');
  });
  it('clipboard negado: copia via execCommand e remove o campo', async () => {
    document.execCommand = vi.fn(() => true);
    const nav = { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } };
    const result = await copyText('abc', { navigator: nav, document });
    expect(result.status).toBe(COPY_STATUS.COPIED);
    expect(document.querySelector('input')).toBeNull();
  });
  it('clipboard negado e execCommand falho: campo selecionado visível', async () => {
    document.execCommand = vi.fn(() => false);
    const container = document.createElement('div');
    document.body.appendChild(container);
    const nav = { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } };
    const result = await copyText('abc', { navigator: nav, document }, { container });
    expect(result.status).toBe(COPY_STATUS.MANUAL);
    expect(result.message).toBe('Segure para copiar');
    const input = container.querySelector('input');
    expect(input).toBe(result.field);
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('abc');
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(3);
    expect(document.activeElement).toBe(input);
  });
  it('sem Clipboard API nem execCommand: cai no campo, no body por padrão', async () => {
    const result = await copyText('abc', { navigator: {}, document });
    expect(result.status).toBe(COPY_STATUS.MANUAL);
    expect(document.body.contains(result.field)).toBe(true);
  });
  it('execCommand que lança é tratado como falha', async () => {
    document.execCommand = vi.fn(() => { throw new Error('x'); });
    const result = await copyText('abc', { navigator: {}, document });
    expect(result.status).toBe(COPY_STATUS.MANUAL);
  });
});
