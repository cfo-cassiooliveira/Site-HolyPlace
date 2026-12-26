import { expect, test } from '@playwright/test';

const TOTAL_PHOTOS = 46;

test.describe('gallery page', () => {
  test('every photo is visible and opens the large image by link, with or without JavaScript', async ({ page }) => {
    await page.goto('/gallery/');
    const links = page.locator('[data-gallery-item] a');
    await expect(links).toHaveCount(TOTAL_PHOTOS);
    const hrefs = await links.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')));
    expect(hrefs.every((href) => /\.jpg$/.test(href))).toBe(true);
    await expect(page.locator('[data-gallery-item]:not([hidden])')).toHaveCount(TOTAL_PHOTOS);
  });

  test('only the first photo is not lazy-loaded', async ({ page }) => {
    await page.goto('/gallery/');
    const loading = await page.locator('[data-gallery-item] img').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('loading')));
    expect(loading[0]).toBeNull();
    expect(loading.slice(1).every((value) => value === 'lazy')).toBe(true);
  });

  test('album filter toggles aria-pressed and the visible photos', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o filtro depende de JavaScript');
    await page.goto('/gallery/');
    const holyzinho = page.getByRole('button', { name: /Holyzinho/ });
    await holyzinho.click();
    await expect(holyzinho).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-gallery-item]:not([hidden])')).toHaveCount(3);
    await expect(page.locator('[data-gallery-status]')).toHaveText('Mostrando 3 fotos do Holyzinho');
    await page.getByRole('button', { name: /Todas/ }).click();
    await expect(page.locator('[data-gallery-item]:not([hidden])')).toHaveCount(TOTAL_PHOTOS);
  });

  test('lightbox opens by keyboard, navigates only through the filtered photos and returns focus', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o lightbox depende de JavaScript');
    await page.goto('/gallery/');
    await page.getByRole('button', { name: /Holyzinho/ }).click();
    await expect(page.locator('[data-gallery-item]:not([hidden])')).toHaveCount(3);

    const first = page.locator('[data-gallery-item]:not([hidden]) a').first();
    await first.focus();
    await page.keyboard.press('Enter');
    const dialog = page.locator('[data-lightbox-dialog]');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-lightbox-counter]')).toHaveText('1 de 3');
    // O Modal do Bootstrap leva o foco ao diálogo quando a transição termina.
    await expect(dialog).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(dialog.locator('[data-lightbox-counter]')).toHaveText('2 de 3');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(first).toBeFocused();
  });

  test('YouTube is only requested after the visitor activates the facade', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'a fachada depende de JavaScript');
    const requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.goto('/gallery/');
    await page.locator('#videos').scrollIntoViewIfNeeded();
    expect(requests.filter((url) => /youtube|ytimg/.test(url))).toEqual([]);

    await page.locator('[data-embed-trigger]').click();
    const frame = page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/eq4Hb35CUyk"]');
    await expect(frame).toHaveCount(1);
  });

  test('video cards and reels lead to the official channels', async ({ page }) => {
    await page.goto('/gallery/');
    await expect(page.getByRole('link', { name: /Inscreva-se no canal/ })).toHaveAttribute('href', 'https://www.youtube.com/@MissaoHolyPlace');
    const reelHrefs = await page.locator('.reel__link').evaluateAll((nodes) => nodes.map((node) => node.href));
    expect(reelHrefs).toEqual([
      'https://www.instagram.com/holyplacebatatais',
      'https://www.tiktok.com/@holyplacebatatais',
      'https://www.instagram.com/holyplacebatatais',
      'https://www.tiktok.com/@holyplacebatatais',
    ]);
  });

  test('the Drive links are never exposed', async ({ page }) => {
    await page.goto('/gallery/');
    expect(await page.content()).not.toContain('drive.google.com');
  });
});
