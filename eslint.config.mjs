// Regras básicas de JavaScript (stack.md): recomendadas do ESLint, com os globais de cada ambiente.
import { defineConfig } from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';

export default defineConfig([
  { ignores: ['node_modules/', 'coverage/', 'playwright-report/', 'test-results/', '.lighthouseci/', '_site/'] },
  { files: ['**/*.{js,mjs,cjs}'], plugins: { js }, extends: ['js/recommended'] },
  // Módulos do site: ES modules no navegador.
  { files: ['js/main.js', 'js/presentation.js', 'js/modules/**/*.js'], languageOptions: { sourceType: 'module', globals: globals.browser } },
  // Scripts clássicos carregados por <script defer> sem type="module".
  { files: ['js/motion-boot.js'], languageOptions: { sourceType: 'script', globals: globals.browser } },
  // Servidor de desenvolvimento em CommonJS.
  { files: ['server.js'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
  // Scripts de build, configs e testes rodam no Node (os testes de DOM usam jsdom).
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.mjs', '*.mjs'],
    languageOptions: { sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
  },
]);
