import { expect, test } from '@playwright/test';

test.describe('missions agenda', () => {
  test('lists future missions in date order', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'a agenda é filtrada por JavaScript');
    await page.clock.install({ time: new Date('2027-06-01T12:00:00-03:00') });
    await page.goto('/missions/');
    // Espera o filtro do módulo da agenda, que pode rodar depois do carregamento da página.
    await expect(page.locator('[data-agenda-item] .agenda__title')).toHaveText(['Festival de Inverno', 'Setembro Amarelo nas ruas', 'Cantata de Natal']);
    await expect(page.locator('[data-agenda-empty]')).toBeHidden();
  });

  test('shows the empty state when every mission has passed', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'a agenda é filtrada por JavaScript');
    await page.clock.install({ time: new Date('2028-01-10T12:00:00-03:00') });
    await page.goto('/missions/');
    await expect(page.getByText('Nenhuma missão marcada agora. Segue a gente no Instagram para saber das próximas.')).toBeVisible();
    await expect(page.locator('ol.agenda')).toBeHidden();
  });

  test('offers the Saturday group and the invitation channels', async ({ page }) => {
    await page.goto('/missions/');
    await expect(page.getByRole('link', { name: /Quero participar do Grupo de Sábado/ })).toHaveAttribute('href', /wa\.me/);
    await expect(page.getByRole('link', { name: /Mandar direct no Instagram/ })).toHaveAttribute('href', /instagram\.com\/holyplacebatatais/);
  });
});
