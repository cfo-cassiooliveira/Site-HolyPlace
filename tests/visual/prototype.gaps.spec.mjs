import { expect, test } from '@playwright/test';

// Lacunas do T03 (QA Onda 3): teclado, menu, dock/WhatsApp, sem JS e movimento reduzido.
async function open(page, reducedMotion = true) {
  await page.emulateMedia({ reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
}

const isPhonePortrait = (page) => {
  const { width, height } = page.viewportSize();
  return width < 992 && height > 500;
};
const isPhoneLandscape = (page) => {
  const { width, height } = page.viewportSize();
  return width < 992 && height <= 500;
};

test.describe('prototype home: gaps', () => {
  test('skip link is the first tab stop and becomes visible', async ({ page, browserName }) => {
    // WebKit não foca links com Tab por padrão (preferência do Safari); a checagem vale no Chromium.
    test.skip(browserName === 'webkit', 'Tab não alcança links no WebKit');
    await open(page);
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    const box = await skip.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#conteudo$/);
  });

  test('menu sheet traps focus, closes with Esc and returns focus to the trigger', async ({ page }) => {
    test.skip(!isPhonePortrait(page), 'o dock só existe em celular retrato');
    await open(page);
    const trigger = page.locator('.dock__menu');
    await trigger.focus();
    await page.keyboard.press('Enter');
    const menu = page.locator('#menu');
    await expect(menu).toHaveClass(/show/);
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement.closest('#menu'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveClass(/show/);
    await expect(trigger).toBeFocused();
  });

  test('dock CTA and WhatsApp button appear only after the hero CTA leaves the screen', async ({ page }) => {
    test.skip(!isPhonePortrait(page), 'dock e WhatsApp flutuante são do celular retrato');
    await open(page);
    const whatsapp = page.locator('.whatsapp-float');
    await expect(whatsapp).toBeHidden();
    await expect(page.locator('.dock__cta')).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
    await expect(whatsapp).toBeVisible();
    await expect(page.locator('.dock__cta')).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(whatsapp).toBeHidden();
  });

  test('phone landscape hides the dock and shows the menu button in the header', async ({ page }) => {
    test.skip(!isPhoneLandscape(page), 'só celular deitado');
    await open(page);
    await expect(page.locator('[data-dock]')).toBeHidden();
    await expect(page.locator('.site-header__menu')).toBeVisible();
  });

  test('keyboard focus is always visible on header and hero links', async ({ page }) => {
    await open(page);
    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
      const outline = await page.evaluate(() => {
        const style = getComputedStyle(document.activeElement);
        return { width: parseFloat(style.outlineWidth), style: style.outlineStyle, shadow: style.boxShadow };
      });
      expect((outline.style !== 'none' && outline.width >= 2) || outline.shadow !== 'none').toBe(true);
    }
  });

  test('with reduced motion no content stays hidden without scrolling through the page', async ({ page }) => {
    await open(page, true);
    const hidden = await page.evaluate(() =>
      [...document.querySelectorAll('main section')]
        .filter((s) => Number(getComputedStyle(s).opacity) < 1 || [...s.querySelectorAll('*')].some((e) => getComputedStyle(e).opacity === '0' && e.offsetParent && !e.closest('[aria-hidden="true"]')))
        .map((s) => s.className));
    expect(hidden).toEqual([]);
  });
});

test('dock CTA text fits inside the button on narrow phones', async ({ page }) => {
  test.skip(page.viewportSize().width >= 768, 'dock é do celular');
  await page.goto('/');
  await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
  const cta = page.locator('.dock__cta');
  for (const width of [320, 359, 360]) {
    await page.setViewportSize({ width, height: 700 });
    await expect(cta).toHaveAccessibleName(/^Avise-me pelo Instagram/);
    // Sobra do texto que não cabe: precisa ser zero, com a animação de entrada já terminada.
    await expect.poll(() => cta.evaluate((node) => node.scrollWidth - node.clientWidth), { message: `${width}px` }).toBeLessThanOrEqual(0);
  }
});
