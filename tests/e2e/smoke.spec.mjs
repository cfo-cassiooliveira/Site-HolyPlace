import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Páginas publicadas; cada tarefa de página acrescenta a sua aqui.
const PAGES = ['/', '/about/', '/missions/', '/gallery/', '/support/', '/privacy/', '/404.html'];

for (const path of PAGES) {
  test.describe(`page ${path}`, () => {
    test('opens with a title, an h1 and no console, network or CSP errors', async ({ page }) => {
      const problems = [];
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console: ${message.text()}`);
      });
      page.on('pageerror', (error) => problems.push(`exceção: ${error.message}`));
      page.on('requestfailed', (request) => problems.push(`rede: ${request.url()}`));
      page.on('response', (response) => {
        if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
      });

      await page.goto(path);

      await expect(page).toHaveTitle(/Holy Place/);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(problems).toEqual([]);
    });

    test('has no horizontal scroll', async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('has no serious or critical axe violations', async ({ page, javaScriptEnabled }) => {
      // O axe é injetado por script: sem JavaScript não há como rodá-lo.
      test.skip(!javaScriptEnabled, 'axe exige JavaScript habilitado');
      // Com movimento reduzido todo o conteúdo já nasce no estado final: o axe confere a página inteira (inclusive
      // abaixo da dobra) e não mede texto no meio de uma revelação, o que fazia o contraste falhar no runner lento do CI.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      // Entradas e revelações em andamento deixam o texto semitransparente e enganam o cálculo de contraste.
      await page.evaluate(() => Promise.all(document.getAnimations()
        .filter((animation) => Number.isFinite(animation.effect.getComputedTiming().endTime))
        .map((animation) => animation.finished.catch(() => {}))));
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const serious = violations.filter((violation) => ['serious', 'critical'].includes(violation.impact));
      expect(serious.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
    });
  });
}
