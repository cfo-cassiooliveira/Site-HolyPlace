import { expect, test } from '@playwright/test';
import { INNER_PAGE_PROJECTS, INTENTIONAL_CLIP, PAGES, SWEEP_WIDTHS, findBrokenImages, findOverflowingElements, findOverlaps, openPage, resizeTo, settledLayoutDefects, saveFullPage, scrollThrough } from './helpers.mjs';

// Todas as páginas internas: sem erro de console, imagem quebrada, overflow, sobreposição nem texto cortado.
// Roda num subconjunto de tamanhos (INNER_PAGE_PROJECTS); a Home usa a matriz inteira em prototype.spec.mjs.
const SHOTS_DIR = process.env.SHOTS_DIR;
const INNER_PAGES = PAGES.filter((path) => path !== '/');

for (const path of INNER_PAGES) {
  test.describe(`page ${path}`, () => {
    test('opens clean, loads every image and has no overflow, overlap or clipped text', async ({ page }, testInfo) => {
      test.skip(!INNER_PAGE_PROJECTS.has(testInfo.project.name), 'tamanho fora do subconjunto das páginas internas');
      const problems = await openPage(page, path);
      await scrollThrough(page);
      expect(await findBrokenImages(page), 'imagens quebradas').toEqual([]);
      expect(problems, 'console e rede').toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'overflow horizontal').toBeLessThanOrEqual(0);
      expect(await page.evaluate(findOverflowingElements, INTENTIONAL_CLIP), 'fora da tela ou cortado').toEqual([]);
      expect(await page.evaluate(findOverlaps, INTENTIONAL_CLIP), 'sobreposição').toEqual([]);
      if (SHOTS_DIR) {
        const slug = path.replaceAll('/', '') || 'home';
        await saveFullPage(page, SHOTS_DIR, `${slug.replace('.html', '')}-${testInfo.project.name.replace('matrix-', '')}`);
      }
    });
  });
}

test('resizing from 320 to 3840 keeps every internal page free of overflow, overlap and clipped text', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'matrix-desktop-1440x900', 'a varredura roda uma vez, no Chromium desktop');
  test.setTimeout(480_000);
  const failures = [];
  for (const path of INNER_PAGES) {
    await openPage(page, path);
    await scrollThrough(page);
    // Imagens ainda carregando mudam o layout no meio da varredura: espera todas terminarem.
    await findBrokenImages(page);
    for (const width of SWEEP_WIDTHS) {
      await resizeTo(page, width, width >= 2200 ? 1440 : 800);
      const defects = await settledLayoutDefects(page);
      if (defects) failures.push(`${path} ${width}px: ${defects}`);
    }
  }
  expect(failures).toEqual([]);
});
