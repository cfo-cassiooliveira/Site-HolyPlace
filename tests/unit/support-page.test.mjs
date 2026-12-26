import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const html = readFileSync(join(root, 'support/index.html'), 'utf8');
const doc = new JSDOM(html).window.document;
const main = doc.querySelector('main');

describe('support page content', () => {
  it('has a single h1 and the sections of the journey in order', () => {
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    const ids = [...main.querySelectorAll(':scope > section')].map((section) => section.id).filter(Boolean);
    expect(ids).toEqual(['porque', 'como-apoiar', 'doce-caseiro', 'pix', 'voluntarios', 'transparencia', 'paroquia']);
  });

  it('shows the official CNPJ PIX key formatted and copies only its digits', () => {
    const key = main.querySelector('[data-pix-key]');
    expect(key.hasAttribute('data-pending')).toBe(false);
    expect(key.textContent).toBe('50.853.557/0001-43');
    expect(key.dataset.pixValue).toBe('50853557000143');
    expect(main.querySelector('.pix-card__payee').textContent).toContain('HOLY PLACE');
  });

  it('keeps the copy button hidden without JavaScript and the key as selectable text', () => {
    const button = main.querySelector('[data-pix-copy]');
    expect(button.hasAttribute('hidden')).toBe(true);
    expect(main.querySelector('[data-pix-status]').getAttribute('role')).toBe('status');
    expect(main.querySelector('.pix-card').dataset.module).toBe('pix');
  });

  it('marks the store as pending and disabled, with no invented link', () => {
    const shop = main.querySelector('.way--shop button');
    expect(shop.disabled).toBe(true);
    expect(shop.dataset.pending).toBe('PC-04');
    expect(main.querySelector('.way--shop a')).toBeNull();
  });

  it('tells the homemade sweet story with the confirmed facts', () => {
    const text = main.querySelector('#doce-caseiro').textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Neusa, mãe da fundadora Amanda');
    expect(text).toContain('2 vezes ao mês');
  });

  it('links to missions, WhatsApp and Instagram from the official data', () => {
    const hrefs = [...main.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('../missions/#convite');
    expect(hrefs).toContain('https://wa.me/5516994388663');
    expect(hrefs).toContain('https://www.instagram.com/holyplacebatatais');
  });

  it('respects the content decisions: no sponsor, missionaries, forms or inline style', () => {
    expect(html).not.toMatch(/yamaha/i);
    expect(main.textContent).not.toMatch(/missionári/i);
    expect(main.querySelector('form, input')).toBeNull();
    expect(html).not.toMatch(/\sstyle="/);
  });

  it('only shows confirmed numbers and has no photo pending authorization (PC-24)', () => {
    const counts = [...main.querySelectorAll('[data-count]')].map((el) => el.dataset.count);
    expect(counts).toEqual(['5', '9', '10']);
    for (const img of main.querySelectorAll('picture img')) expect(img.dataset.pending).toBeUndefined();
  });

  it('gives every photo with content an alt text and the decorative ones an empty alt', () => {
    for (const img of main.querySelectorAll('picture img')) expect(img.hasAttribute('alt')).toBe(true);
    expect(main.querySelectorAll('.way__photo img')[0].alt).not.toBe('');
  });
});
