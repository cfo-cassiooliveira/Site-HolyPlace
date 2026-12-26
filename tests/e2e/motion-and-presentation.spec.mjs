import { expect, test } from '@playwright/test';

// Movimento sem botão de pausar (WCAG 2.2.2) e etiquetas de pendência (padrão limpo; ?apresentacao as mostra).

const PAGES = ['/', '/about/', '/missions/', '/gallery/', '/support/', '/privacy/', '/404.html'];
const marqueeTrack = (page) => page.locator('.marquee.is-running .marquee__track').first();
const trackState = (page) => marqueeTrack(page).evaluate((track) => track.getAnimations().map((animation) => animation.playState)[0]);

test.describe('motion without a pause button (WCAG 2.2.2)', () => {
  test.beforeEach(async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o movimento depende de JavaScript');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('the footer has no pause button', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('button', { name: /animações/ }), path).toHaveCount(0);
    }
  });

  test('every infinite animation belongs to a marquee that pauses; everything else ends within 5 s', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForTimeout(600);
      const offenders = await page.evaluate(() => document.getAnimations().flatMap((animation) => {
        const target = animation.effect?.target;
        const timing = animation.effect?.getComputedTiming?.();
        if (!timing || animation.constructor.name === 'CSSTransition') return [];
        const label = (target?.className?.toString?.() || target?.tagName || '?') + ' ' + (animation.animationName || '');
        // Indicador de carregamento mostra um estado real e some quando termina.
        if (target?.closest?.('[data-embed-state="loading"]')) return [];
        if (timing.iterations === Infinity) {
          const marquee = target?.closest?.('.marquee.is-running');
          const pausable = marquee && marquee.getAttribute('tabindex') === '0' && marquee.getAttribute('role') === 'group';
          return pausable ? [] : [label + ' (infinita sem pausa)'];
        }
        return timing.endTime > 5000 ? [label + ' (' + Math.round(timing.endTime) + ' ms)'] : [];
      }));
      expect(offenders, path).toEqual([]);
    }
  });

  test('the marquee pauses with focus, click and Enter or Space, and exposes how to do it', async ({ page }) => {
    await page.goto('/');
    const marquee = page.locator('.marquee.is-running').first();
    await marquee.scrollIntoViewIfNeeded();
    await expect(marquee).toHaveAttribute('role', 'group');
    await expect(marquee).toHaveAttribute('tabindex', '0');
    await expect(marquee).toHaveAccessibleDescription(/pausar/);
    expect(await trackState(page)).toBe('running');

    await marquee.focus();
    await expect.poll(() => trackState(page)).toBe('paused');
    await marquee.evaluate((node) => node.blur());
    await expect.poll(() => trackState(page)).toBe('running');

    await marquee.focus();
    await page.keyboard.press('Enter');
    await marquee.evaluate((node) => node.blur());
    await expect(marquee).toHaveClass(/is-paused/);
    await expect.poll(() => trackState(page)).toBe('paused');
    await expect(marquee).toHaveAccessibleDescription(/retomar/);

    await marquee.focus();
    await page.keyboard.press('Space');
    await marquee.evaluate((node) => node.blur());
    await expect(marquee).not.toHaveClass(/is-paused/);
    await expect.poll(() => trackState(page)).toBe('running');
  });

  test('a tap or click toggles the pause', async ({ page }) => {
    await page.goto('/');
    const marquee = page.locator('.marquee.is-running').first();
    await marquee.scrollIntoViewIfNeeded();
    await marquee.click({ position: { x: 5, y: 5 } });
    await expect(marquee).toHaveClass(/is-paused/);
    await marquee.click({ position: { x: 5, y: 5 } });
    await expect(marquee).not.toHaveClass(/is-paused/);
  });

  test('reduced motion: no marquee running and no looping animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.marquee.is-running')).toHaveCount(0);
    const infinite = await page.evaluate(() => document.getAnimations().filter((animation) => animation.effect.getComputedTiming().iterations === Infinity).length);
    expect(infinite).toBe(0);
  });
});

const labelContent = (page) => page.evaluate(() => getComputedStyle(document.querySelector('.story__text[data-pending]'), '::after').content);

test.describe('pending labels (clean by default)', () => {
  test('the default is the clean site: no label, seal, dotted outline or reserved space', async ({ page }) => {
    await page.goto('/about/');
    // Os atributos continuam no HTML (o check:release depende deles), mas nada é desenhado.
    expect(await page.locator('[data-pending]').count()).toBeGreaterThan(0);
    await expect(page.locator('html')).not.toHaveClass(/show-pending/);
    const style = await page.evaluate(() => {
      const node = document.querySelector('.story__text[data-pending]');
      const css = getComputedStyle(node);
      return { content: getComputedStyle(node, '::after').content, outline: css.outlineStyle, padding: css.paddingBlockStart };
    });
    expect(style.content).not.toContain('Conteúdo provisório');
    expect(style.outline).toBe('none');
    expect(style.padding).toBe('0px');
    expect(await page.locator('body').innerText()).not.toContain('Conteúdo provisório');
  });

  test('stays clean on every page without ?apresentacao', async ({ page }) => {
    for (const path of ['/', '/about/', '/missions/', '/gallery/', '/support/', '/privacy/']) {
      await page.goto(path);
      await expect(page.locator('html'), path).not.toHaveClass(/show-pending/);
      expect(await page.locator('body').innerText(), path).not.toContain('Conteúdo provisório');
    }
  });

  test('?apresentacao shows the labels and keeps them while navigating the tab', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o modo depende de JavaScript');
    await page.goto('/about/?apresentacao');
    await expect(page.locator('html')).toHaveClass(/show-pending/);
    expect(await labelContent(page)).toContain('Conteúdo provisório');
    for (const path of ['/', '/missions/', '/gallery/', '/support/', '/privacy/']) {
      await page.goto(path);
      await expect(page.locator('html'), path).toHaveClass(/show-pending/);
    }
    await page.goto('/about/');
    expect(await labelContent(page)).toContain('Conteúdo provisório');
  });

  test('?apresentacao=0 goes back to the clean site and forgets the choice', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o modo depende de JavaScript');
    await page.goto('/about/?apresentacao');
    await expect(page.locator('html')).toHaveClass(/show-pending/);
    await page.goto('/about/?apresentacao=0');
    await expect(page.locator('html')).not.toHaveClass(/show-pending/);
    expect(await labelContent(page)).not.toContain('Conteúdo provisório');
    await page.goto('/missions/');
    await expect(page.locator('html')).not.toHaveClass(/show-pending/);
  });

  test('without JavaScript the site is clean and ?apresentacao has no effect', async ({ page, javaScriptEnabled }) => {
    test.skip(javaScriptEnabled, 'só no projeto sem JavaScript');
    for (const path of ['/about/', '/about/?apresentacao']) {
      await page.goto(path);
      await expect(page.locator('html')).not.toHaveClass(/show-pending/);
      expect(await labelContent(page)).not.toContain('Conteúdo provisório');
    }
  });
});
