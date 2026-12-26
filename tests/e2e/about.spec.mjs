import { expect, test } from '@playwright/test';

test.describe('page /about/', () => {
  test('shows the headings, the breadcrumb and the full timeline in order', async ({ page }) => {
    await page.goto('/about/');

    await expect(page.getByRole('heading', { level: 1, name: 'Quem somos' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Você está em' }).getByRole('link', { name: 'Início' })).toBeVisible();

    const titles = page.locator('.chronicle__title');
    await expect(titles).toHaveCount(8);
    await expect(titles.last()).toHaveText('6ª edição');
    await expect(page.getByText('São José').first()).toBeVisible();
  });

  test('reveals timeline items while scrolling and keeps them in the tab order', async ({ page, javaScriptEnabled }) => {
    await page.goto('/about/');
    const last = page.locator('.chronicle__item').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeVisible();
    if (javaScriptEnabled) await expect(last).toHaveClass(/is-revealed/);

    const link = last.getByRole('link', { name: /Avise-me pelo Instagram/ });
    await link.focus();
    await expect(link).toBeFocused();
  });

  test('opens the video only after the user activates the facade', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'a fachada depende de JavaScript');
    // Nada sai para o YouTube nos testes: o iframe é criado, a rede é recusada.
    await page.route('**/youtube-nocookie.com/**', (route) => route.abort());
    await page.goto('/about/');

    const player = page.locator('[data-embed="youtube"]');
    await expect(player.locator('iframe')).toHaveCount(0);

    const trigger = player.getByRole('button', { name: /Assistir ao programa/ });
    await trigger.focus();
    await page.keyboard.press('Enter');

    await expect(player.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/eq4Hb35CUyk/);
  });

  test('keeps a plain YouTube link available for people without JavaScript', async ({ page }) => {
    await page.goto('/about/');
    await expect(page.getByRole('link', { name: /Assistir no YouTube/ })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=eq4Hb35CUyk');
  });

  test('opens and closes the FAQ items by keyboard', async ({ page }) => {
    await page.goto('/about/');
    const summary = page.getByText('O que significa Holy Place?');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Significa lugar sagrado/)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Significa lugar sagrado/)).toBeHidden();
  });

  test('ships valid AboutPage and FAQPage JSON-LD', async ({ page }) => {
    await page.goto('/about/');
    const types = await page.$$eval('script[type="application/ld+json"]', (nodes) => nodes.map((node) => JSON.parse(node.textContent)['@type']));
    expect(types).toEqual(expect.arrayContaining(['Organization', 'AboutPage', 'FAQPage', 'BreadcrumbList']));
  });
});
