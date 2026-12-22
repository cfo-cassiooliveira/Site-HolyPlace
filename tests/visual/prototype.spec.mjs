import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { INTENTIONAL_CLIP, SWEEP_WIDTHS, findBrokenImages, findOverflowingElements, findOverlaps, openPage, resizeTo, settledLayoutDefects, saveFullPage, scrollThrough } from './helpers.mjs';

// Verificação visual da Home em cada projeto `matrix-*` do RNF-02 (as páginas internas ficam em pages.spec.mjs).
// Screenshots: pasta definida em SHOTS_DIR ou, na falta, em test-results (um arquivo por tamanho).
const SHOTS_DIR = process.env.SHOTS_DIR;
const open = (page, options) => openPage(page, '/', options);

test.describe('prototype home', () => {
  test('opens without console, network or CSP errors and loads every image', async ({ page }) => {
    const problems = await open(page);
    await scrollThrough(page);
    expect(await findBrokenImages(page)).toEqual([]);
    expect(problems).toEqual([]);
  });

  test('has no horizontal overflow, overlap or clipped text', async ({ page }) => {
    await open(page);
    await scrollThrough(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await page.evaluate(findOverflowingElements, INTENTIONAL_CLIP)).toEqual([]);
    expect(await page.evaluate(findOverlaps, INTENTIONAL_CLIP)).toEqual([]);
  });

  test('keeps the event name, the 2027 state and the CTA in the first fold at 360x740', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'matrix-android-fold-360x740', 'primeira dobra é medida em 360×740');
    await open(page);
    const viewport = page.viewportSize();
    const dock = await page.locator('[data-dock]').boundingBox();
    for (const locator of [
      page.getByRole('heading', { level: 1, name: 'Vem pro Holy Place' }),
      page.getByText('6º Holy Place: em 2027'),
      page.locator('[data-hero-cta]'),
    ]) {
      await expect(locator).toBeVisible();
      const box = await locator.boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    }
    // O CTA não pode ficar atrás do dock do celular.
    const cta = await page.locator('[data-hero-cta]').boundingBox();
    expect(cta.y + cta.height).toBeLessThanOrEqual(dock.y);
  });

  test('fills the first fold of portrait phones: title under the header, no empty band, CTA above the dock', async ({ page }) => {
    const { width, height } = page.viewportSize();
    test.skip(width >= 768 || height <= 500, 'só celular em pé');
    await open(page);
    const dock = await page.locator('[data-dock]').boundingBox();
    const cta = await page.locator('[data-hero-cta]').boundingBox();
    expect(cta.y + cta.height).toBeLessThanOrEqual(dock.y);
    const header = await page.locator('.site-header__bar').boundingBox();
    const title = await page.locator('.hero__title').boundingBox();
    expect(title.y).toBeGreaterThanOrEqual(header.y + header.height);
    // A foto do hero cobre a primeira dobra até o dock: sem faixa vazia embaixo do conteúdo.
    const hero = await page.locator('.hero').boundingBox();
    expect(hero.y + hero.height).toBeGreaterThanOrEqual(height - dock.height);
    // Folga entre o último conteúdo do hero e o dock: o CTA respira, mas não flutua longe.
    expect(dock.y - (cta.y + cta.height)).toBeLessThanOrEqual(height * 0.35);
    expect(cta.x + cta.width).toBeLessThanOrEqual(width);
  });

  test('keeps a primary action reachable in the header between 992 and 1199 px', async ({ page }) => {
    const { width } = page.viewportSize();
    test.skip(width < 992 || width >= 1200, 'faixa do cabeçalho comprimido');
    await open(page);
    await page.evaluate(() => window.scrollTo({ top: 2000, behavior: 'instant' }));
    await page.waitForTimeout(400);
    const cta = page.locator('.site-header__cta');
    await expect(cta).toBeVisible();
    const bar = await page.locator('.site-header__bar').boundingBox();
    const box = await cta.boundingBox();
    expect(bar.height).toBeLessThanOrEqual(64);
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('moves focus to the main content after the skip link', async ({ page }) => {
    await open(page);
    await page.locator('.skip-link').focus();
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('conteudo');
    expect(await page.locator('#conteudo').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
  });

  test('keeps touch targets at 44 px', async ({ page }) => {
    await open(page);
    const small = await page.evaluate(() => {
      const offenders = [];
      for (const el of document.querySelectorAll('main a, header a, header button, .dock a, .dock button, .whatsapp-float, footer a, footer button')) {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (style.display === 'none' || style.visibility === 'hidden' || rect.width === 0) continue;
        if (el.classList.contains('skip-link')) continue;
        if (rect.height < 43.5 || rect.width < 43.5) offenders.push(`${el.className || el.tagName} ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      }
      return offenders;
    });
    expect(small).toEqual([]);
  });

  test('has no serious or critical axe violations', async ({ page }) => {
    await open(page);
    await scrollThrough(page);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const serious = violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
    expect(serious.map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')})`)).toEqual([]);
  });

  test('saves the full-page screenshot of this size', async ({ page }, testInfo) => {
    await open(page);
    await scrollThrough(page);
    await findBrokenImages(page);
    const dir = SHOTS_DIR ?? testInfo.outputDir;
    const name = testInfo.project.name.replace('matrix-', '');
    const files = await saveFullPage(page, dir, name);
    expect(files.length).toBeGreaterThan(0);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: join(dir, `${name}-fold.png`) });
  });

  test('reveals the line-up when it scrolls into view (motion enabled)', async ({ page }, testInfo) => {
    await open(page, { reducedMotion: false });
    const names = page.locator('.lineup__names');
    await names.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(async () => Number(await names.evaluate((el) => getComputedStyle(el).opacity)), { timeout: 5000 }).toBe(1);
    const dir = SHOTS_DIR ?? testInfo.outputDir;
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: join(dir, `${testInfo.project.name.replace('matrix-', '')}-lineup.png`) });
  });

  test('opens the mobile menu with one hand and closes it again', async ({ page }, testInfo) => {
    await open(page);
    const trigger = page.locator('.dock__menu, .site-header__menu').filter({ visible: true }).first();
    test.skip((await trigger.count()) === 0, 'sem menu no desktop (cabeçalho completo)');
    await trigger.click();
    const menu = page.locator('#menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: /Instagram/ })).toBeVisible();
    await page.waitForTimeout(500);
    const dir = SHOTS_DIR ?? testInfo.outputDir;
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: join(dir, `${testInfo.project.name.replace('matrix-', '')}-menu.png`) });
    await menu.getByRole('button', { name: 'Fechar menu' }).click();
    await expect(menu).toBeHidden();
  });

  test('resizing from 320 to 3840 never causes overflow, overlap or clipped text', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'matrix-desktop-1440x900', 'a varredura roda uma vez, no Chromium desktop');
    test.setTimeout(240_000);
    await open(page);
    await scrollThrough(page);
    await findBrokenImages(page); // imagens ainda carregando mudam o layout no meio da varredura
    const failures = [];
    for (const width of SWEEP_WIDTHS) {
      await resizeTo(page, width, width >= 2200 ? 1440 : 800);
      const defects = await settledLayoutDefects(page);
      if (defects) failures.push(`${width}px: ${defects}`);
    }
    expect(failures).toEqual([]);
  });
});
