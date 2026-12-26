import { expect, test } from '@playwright/test';

test.describe('page /privacy/', () => {
  test('jumps to a section from the table of contents', async ({ page }) => {
    await page.goto('/privacy/');
    await page.getByRole('navigation', { name: 'Neste texto' }).getByRole('link', { name: 'Fotos e uso de imagem' }).click();
    await expect(page).toHaveURL(/#imagens$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Fotos e uso de imagem' })).toBeInViewport();
  });

  test('offers the photo removal e-mail and never loads third-party embeds', async ({ page }) => {
    const external = [];
    page.on('request', (request) => {
      if (/youtube|spotify|openstreetmap/.test(request.url())) external.push(request.url());
    });
    await page.goto('/privacy/');
    await expect(page.getByRole('link', { name: 'holyplacebatatais@gmail.com' })).toHaveAttribute('href', 'mailto:holyplacebatatais@gmail.com');
    expect(external).toEqual([]);
  });
});

test.describe('page /404.html', () => {
  test('answers 404 for an unknown path and offers the way back', async ({ page }) => {
    const response = await page.goto('/caminho-que-nao-existe/');
    expect(response.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Parece que você se perdeu' })).toBeVisible();
    for (const name of ['Evento', 'Quem somos', 'Missões', 'Galeria']) {
      await expect(page.locator('main').getByRole('link', { name: new RegExp(`^${name}`) })).toBeVisible();
    }
    await page.locator('main').getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test('stops the animations when the person asks for reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/404.html');
    const names = await page.evaluate(() => ['.lost__shepherd', '.lost__halo', '.lost__sheep', '.lost__sheep-hop']
      .map((selector) => getComputedStyle(document.querySelector(selector)).animationName));
    expect(names).toEqual(['none', 'none', 'none', 'none']);
  });
});
