import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    // Só os testes unitários; E2E e visuais rodam no Playwright.
    include: ['tests/unit/**/*.test.mjs'],
    coverage: {
      provider: 'v8',
      // lcov é o formato lido pelo SonarQube (sonar.javascript.lcov.reportPaths).
      reporter: ['text-summary', 'lcov'],
      include: ['js/**/*.js', 'scripts/**/*.mjs', 'server.js'],
    },
  },
});
