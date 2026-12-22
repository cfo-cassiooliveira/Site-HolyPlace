import { expect, test } from '@playwright/test';

// Controle de animações (WCAG 2.2.2) e modo apresentação (?apresentacao).

const toggle = (page) => page.getByRole('button', { name: /animações/ });
const loopingCount = (page, state) => page.evaluate((wanted) => document.getAnimations()
  .filter((animation) => animation.effect.getComputedTiming().iterations === Infinity && animation.playState === wanted).length, state);

test.describe('pause animations control', () => {
  test.beforeEach(async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o controle depende de JavaScript');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('is a visible, keyboard reachable toggle button in the footer', async ({ page }) => {
    await page.goto('/');
    const button = toggle(page);
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(button).toHaveText('Pausar animações');
    await button.focus();
    await expect(button).toBeFocused();
  });

  test('pauses every continuous animation, keeps it across pages and resumes', async ({ page }) => {
    await page.goto('/');
    await expect.poll(() => loopingCount(page, 'running')).toBeGreaterThan(0);

    const button = toggle(page);
    await button.scrollIntoViewIfNeeded();
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveText('Retomar animações');
    await expect.poll(() => loopingCount(page, 'running')).toBe(0);

    // A escolha vale para a aba inteira (sessionStorage).
    await page.goto('/about/');
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => loopingCount(page, 'running')).toBe(0);

    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => loopingCount(page, 'running')).toBeGreaterThan(0);
  });

  test('is on every page, including the 404', async ({ page }) => {
    for (const path of ['/about/', '/missions/', '/gallery/', '/support/', '/privacy/', '/404.html']) {
      await page.goto(path);
      await expect(toggle(page), path).toHaveCount(1);
    }
  });

  test('is not offered when the visitor asks for reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(toggle(page)).toBeHidden();
  });
});

test('hides the pause button without JavaScript', async ({ page, javaScriptEnabled }) => {
  test.skip(javaScriptEnabled, 'só no projeto sem JavaScript');
  await page.goto('/');
  await expect(toggle(page)).toBeHidden();
});

test.describe('presentation mode', () => {
  test.beforeEach(({ javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o modo depende de JavaScript');
  });

  test('shows the pending labels by default', async ({ page }) => {
    await page.goto('/about/');
    expect(await page.locator('[data-pending]').count()).toBeGreaterThan(0);
    const label = await page.evaluate(() => getComputedStyle(document.querySelector('.story__text[data-pending]'), '::after').content);
    expect(label).toContain('Conteúdo provisório');
  });

  test('hides labels and dotted outlines on every page, stays on in the tab and leaves with =0', async ({ page }) => {
    await page.goto('/?apresentacao');
    await expect(page.locator('html')).toHaveAttribute('data-presentation', '');
    expect(await page.locator('[data-pending]').count()).toBe(0);

    for (const path of ['/about/', '/missions/', '/gallery/', '/support/', '/privacy/']) {
      await page.goto(path);
      expect(await page.locator('[data-pending]').count(), path).toBe(0);
    }

    await page.goto('/about/?apresentacao=0');
    await expect(page.locator('html')).not.toHaveAttribute('data-presentation');
    expect(await page.locator('[data-pending]').count()).toBeGreaterThan(0);
    await page.goto('/missions/');
    expect(await page.locator('[data-pending]').count()).toBeGreaterThan(0);
  });
});
