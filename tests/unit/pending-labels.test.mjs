// Padrão das etiquetas de pendência: foto = selo discreto; texto e dado = etiqueta visível; logo e WhatsApp = selo discreto.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const site = JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8'));
// Selo discreto: fotos (PC-24) e controles pequenos onde a etiqueta amarela não cabe (logo e botão do WhatsApp).
const isQuiet = (node) => node.dataset.pending === 'PC-24' || node.matches('.brand__mark, .avatar, .whatsapp-float');

describe.each(Object.keys(site.pages))('pending labels in %s', (path) => {
  const doc = new JSDOM(readFileSync(join(root, path), 'utf8')).window.document;
  const pending = [...doc.querySelectorAll('[data-pending]')];

  it('uses the quiet seal on photos (PC-24), the logo and the WhatsApp button', () => {
    for (const node of pending.filter(isQuiet)) {
      expect(node.classList.contains('pending-quiet'), `${path}: ${node.dataset.pending} ${node.tagName}`).toBe(true);
    }
  });

  it('shows the standard visible label on texts and data', () => {
    for (const node of pending.filter((item) => !isQuiet(item))) {
      expect(node.classList.contains('pending-quiet'), `${path}: ${node.dataset.pending} ${node.className}`).toBe(false);
    }
  });

  it('keeps every photo marker on an image', () => {
    for (const node of pending.filter((item) => item.dataset.pending === 'PC-24')) {
      expect(['IMG', 'VIDEO'], `${path}: PC-24 fora de imagem`).toContain(node.tagName);
    }
  });
});
