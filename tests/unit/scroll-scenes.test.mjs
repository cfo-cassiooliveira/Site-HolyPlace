import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '../..');
const read = (file) => readFileSync(join(root, file), 'utf8');

/** Remove do CSS os blocos de movimento permitido: sobra o que vale com movimento reduzido. */
function withoutMotionBlocks(css) {
  const marker = '@media (prefers-reduced-motion: no-preference)';
  let out = css;
  for (let start = out.indexOf(marker); start >= 0; start = out.indexOf(marker)) {
    let depth = 0;
    let end = out.indexOf('{', start);
    do {
      if (out[end] === '{') depth += 1;
      if (out[end] === '}') depth -= 1;
      end += 1;
    } while (depth > 0);
    out = out.slice(0, start) + out.slice(end);
  }
  return out;
}

describe('calling scene (home)', () => {
  const scene = new JSDOM(read('index.html')).window.document.querySelector('#chamado');

  it('has the whole sentence in the HTML, readable as one heading', () => {
    expect(scene.querySelector('h2').textContent).toBe('Ele deixa as 99 por amor a você!');
    expect(scene.getAttribute('aria-labelledby')).toBe(scene.querySelector('h2').id);
    expect(scene.querySelector('.calling__source').textContent).toBe('Parábola da ovelha perdida (Lucas 15,4)');
  });

  it('keeps the decoration out of the accessibility tree', () => {
    expect(scene.querySelector('img').getAttribute('alt')).toBe('');
    expect(scene.querySelector('.calling__glow').getAttribute('aria-hidden')).toBe('true');
  });
});

describe('scroll-driven effects', () => {
  it.each(['css/pages/home.css', 'css/components/motion.css'])('%s only uses scroll timelines when motion is allowed', (file) => {
    const css = read(file);
    expect(css).toMatch(/animation-timeline:/);
    expect(withoutMotionBlocks(css)).not.toMatch(/animation-timeline|view-timeline|position: sticky/);
  });
});
