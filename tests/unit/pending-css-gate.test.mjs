// O padrão é o site limpo (inclusive sem JavaScript): toda regra de CSS que desenha etiqueta, selo, pontilhado ou
// espaço reservado de pendência precisa estar atrás de html.show-pending (ligado só pelo modo ?apresentacao).
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const cssFiles = ['css/base.css', 'css/noscript.css', ...['components', 'pages'].flatMap((dir) => readdirSync(join(root, 'css', dir)).map((name) => `css/${dir}/${name}`))];

function selectorsMentioning(css, needle) {
  return [...css.matchAll(/([^{}]+)\{/g)].map((match) => match[1].trim()).filter((selector) => selector.includes(needle));
}

describe('pending CSS is gated by html.show-pending', () => {
  it.each(cssFiles)('%s', (file) => {
    const css = readFileSync(join(root, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const selector of selectorsMentioning(css, 'data-pending')) {
      for (const part of selector.split(',').map((item) => item.trim())) {
        expect(part, `${file}: ${part}`).toMatch(/^\.show-pending\s/);
      }
    }
  });

  it('has at least the label rule in base.css', () => {
    const css = readFileSync(join(root, 'css/base.css'), 'utf8');
    expect(css).toMatch(/\.show-pending \[data-pending\]::after/);
  });
});
