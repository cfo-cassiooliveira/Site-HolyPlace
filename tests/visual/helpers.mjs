// Utilitários da matriz visual: abertura de página, rolagem, imagens e detectores de defeito de layout.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** Páginas publicadas do protótipo. */
export const PAGES = ['/', '/about/', '/missions/', '/gallery/', '/support/', '/privacy/', '/404.html'];

/** Larguras da varredura de redimensionamento: passos ≤ 100 px até 1920 e maiores depois (inclui ±1 px dos breakpoints). */
export const SWEEP_WIDTHS = [
  ...Array.from({ length: 17 }, (_, i) => 320 + i * 100),
  575, 576, 767, 768, 991, 992, 1099, 1100, 1919, 1920, 2200, 2560, 3000, 3440, 3840,
].sort((a, b) => a - b);

/**
 * Subconjunto de tamanhos usado nas páginas internas (a Home roda a matriz inteira): um celular em pé, um mínimo de
 * reflow, um celular deitado, dois tablets e dois desktops. Mantém a suíte em minutos sem perder as faixas críticas.
 */
export const INNER_PAGE_PROJECTS = new Set([
  'matrix-min-320x640',
  'matrix-iphone-390x844',
  'matrix-android-landscape-844x390',
  'matrix-ipad-768x1024',
  'matrix-ipad-landscape-1024x768',
  'matrix-desktop-1440x900',
  'matrix-desktop-1920x1080',
]);

/** Seletores de áreas que cortam conteúdo de propósito (letreiros em movimento). Nunca generalizar. */
export const INTENTIONAL_CLIP = '.marquee';

/** Rola a página inteira aos poucos: dispara as animações de entrada e volta ao topo. */
export async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    await new Promise((resolve) => setTimeout(resolve, 150));
  });
}

/**
 * Força o carregamento de todas as imagens (as de `loading="lazy"` em faixas horizontais ou fora da tela nunca
 * carregariam sozinhas) e devolve as que continuam quebradas depois da espera.
 */
export async function findBrokenImages(page) {
  return page.evaluate(async () => {
    for (const img of document.images) img.loading = 'eager';
    const deadline = Date.now() + 15_000;
    while ([...document.images].some((img) => !img.complete) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return [...document.images].filter((img) => !img.complete || !img.naturalWidth).map((img) => img.getAttribute('src'));
  });
}

/** Abre a página; por padrão com movimento reduzido, para a entrada animada não esconder conteúdo nas capturas. */
export async function openPage(page, path = '/', { reducedMotion = true } = {}) {
  await page.emulateMedia({ reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
  const problems = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`exceção: ${error.message}`));
  page.on('requestfailed', (request) => problems.push(`rede: ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400 && !(path === '/404.html' && response.url().endsWith(path))) problems.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  return problems;
}

/** Elementos que passam da borda direita da tela fora de contêiner com rolagem/corte, e texto cortado de verdade. */
export function findOverflowingElements(intentionalClip) {
  const width = document.documentElement.clientWidth;
  const clipsX = (el) => {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      if (getComputedStyle(node).overflowX !== 'visible') return true;
    }
    return false;
  };
  const hasClippedText = (box) => {
    const bounds = box.getBoundingClientRect();
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim() || node.parentElement.closest('svg, [aria-hidden="true"], .visually-hidden')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.width > 0 && (rect.right > bounds.right + 1 || rect.left < bounds.left - 1)) return true;
      }
    }
    return false;
  };
  const offenders = [];
  for (const el of document.querySelectorAll('main *, header *, footer *')) {
    const style = getComputedStyle(el);
    if (style.position === 'fixed' || style.display === 'none' || style.visibility === 'hidden') continue;
    if (el.closest('.sprite, .offcanvas, .visually-hidden, [aria-hidden="true"] > svg')) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if ((rect.right > width + 1 || rect.left < -1) && !clipsX(el)) {
      offenders.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80));
    }
    // Texto cortado de verdade: contêiner que esconde excesso e tem texto fora da própria caixa. Decoração cortada
    // (SVG, foto com zoom) é intencional e não conta; letreiros são cortados de propósito.
    if (style.overflowX === 'hidden' && el.tagName !== 'SECTION' && !el.closest(intentionalClip) && hasClippedText(el)) {
      offenders.push(`cortado: ${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80));
    }
  }
  return offenders.slice(0, 10);
}

/** Blocos de texto e ações visíveis que se sobrepõem a outro bloco (ignora aninhados, fixos e letreiros). */
export function findOverlaps(intentionalClip) {
  const candidates = [];
  for (const el of document.querySelectorAll('main :is(h1, h2, h3, h4, p, a, button, label, figcaption, dt, dd, blockquote, summary), footer :is(p, a, button, h2)')) {
    if (!el.textContent.trim()) continue;
    if (el.closest(`${intentionalClip}, [aria-hidden="true"], .visually-hidden, .offcanvas, .sprite, [hidden]`)) continue;
    // Conteúdo de <details> fechado não é renderizado: o retângulo dele não vale.
    if (el.closest('details:not([open])') && !el.closest('summary')) continue;
    let fixed = false;
    for (let node = el; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) { fixed = true; break; }
      if (style.position === 'fixed' || style.position === 'sticky') { fixed = true; break; }
    }
    if (fixed) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;
    candidates.push({ el, rect });
  }
  const found = [];
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i];
      const b = candidates[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const x = Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left);
      const y = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top);
      if (x <= 1 || y <= 1) continue;
      const smaller = Math.min(a.rect.width * a.rect.height, b.rect.width * b.rect.height);
      if ((x * y) / smaller > 0.2) {
        const name = (item) => `${item.el.tagName.toLowerCase()}.${String(item.el.className).split(' ')[0]}("${item.el.textContent.trim().slice(0, 24)}")`;
        found.push(`${name(a)} x ${name(b)}`);
      }
    }
  }
  return found.slice(0, 8);
}

/** Captura a página inteira em fatias, em pixels CSS (o limite de 32 767 px conta pixels do aparelho, e iPhone tem escala 3) e devolve os caminhos. */
export async function saveFullPage(page, dir, name) {
  mkdirSync(dir, { recursive: true });
  const { width, height } = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));
  const SLICE = 12_000;
  const files = [];
  for (let y = 0, index = 1; y < height; y += SLICE, index += 1) {
    const file = join(dir, height > SLICE ? `${name}-${index}.png` : `${name}.png`);
    await page.screenshot({ path: file, fullPage: true, scale: 'css', clip: { x: 0, y, width, height: Math.min(SLICE, height - y) } });
    files.push(file);
  }
  return files;
}

/** Redimensiona e espera o navegador aplicar a nova largura e pintar (o resize chega ao documento de forma assíncrona). */
export async function resizeTo(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.waitForFunction((expected) => window.innerWidth === expected, width);
  await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
}

/** Defeitos de layout do momento: overflow horizontal da página, elementos fora da tela/cortados e sobreposição. */
export async function collectLayoutDefects(page) {
  const scrollOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const offenders = await page.evaluate(findOverflowingElements, INTENTIONAL_CLIP);
  const overlaps = await page.evaluate(findOverlaps, INTENTIONAL_CLIP);
  if (scrollOverflow <= 0 && offenders.length === 0 && overlaps.length === 0) return '';
  return `overflow ${scrollOverflow} ${offenders.join(', ')} ${overlaps.join(', ')}`.trim();
}

/**
 * Mede depois de redimensionar. Logo após um salto grande de largura (3840 → 320) as 60 fotos da galeria ainda trocam de
 * `srcset` e o layout leva alguns quadros para assentar; só vale como defeito o que persiste por ~1,5 s.
 */
export async function settledLayoutDefects(page) {
  let defects = await collectLayoutDefects(page);
  for (let attempt = 0; defects && attempt < 12; attempt += 1) {
    await page.waitForTimeout(125);
    defects = await collectLayoutDefects(page);
  }
  return defects;
}
