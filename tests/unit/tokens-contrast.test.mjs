// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const tokensCss = read('css/tokens.css');
const baseCss = read('css/base.css');

/** Lê todas as custom properties `--nome: valor;` do :root. */
function parseTokens(css) {
  const map = new Map();
  for (const [, name, value] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    map.set(name, value.trim());
  }
  return map;
}

const tokens = parseTokens(tokensCss);

/** Resolve aliases `var(--x)` até chegar a um hex. */
function resolve(name) {
  let value = tokens.get(name);
  if (value === undefined) throw new Error(`Token ausente: ${name}`);
  const alias = /^var\((--[\w-]+)\)$/.exec(value);
  return alias ? resolve(alias[1]) : value;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste WCAG 2.x entre dois tokens. */
function ratio(fg, bg) {
  const [l1, l2] = [luminance(resolve(fg)), luminance(resolve(bg))].sort((a, b) => b - a);
  return (l1 + 0.05) / (l2 + 0.05);
}

const AA_TEXT = 4.5;
const AA_LARGE_OR_UI = 3;

// [texto, fundo, mínimo, descrição]
const pairs = [
  ['--color-text', '--color-bg', AA_TEXT, 'corpo sobre off-white'],
  ['--color-text', '--color-surface', AA_TEXT, 'corpo sobre branco'],
  ['--color-text', '--color-surface-soft', AA_TEXT, 'corpo sobre azul celeste'],
  ['--color-text-muted', '--color-bg', AA_TEXT, 'texto secundário sobre off-white'],
  ['--color-text-muted', '--color-surface', AA_TEXT, 'texto secundário sobre branco'],
  ['--color-text-muted', '--color-surface-soft', AA_TEXT, 'texto secundário sobre azul celeste'],
  ['--color-text-on-dark', '--color-surface-dark', AA_TEXT, 'texto sobre azul-marinho'],
  ['--color-text-muted-on-dark', '--color-surface-dark', AA_TEXT, 'texto secundário sobre azul-marinho'],
  ['--color-link', '--color-bg', AA_TEXT, 'link sobre off-white'],
  ['--color-link', '--color-surface', AA_TEXT, 'link sobre branco'],
  ['--color-link', '--color-surface-soft', AA_TEXT, 'link sobre azul celeste'],
  ['--color-link-on-dark', '--color-surface-dark', AA_TEXT, 'link sobre azul-marinho'],
  ['--bs-heading-fallback', '--color-bg', AA_TEXT, 'títulos sobre off-white'],
  // Botão primário: fundo laranja + texto azul-marinho
  ['--color-on-accent', '--color-accent', AA_TEXT, 'texto do botão primário'],
  ['--color-on-accent', '--color-accent-hover', AA_TEXT, 'botão primário em hover'],
  ['--color-on-accent', '--color-accent-active', AA_TEXT, 'botão primário pressionado'],
  // Laranja como texto
  ['--color-accent-text', '--color-bg', AA_TEXT, 'texto laranja sobre off-white'],
  ['--color-accent-text', '--color-surface', AA_TEXT, 'texto laranja sobre branco'],
  ['--color-accent-text', '--color-surface-soft', AA_TEXT, 'texto laranja sobre azul celeste'],
  ['--color-accent-on-dark', '--color-surface-dark', AA_LARGE_OR_UI, 'laranja (texto grande) sobre azul-marinho'],
  ['--color-accent', '--color-surface-dark', AA_LARGE_OR_UI, 'laranja da marca sobre azul-marinho (texto grande)'],
  // Semânticas
  ['--color-success', '--color-success-bg', AA_TEXT, 'sucesso'],
  ['--color-warning', '--color-warning-bg', AA_TEXT, 'aviso'],
  ['--color-error', '--color-error-bg', AA_TEXT, 'erro'],
  ['--color-info', '--color-info-bg', AA_TEXT, 'informação'],
  ['--color-error', '--color-surface', AA_TEXT, 'erro sobre branco'],
  ['--color-success', '--color-surface', AA_TEXT, 'sucesso sobre branco'],
  // Etiqueta de conteúdo provisório
  ['--color-navy-900', '--color-yellow-400', AA_TEXT, 'etiqueta data-pending'],
  // Foco (3:1 contra todos os fundos onde aparece) e bordas de componente
  ['--color-focus', '--color-bg', AA_LARGE_OR_UI, 'foco sobre off-white'],
  ['--color-focus', '--color-surface', AA_LARGE_OR_UI, 'foco sobre branco'],
  ['--color-focus', '--color-surface-soft', AA_LARGE_OR_UI, 'foco sobre azul celeste'],
  ['--color-focus', '--color-accent', AA_LARGE_OR_UI, 'foco sobre botão laranja'],
  ['--color-focus-on-dark', '--color-surface-dark', AA_LARGE_OR_UI, 'foco sobre azul-marinho'],
  ['--color-navy-500', '--color-surface', AA_LARGE_OR_UI, 'borda de campo sobre branco'],
  ['--color-border-on-dark', '--color-surface-dark', AA_LARGE_OR_UI, 'borda sobre azul-marinho'],
  // Hover de links
  ['--color-link-hover', '--color-bg', AA_TEXT, 'link em hover sobre off-white'],
  ['--color-link-hover', '--color-surface', AA_TEXT, 'link em hover sobre branco'],
  ['--color-link-hover', '--color-surface-soft', AA_TEXT, 'link em hover sobre azul celeste'],
  ['--color-link-hover-on-dark', '--color-surface-dark', AA_TEXT, 'link em hover sobre azul-marinho'],
  // Texto branco sobre o gradiente da marca: pontos de parada (o pior é o laranja escuro)
  ['--color-white', '--gradient-brand-start', AA_TEXT, 'branco no início do gradiente'],
  ['--color-white', '--gradient-brand-mid', AA_TEXT, 'branco no meio do gradiente'],
  ['--color-white', '--gradient-brand-end', AA_TEXT, 'branco no fim do gradiente (pior ponto)'],
  // Amarelo escuro como texto
  ['--color-yellow-800', '--color-yellow-300', AA_TEXT, 'amarelo escuro sobre amarelo claro'],
  ['--color-yellow-800', '--color-yellow-400', AA_TEXT, 'amarelo escuro sobre amarelo'],
  ['--color-yellow-800', '--color-warning-bg', AA_TEXT, 'amarelo escuro sobre fundo de aviso'],
  ['--color-warning', '--color-surface', AA_TEXT, 'aviso sobre branco'],
];

// Alias de teste: o título usa --color-navy-800 (via --bs-heading-color em base.css).
tokens.set('--bs-heading-fallback', tokens.get('--color-navy-800'));

describe('contrast of the colors declared in css/tokens.css', () => {
  it.each(pairs)('%s on %s >= %f:1 (%s)', (fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  it('rejects white on the brand orange as normal text', () => {
    expect(ratio('--color-white', '--color-orange-500')).toBeLessThan(AA_TEXT);
  });

  it('the light-background orange text differs from the brand orange', () => {
    expect(resolve('--color-accent-text')).not.toBe(resolve('--color-orange-500'));
  });

  it('navy text on the brand orange stays readable', () => {
    expect(ratio('--color-navy-900', '--color-orange-500')).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe('token coverage', () => {
  const required = [
    ...[50, 100, 200, 300, 400, 500, 600, 700, 800, 900].flatMap((n) => [`--color-navy-${n}`, `--color-orange-${n}`]),
    '--color-sky-50', '--color-yellow-400', '--color-offwhite',
    '--color-success', '--color-warning', '--color-error', '--color-info',
    '--color-accent', '--color-accent-text', '--color-on-accent',
    '--font-sans', '--font-script', '--text-base', '--text-4xl', '--text-script-xl',
    '--space-1', '--space-section', '--space-gutter',
    '--radius-sm', '--radius-pill', '--shadow-sm', '--shadow-lg',
    '--z-sticky', '--z-float', '--z-overlay',
    '--bp-sm', '--bp-md', '--bp-lg', '--bp-xl', '--bp-xxl', '--bp-wide',
    '--content-max', '--text-max',
    '--motion-duration-fast', '--motion-duration-base', '--motion-ease-standard',
  ];

  it.each(required)('declares %s', (name) => {
    expect(tokens.has(name)).toBe(true);
  });

  it('fluid scale uses clamp()', () => {
    for (const [name, value] of tokens) {
      if (/^--text-(xs|sm|base|lg|xl|[234]xl|script-\w+)$/.test(name)) expect(value).toMatch(/^clamp\(/);
    }
  });

  it('body >= 16 px and script >= 32 px at the smallest viewport', () => {
    const minRem = (name) => parseFloat(/clamp\(([\d.]+)rem/.exec(tokens.get(name))[1]);
    expect(minRem('--text-base') * 16).toBeGreaterThanOrEqual(16);
    for (const n of ['md', 'lg', 'xl']) expect(minRem(`--text-script-${n}`) * 16).toBeGreaterThanOrEqual(32);
  });

  it('reading width is capped', () => {
    expect(tokens.get('--text-max')).toBe('70ch');
  });
});

describe('--bs-* mapping in css/base.css', () => {
  const bs = parseTokens(baseCss);

  it.each([
    ['--bs-primary-rgb', '--color-navy-700'],
    ['--bs-secondary-rgb', '--color-orange-500'],
    ['--bs-success-rgb', '--color-success'],
    ['--bs-info-rgb', '--color-info'],
    ['--bs-warning-rgb', '--color-yellow-500'],
    ['--bs-danger-rgb', '--color-error'],
    ['--bs-light-rgb', '--color-offwhite'],
    ['--bs-dark-rgb', '--color-navy-900'],
    ['--bs-body-bg-rgb', '--color-bg'],
    ['--bs-body-color-rgb', '--color-text'],
    ['--bs-link-color-rgb', '--color-link'],
    ['--bs-link-hover-color-rgb', '--color-navy-700'],
  ])('%s matches the hex of %s', (bsName, token) => {
    expect(bs.get(bsName)).toBe(hexToRgb(resolve(token)).join(', '));
  });

  it('maps primary color, body and font to tokens', () => {
    expect(bs.get('--bs-primary')).toContain('var(--color-');
    expect(bs.get('--bs-body-font-family')).toBe('var(--font-sans)');
  });
});

describe('metric-adjusted fallback fonts', () => {
  const faceOf = (family) => (baseCss.match(/@font-face\s*{[^}]*}/g) ?? []).filter((f) => f.includes(`"${family}"`));

  it.each(['--font-sans', '--font-script'])('%s lists the adjusted fallback right after the web font', (name) => {
    const [web, fallback] = tokens.get(name).split(',').map((s) => s.trim().replace(/"/g, ''));
    expect(fallback).toBe(`${web} Fallback`);
  });

  it.each(['Plus Jakarta Sans Fallback', 'Kaushan Script Fallback'])('%s declares size-adjust and the three overrides over a local font', (family) => {
    const faces = faceOf(family);
    expect(faces.length).toBeGreaterThan(0);
    for (const face of faces) {
      for (const prop of ['size-adjust', 'ascent-override', 'descent-override', 'line-gap-override']) expect(face).toContain(prop);
      expect(face).toMatch(/src:\s*local\(/);
    }
  });

  it('keeps hover colors and the continuous large-screen scale in base.css', () => {
    expect(baseCss).toMatch(/font-size:\s*clamp\(100%/);
    expect(baseCss).not.toContain('optimizelegibility');
  });
});

describe('base.css', () => {
  it('honors prefers-reduced-motion', () => {
    expect(baseCss).toMatch(/prefers-reduced-motion:\s*reduce/);
  });

  it('styles data-pending with the pending-content label', () => {
    expect(baseCss).toMatch(/\.show-pending \[data-pending\]/);
    expect(baseCss).toContain('Conteúdo provisório');
  });

  it('uses font-display: swap on every web font', () => {
    const faces = baseCss.match(/@font-face\s*{[^}]*}/g) ?? [];
    const webFaces = faces.filter((f) => f.includes('woff2'));
    expect(webFaces).toHaveLength(3);
    for (const face of webFaces) expect(face).toContain('font-display: swap');
  });

  it('has no hex colors (colors live only in tokens.css)', () => {
    expect(baseCss.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('self-hosted fonts', () => {
  const dir = new URL('../../fonts/', import.meta.url);
  const woff2 = readdirSync(dir).filter((f) => f.endsWith('.woff2'));

  // Lora itálica: exceção pedida pelo responsável, só nas frases dos cartões da Home e de Quem somos (plan.md).
  const quoteFont = 'lora-latin-500-italic.woff2';

  it('has the 2 base families plus the quote font, all valid woff2', () => {
    expect(woff2).toHaveLength(3);
    expect(woff2).toContain(quoteFont);
    for (const f of woff2) expect(readFileSync(new URL(f, dir)).subarray(0, 4).toString('latin1')).toBe('wOF2');
  });

  it('weighs at most 80 KB in the base fonts (LCP on 4G) and 24 KB in the quote font', () => {
    const total = woff2.filter((f) => f !== quoteFont).reduce((sum, f) => sum + statSync(new URL(f, dir)).size, 0);
    expect(total).toBeLessThanOrEqual(80 * 1024);
    expect(statSync(new URL(quoteFont, dir)).size).toBeLessThanOrEqual(24 * 1024);
  });

  it('records origin and license of each file in LICENSES.md', () => {
    const licenses = readFileSync(new URL('LICENSES.md', dir), 'utf8');
    for (const f of woff2) expect(licenses).toContain(f);
    expect(licenses).toContain('OFL-1.1');
    for (const f of ['OFL-plus-jakarta-sans.txt', 'OFL-kaushan-script.txt', 'OFL-lora.txt']) {
      expect(licenses).toContain(f);
      expect(readFileSync(new URL(f, dir), 'utf8')).toMatch(/^Copyright .*SIL Open Font License/s);
    }
  });
});
