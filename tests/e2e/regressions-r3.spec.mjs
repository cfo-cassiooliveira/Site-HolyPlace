import { expect, test } from '@playwright/test';

/** Opacidade efetiva de um elemento (produto da cadeia de ancestrais). */
const effectiveOpacity = (locator) =>
  locator.evaluate((element) => {
    let opacity = 1;
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      opacity *= parseFloat(getComputedStyle(node).opacity);
    }
    return opacity;
  });

test.describe('footer WhatsApp link', () => {
  for (const width of [320, 360, 390, 430]) {
    test(`stays on a single line at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const link = page.locator('.site-footer .footer-link', { hasText: 'Falar no WhatsApp' });
      const label = link.locator('span').first();
      const lineHeight = await label.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight));
      const { height } = await label.evaluate((element) => element.getBoundingClientRect().toJSON());
      expect(height, 'rótulo em uma linha').toBeLessThan(lineHeight * 1.5);
    });
  }
});

test.describe('gallery captions', () => {
  test('are visible on touch screens (hover: none)', async ({ page }) => {
    await page.goto('/gallery/');
    const touch = await page.evaluate(() => matchMedia('(hover: none)').matches);
    test.skip(!touch, 'só em telas de toque');
    const caption = page.locator('.gallery-tile__caption').first();
    await caption.scrollIntoViewIfNeeded(); // a revelação de entrada do tile só termina na tela
    await expect.poll(() => effectiveOpacity(caption)).toBeGreaterThan(0.9);
  });

  test('are visible with prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/gallery/');
    const caption = page.locator('.gallery-tile__caption').first();
    await caption.scrollIntoViewIfNeeded();
    await expect.poll(() => effectiveOpacity(caption)).toBeGreaterThan(0.9);
  });

  test('are visible when the photo link has keyboard focus', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o foco por teclado é validado com JavaScript');
    await page.goto('/gallery/');
    await page.locator('[data-gallery-item] a').first().focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const caption = page.locator('[data-gallery-item]').first().locator('.gallery-tile__caption');
    await caption.scrollIntoViewIfNeeded();
    await expect.poll(() => effectiveOpacity(caption)).toBeGreaterThan(0.9);
  });
});

test.describe('schedule without JavaScript', () => {
  test('hides the tab bar and titles every day', async ({ page, javaScriptEnabled }) => {
    test.skip(javaScriptEnabled, 'só no projeto sem JavaScript');
    await page.goto('/');
    await expect(page.locator('.schedule-tabs')).toBeHidden();
    for (const day of ['Sexta', 'Sábado', 'Domingo']) {
      await expect(page.locator('.schedule-day__title', { hasText: day })).toBeVisible();
    }
  });

  test('keeps the day titles hidden when the tabs work', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'com JavaScript as abas fazem o papel do título');
    await page.goto('/');
    await expect(page.locator('.schedule-day__title').first()).toBeHidden();
    await expect(page.locator('.schedule-tabs')).toBeVisible();
  });
});
