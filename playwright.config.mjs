import { defineConfig, devices } from '@playwright/test';

// Porta própria dos testes: nunca reaproveita outro site (ex.: Site-Principal) que esteja na 8000.
const PORT = 8010;
const BASE_URL = `http://localhost:${PORT}`;

/**
 * Projeto baseado em um dispositivo do Playwright, com o viewport exato da matriz RNF-02.
 * Os descritores de `devices` trazem a área útil do navegador; a matriz do projeto usa a tela inteira.
 */
function device(name, deviceName, width, height, extra = {}) {
  const descriptor = devices[deviceName];
  if (!descriptor) throw new Error(`Dispositivo inexistente no Playwright: ${deviceName}`);
  return {
    name,
    use: { ...descriptor, viewport: { width, height }, screen: { width, height }, ...extra },
  };
}

// Jornadas funcionais e acessibilidade (tests/e2e), nas quatro classes do plan.md §10.
const functional = {
  testDir: './tests/e2e',
  testMatch: '**/*.spec.mjs',
};

const functionalProjects = [
  device('android-chromium', 'Pixel 7', 360, 800),
  device('iphone-webkit', 'iPhone 14', 390, 844),
  device('ipad-webkit', 'iPad Mini', 820, 1180),
  device('desktop-chromium', 'Desktop Chrome', 1440, 900),
].map((project) => ({ ...functional, ...project }));

// Mesma jornada com JavaScript desligado: o conteúdo principal precisa existir no HTML.
const noJsProject = {
  ...functional,
  ...device('no-js', 'Pixel 7', 360, 800, { javaScriptEnabled: false }),
};

// Matriz de verificação visual do RNF-02 (tests/visual): [nome, dispositivo-base, largura, altura].
const matrix = [
  // Android (Chromium)
  ['android-360x800', 'Pixel 7', 360, 800],
  ['android-412x915', 'Pixel 7', 412, 915],
  ['android-landscape-844x390', 'Pixel 7', 844, 390],
  ['android-fold-360x740', 'Galaxy S24', 360, 740],
  ['tablet-android-800x1280', 'Galaxy Tab S9', 800, 1280],
  // iPhone (WebKit)
  ['iphone-se-375x667', 'iPhone SE (3rd gen)', 375, 667],
  ['iphone-390x844', 'iPhone 14', 390, 844],
  ['iphone-pro-max-430x932', 'iPhone 15 Pro Max', 430, 932],
  ['iphone-landscape-844x390', 'iPhone 14', 844, 390],
  // iPad (WebKit)
  ['ipad-768x1024', 'iPad Mini', 768, 1024],
  ['ipad-landscape-1024x768', 'iPad Mini', 1024, 768],
  ['ipad-air-820x1180', 'iPad Mini', 820, 1180],
  ['ipad-pro-1024x1366', 'iPad Pro 11', 1024, 1366],
  // Desktop, ultra e mínimo de reflow (Chromium)
  ['desktop-1366x768', 'Desktop Chrome', 1366, 768],
  ['desktop-1440x900', 'Desktop Chrome', 1440, 900],
  ['desktop-1920x1080', 'Desktop Chrome', 1920, 1080],
  ['ultra-2560x1440', 'Desktop Chrome', 2560, 1440],
  ['ultra-3440x1440', 'Desktop Chrome', 3440, 1440],
  ['ultra-4k-3840x2160', 'Desktop Chrome', 3840, 2160],
  ['min-320x640', 'Pixel 7', 320, 640],
].map(([name, deviceName, width, height]) => ({
  testDir: './tests/visual',
  testMatch: '**/*.spec.mjs',
  ...device(`matrix-${name}`, deviceName, width, height),
}));

export default defineConfig({
  fullyParallel: true,
  // O axe no WebKit é lento em máquina carregada; menos workers e mais tempo evitam falso negativo.
  timeout: 90_000,
  workers: process.env.CI ? 2 : 3,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: BASE_URL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [...functionalProjects, noJsProject, ...matrix],
  webServer: {
    command: 'node server.js',
    env: { PORT: String(PORT) },
    url: BASE_URL,
    reuseExistingServer: false,
  },
});
