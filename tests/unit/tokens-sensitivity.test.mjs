// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Prova que a verificação de contraste de tokens-contrast.test.mjs reprova de verdade quando um token piora:
// reaplica a mesma lógica sobre uma cópia em memória dos tokens (o CSS em disco nunca é alterado).
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const contrastSource = read('tests/unit/tokens-contrast.test.mjs');
const tokensCss = read('css/tokens.css');

function parseTokens(css) {
  const map = new Map();
  for (const [, name, value] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) map.set(name, value.trim());
  return map;
}

function resolveIn(tokens, name) {
  const value = tokens.get(name);
  if (value === undefined) throw new Error(`Token ausente: ${name}`);
  const alias = /^var\((--[\w-]+)\)$/.exec(value);
  return alias ? resolveIn(tokens, alias[1]) : value;
}

function luminance(hex) {
  const short = hex.replace('#', '');
  const h = short.length === 3 ? [...short].map((c) => c + c).join('') : short;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const ratioIn = (tokens, fg, bg) => {
  const [a, b] = [luminance(resolveIn(tokens, fg)), luminance(resolveIn(tokens, bg))].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

// Lê os pares declarados no próprio teste de contraste, para não divergirem.
const pairs = [...contrastSource.matchAll(/\['(--[\w-]+)', '(--[\w-]+)', (AA_TEXT|AA_LARGE_OR_UI),/g)].map(([, fg, bg, kind]) => ({
  fg,
  bg,
  min: kind === 'AA_TEXT' ? 4.5 : 3,
}));

function failingPairs(tokens) {
  return pairs.filter(({ fg, bg, min }) => !(ratioIn(tokens, fg, bg) >= min));
}

describe('sensibilidade do teste de contraste', () => {
  const base = parseTokens(tokensCss);
  // Mesmo alias de teste do arquivo original: o título usa --color-navy-800 via base.css.
  base.set('--bs-heading-fallback', base.get('--color-navy-800'));

  it('lê os pares do teste original (guarda contra regex quebrada)', () => {
    expect(pairs.length).toBeGreaterThanOrEqual(30);
  });

  it('com os tokens reais nenhum par reprova', () => {
    expect(failingPairs(new Map(base))).toEqual([]);
  });

  const tokensInPairs = [...new Set(pairs.flatMap(({ fg, bg }) => [fg, bg]))].filter((name) => base.has(name));

  it.each(tokensInPairs)('trocar %s por uma cor sem contraste reprova algum par', (name) => {
    // A pior piora possível: o token vira a cor do seu par (razão 1:1), então algum par precisa reprovar.
    const partner = pairs.find(({ fg, bg }) => fg === name || bg === name);
    const other = partner.fg === name ? partner.bg : partner.fg;
    const mutated = new Map(base);
    mutated.set(name, resolveIn(base, other));
    const failing = failingPairs(mutated).filter(({ fg, bg }) => fg === name || bg === name);
    expect(failing.length, `nenhum par detectou a piora de ${name}`).toBeGreaterThan(0);
  });

  it('um alias quebrado (token removido) faz a verificação falhar em vez de passar em silêncio', () => {
    const mutated = new Map(base);
    mutated.delete('--color-text');
    expect(() => failingPairs(mutated)).toThrow(/Token ausente/);
  });

  it('um valor que não é hex produz razão NaN que nunca satisfaz o mínimo', () => {
    const mutated = new Map(base);
    mutated.set('--color-text', 'rgb(0, 0, 0)');
    expect(failingPairs(mutated).length).toBeGreaterThan(0);
  });
});

describe('fonte script', () => {
  const tokens = parseTokens(tokensCss);
  const scriptTokens = [...tokens.keys()].filter((name) => /^--text-script-/.test(name));

  it('todo token de tamanho script começa em pelo menos 2 rem (32 px)', () => {
    expect(scriptTokens.length).toBeGreaterThanOrEqual(3);
    for (const name of scriptTokens) {
      const min = parseFloat(/clamp\(([\d.]+)rem/.exec(tokens.get(name))?.[1]);
      expect(min * 16, name).toBeGreaterThanOrEqual(32);
    }
  });

  it('o piso em px vale também no maior zoom: o mínimo do clamp não é maior que o máximo', () => {
    for (const name of scriptTokens) {
      const [, min, , max] = /clamp\(([\d.]+)rem,\s*([^,]+),\s*([\d.]+)rem\)/.exec(tokens.get(name)) ?? [];
      expect(parseFloat(min), name).toBeLessThanOrEqual(parseFloat(max));
    }
  });
});
