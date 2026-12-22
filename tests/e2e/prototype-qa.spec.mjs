import { expect, test } from '@playwright/test';

// QA do protótipo completo: lacunas que as demais specs não cobrem (navegação, dock, privacidade das fachadas,
// conteúdo proibido, abas sem JavaScript, "pular para o conteúdo" e movimento reduzido).

const PAGES = ['/', '/about/', '/missions/', '/gallery/', '/support/', '/privacy/', '/404.html'];
const NAV_PAGES = [['/', 'Evento'], ['/about/', 'Quem somos'], ['/missions/', 'Missões'], ['/gallery/', 'Galeria'], ['/support/', 'Apoie']];

// Redes oficiais: URLs limpas, sem parâmetros de rastreio (LGPD, sem rastreadores).
const SOCIAL = {
  Instagram: 'https://www.instagram.com/holyplacebatatais',
  TikTok: 'https://www.tiktok.com/@holyplacebatatais',
  YouTube: 'https://www.youtube.com/@MissaoHolyPlace',
  Facebook: 'https://www.facebook.com/profile.php?id=100083137080781',
};

test.describe('official social links', () => {
  for (const path of PAGES) {
    test(`footer of ${path} has the clean official URLs, opened safely in a new tab`, async ({ page }) => {
      await page.goto(path);
      const links = await page.locator('footer a[target="_blank"]').evaluateAll((nodes) => nodes.map((node) => ({
        label: node.textContent.trim(), href: node.href, rel: node.rel,
      })));
      for (const [name, url] of Object.entries(SOCIAL)) {
        const link = links.find((item) => item.label.startsWith(name));
        expect(link, `${name} em ${path}`).toBeTruthy();
        expect(link.href).toBe(url);
        expect(link.rel).toContain('noopener');
      }
      const spotify = links.find((item) => item.label.startsWith('Spotify'));
      const threads = links.find((item) => item.label.startsWith('Threads'));
      expect(spotify.href).toMatch(/^https:\/\/open\.spotify\.com\/artist\/[A-Za-z0-9]+$/);
      expect(threads.href).toMatch(/^https:\/\/www\.threads\.(com|net)\/@holyplacebatatais$/);
      for (const link of links) expect(link.href, link.label).not.toMatch(/utm_|fbclid|igshid|\?si=/);
    });
  }
});

test.describe('current page in the navigation', () => {
  for (const [path, label] of NAV_PAGES) {
    test(`${path} marks "${label}" as the current page and no other link`, async ({ page }) => {
      await page.goto(path);
      const current = await page.locator('.site-nav__link[aria-current="page"]').allTextContents();
      expect(current.map((text) => text.trim())).toEqual([label]);
    });
  }
});

test.describe('mobile dock menu', () => {
  test('opens the sheet, Escape closes it and focus returns to the dock button', async ({ page, browserName, javaScriptEnabled }) => {
    test.skip(browserName === 'webkit', 'o Safari não foca botões ao clicar, o retorno de foco não é observável');
    test.skip(!javaScriptEnabled, 'o menu em folha depende de JavaScript');
    await page.goto('/');
    const dockButton = page.locator('.dock__menu');
    test.skip(!(await dockButton.isVisible()), 'o dock só aparece abaixo de 992 px');
    await dockButton.click();
    const sheet = page.locator('#menu');
    await expect(sheet).toHaveClass(/show/);
    // Bootstrap só move o foco para a folha e liga o Escape ao fim da transição ("showing" some).
    await expect(sheet).not.toHaveClass(/showing/);
    await expect(sheet.getByRole('link', { name: 'Galeria' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).not.toHaveClass(/show/);
    await expect(dockButton).toBeFocused();
  });

  test('a link of the sheet navigates to the page', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o menu em folha depende de JavaScript');
    await page.goto('/');
    const dockButton = page.locator('.dock__menu');
    test.skip(!(await dockButton.isVisible()), 'o dock só aparece abaixo de 992 px');
    await dockButton.click();
    await page.locator('#menu').getByRole('link', { name: 'Apoie' }).click();
    await expect(page).toHaveURL(/\/support\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Apoie a missão');
  });
});

test.describe('third-party facades', () => {
  const external = (url) => {
    const { hostname } = new URL(url);
    return !['localhost', 'cdn.jsdelivr.net'].includes(hostname);
  };

  for (const path of ['/', '/gallery/', '/support/']) {
    test(`${path} contacts no third party before a click on a facade`, async ({ page }) => {
      const contacted = [];
      page.on('request', (request) => { if (external(request.url())) contacted.push(request.url()); });
      await page.goto(path, { waitUntil: 'networkidle' });
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 600) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(60);
      }
      expect(contacted).toEqual([]);
      await expect(page.locator('iframe')).toHaveCount(0);
    });
  }

  test('map and Spotify only load on click and move focus to the frame', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'as fachadas dependem de JavaScript');
    await page.route(/openstreetmap\.org|open\.spotify\.com/, (route) => route.abort());
    await page.goto('/');
    for (const [kind, host] of [['osm', 'www.openstreetmap.org'], ['spotify', 'open.spotify.com']]) {
      const facade = page.locator(`[data-embed="${kind}"]`);
      await facade.scrollIntoViewIfNeeded();
      await expect(facade.locator('iframe')).toHaveCount(0);
      await facade.locator('[data-embed-trigger]').click();
      await expect(facade.locator('iframe')).toHaveAttribute('src', new RegExp(`^https://${host.replace(/\./g, '\\.')}/`));
      await expect(facade.locator('iframe')).toBeFocused();
    }
  });
});

test.describe('forbidden content', () => {
  for (const path of PAGES) {
    test(`${path} shows no technical leak, Yamaha or invented date for the 6th edition`, async ({ page }) => {
      await page.goto(`${path}?apresentacao`);
      const text = await page.locator('body').innerText();
      expect(text).not.toMatch(/\bundefined\b|\bnull\b|\bNaN\b|\[object|lorem ipsum|\{\{|\}\}/i);
      // TODO/FIXME em caixa alta: "todo" minúsculo é português.
      expect(text).not.toMatch(/\b(TODO|FIXME)\b/);
      expect(text).not.toMatch(/yamaha/i);
      const html = await page.content();
      expect(html).not.toMatch(/yamaha/i);
      // A 6ª edição não tem data: nada de contagem regressiva nem de data no formato dd/mm/2027 na Home.
      if (path === '/') expect(text).not.toMatch(/\d{1,2}\/\d{1,2}\/2027/);
    });
  }

  test('the 6th edition stays "em breve" with no Event JSON-LD and no Person JSON-LD', async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path);
      const types = await page.locator('script[type="application/ld+json"]').evaluateAll((nodes) => nodes.flatMap((node) => {
        const json = JSON.parse(node.textContent);
        return (Array.isArray(json) ? json : [json['@graph'] ?? json]).flat().map((item) => item['@type']);
      }));
      expect(types, path).not.toContain('Event');
      expect(types, path).not.toContain('Person');
    }
  });
});

test.describe('skip link', () => {
  for (const path of PAGES) {
    test(`${path}: first Tab reaches "Pular para o conteúdo" and Enter moves focus to #conteudo`, async ({ page, browserName, javaScriptEnabled }) => {
      test.skip(!javaScriptEnabled || browserName === 'webkit', 'foco por Tab e no destino: o Safari não foca links com Tab por padrão');
      await page.goto(path);
      await page.keyboard.press('Tab');
      const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/#conteudo$/);
      expect(await page.evaluate(() => document.activeElement.id)).toBe('conteudo');
    });
  }
});

test.describe('schedule tabs', () => {
  test('arrow keys and Home move between the days (APG tabs)', async ({ page, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'as abas dependem de JavaScript');
    await page.goto('/');
    const tabs = page.getByRole('tab');
    await tabs.first().scrollIntoViewIfNeeded();
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#dia-sabado')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(2)).toBeFocused();
    await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(tabs.first()).toBeFocused();
    await expect(page.locator('#dia-sexta')).toBeVisible();
  });

  test('without JavaScript every day of the schedule is still readable', async ({ page, javaScriptEnabled }) => {
    test.skip(javaScriptEnabled, 'só no projeto sem JavaScript');
    await page.goto('/');
    for (const day of ['#dia-sexta', '#dia-sabado', '#dia-domingo']) {
      await expect(page.locator(day), `painel ${day} sem JavaScript`).toBeVisible();
    }
  });
});

test.describe('reduced motion', () => {
  for (const path of PAGES) {
    test(`${path} keeps all text visible (no entrance left at opacity 0)`, async ({ page, javaScriptEnabled }) => {
      test.skip(!javaScriptEnabled, 'o movimento reduzido é tratado pelo JavaScript');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await page.waitForTimeout(500);
      const hidden = await page.evaluate(() => {
        const result = [];
        const skip = '[hidden], noscript, script, style, .visually-hidden, .lightbox, .modal, .gallery-tile__caption, .pix-copy__label--done, [role="tabpanel"]:not(.active), details:not([open]) .faq-item__answer, .offcanvas';
        for (const element of document.querySelectorAll('main *, footer *')) {
          if (element.closest(skip)) continue;
          const own = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
          if (!own) continue;
          let opacity = 1;
          for (let node = element; node && node !== document.body; node = node.parentElement) opacity *= parseFloat(getComputedStyle(node).opacity);
          if (opacity < 0.9) result.push(`${element.tagName}.${element.className}: ${element.textContent.trim().slice(0, 40)}`);
        }
        return result;
      });
      expect(hidden).toEqual([]);
    });
  }
});

test.describe('PIX copy', () => {
  test('copies the key to the clipboard and returns to idle', async ({ page, context, browserName, javaScriptEnabled }) => {
    test.skip(!javaScriptEnabled, 'o botão depende de JavaScript');
    test.skip(browserName !== 'chromium', 'permissão de área de transferência só existe no Chromium');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/support/');
    const button = page.locator('[data-pix-copy]');
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeVisible();
    await expect(page.locator('[data-pix-key]')).toHaveText('50.853.557/0001-43');
    await button.click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('50853557000143');
    await expect(page.locator('[data-pix-status]')).toContainText('copiada');
    await expect(page.locator('.pix-card')).toHaveAttribute('data-state', 'idle', { timeout: 6000 });
  });
});
