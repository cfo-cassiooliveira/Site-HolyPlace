import { expect, test } from '@playwright/test';

test.describe('page /support/', () => {
  test('shows the pending PIX key as selectable text and the store as unavailable', async ({ page }) => {
    await page.goto('/support/');
    await expect(page.getByRole('heading', { level: 1, name: 'Apoie a missão' })).toBeVisible();
    await expect(page.locator('[data-pix-key]')).toHaveText('chave-pix-a-confirmar');
    await expect(page.getByRole('button', { name: 'Loja em breve' })).toBeDisabled();
    await expect(page.locator('.pix-card').getByRole('link', { name: /Falar no WhatsApp/ })).toHaveAttribute('href', /wa\.me/);
  });

  test('hides the copy button without JavaScript and keeps everything visible', async ({ page, javaScriptEnabled }) => {
    test.skip(javaScriptEnabled, 'só vale sem JavaScript');
    await page.goto('/support/');
    await expect(page.locator('[data-pix-copy]')).toBeHidden();
    await expect(page.locator('#voluntarios')).toBeVisible();
    await expect(page.getByRole('link', { name: /Quero ser voluntário/ })).toBeVisible();
  });

  test('copies the key and confirms with an announced message', async ({ page, context, javaScriptEnabled, browserName }) => {
    test.skip(!javaScriptEnabled, 'depende de JavaScript');
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.addInitScript(() => {
      // Garante o caminho feliz em qualquer navegador de teste, sem depender de permissões.
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true });
    });
    await page.goto('/support/');
    const button = page.getByRole('button', { name: 'Copiar chave PIX' });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await expect(page.locator('.pix-card')).toHaveAttribute('data-state', 'copied');
    await expect(page.getByRole('status').filter({ hasText: 'Chave PIX copiada' })).toBeVisible();
    await expect(page.locator('.pix-copy__label--done')).toHaveText('Chave copiada!');
  });

  test('offers a selected field to copy by hand when the browser denies the clipboard', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'depende de JavaScript');
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true });
      document.execCommand = () => false;
    });
    await page.goto('/support/');
    await page.getByRole('button', { name: 'Copiar chave PIX' }).click();
    await expect(page.locator('.pix-card')).toHaveAttribute('data-state', 'manual');
    await expect(page.locator('.pix-card .copy-fallback')).toHaveValue('chave-pix-a-confirmar');
  });

  test('keeps the copy button reachable by keyboard', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'depende de JavaScript');
    await page.goto('/support/');
    const button = page.getByRole('button', { name: 'Copiar chave PIX' });
    await button.focus();
    await expect(button).toBeFocused();
  });
});
