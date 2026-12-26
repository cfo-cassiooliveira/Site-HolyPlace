#!/usr/bin/env node
// Aplica a fonte única (data/*.json + partials/*.html) às regiões compartilhadas dos HTML
// e gera o sitemap.xml. Uso: node scripts/sync-shared.mjs [--check] [--root <dir>]
//
// Fotos: marcadores <!-- picture:categoria/slug ... --> viram <picture> a partir do manifest (scripts/picture.mjs).
// Região no HTML:   <!-- shared:nome --> ... <!-- /shared:nome -->  (partial: partials/nome.html)
// Placeholders:     {{a.b}} (escapado para HTML) · {{json a.b}} (JSON seguro dentro de <script>)
// Listas:           {{#each a.lista where="campo:valor"}} ... {{campo}} ... {{/each}}
// Contexto:         site (data/site.json), edition (data/edition.json, opcional) e
//                   page (site.pages[<caminho do HTML>], ex.: "about/index.html").
// Em itens com "id": {{ariaCurrent}} = "page" se id == page.nav, senão "false" (aria-current do menu).
// Limitações:       sem {{#each}} aninhado (gera erro); {{chave}} só aceita string, number ou boolean.
// Quebras de linha: cada página mantém o seu estilo (LF ou CRLF); o --check ignora essa diferença.
// Validação:        URLs do site.json só https (mailto:/tel: em "href"); datas do edition.json ISO com offset.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPictures, readManifest } from './picture.mjs';

// Pastas que nunca contêm páginas do site.
const SKIPPED_DIRS = new Set([
  'node_modules', '.git', 'partials', 'data', 'tests', 'docs', 'coverage',
  'og-templates', 'assets-src', 'images', 'fonts', 'css', 'js', 'scripts', '.github',
  'test-results', 'playwright-report', '.lighthouseci', '_site',
]);
const REGION_PATTERN = /<!-- shared:([a-z0-9-]+) -->([\s\S]*?)<!-- \/shared:\1 -->/g;
const OPEN_PATTERN = /<!-- shared:([a-z0-9-]+) -->/g;
const CLOSE_PATTERN = /<!-- \/shared:([a-z0-9-]+) -->/g;
const EACH_SOURCE = '{{#each ([\\w.]+) where="(\\w+):([^"]*)"}}\\n?([\\s\\S]*?){{\\/each}}';
const EACH_PATTERN = new RegExp(EACH_SOURCE, 'g');
const TOKEN_PATTERN = new RegExp(`${EACH_SOURCE}|{{(json )?([\\w.]+)}}`, 'g');
const URL_KEYS = new Set(['url', 'href', 'src', 'sameAs', 'image', 'logo']);
const RELATIVE_URL_KEYS = new Set(['href', 'src', 'image', 'logo']);
const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

// Impede que "</script>", "<!--" e separadores de linha Unicode encerrem ou quebrem o bloco.
export function serializeJson(value) {
  return JSON.stringify(value, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function lookup(context, path, where) {
  let current = context;
  for (const key of path.split('.')) {
    // hasOwn evita chaves herdadas, como "constructor" ou "__proto__".
    if (current === null || typeof current !== 'object' || !Object.hasOwn(current, key)) {
      throw new Error(`Unknown key "${path}" in ${where}`);
    }
    current = current[key];
  }
  return current;
}

function textValue(value, path, where) {
  if (!['string', 'number', 'boolean'].includes(typeof value)) {
    throw new Error(`Key "${path}" in ${where} must be a string, number or boolean to be rendered as text`);
  }
  return escapeHtml(value);
}

// Em cada item de lista com "id": {{ariaCurrent}} vale "page" quando o id é o da página (page.nav), senão "false".
// Serve ao aria-current do menu sem condicional no template.
function ariaCurrentFor(item, context) {
  const currentId = context.page?.nav;
  return item.id !== undefined && currentId !== undefined && item.id === currentId ? 'page' : 'false';
}

// Uma única passada: o texto produzido por um token nunca é reinterpretado como template.
export function render(template, context, where = 'template') {
  if (/{{[#/]each/.test(template.replace(EACH_PATTERN, ''))) {
    throw new Error(`Malformed or nested {{#each}} in ${where}`);
  }
  return template.replace(TOKEN_PATTERN, (_, listPath, field, expected, body, json, path) => {
    if (listPath === undefined) {
      const value = lookup(context, path, where);
      if (!json) return textValue(value, path, where);
      if (value === undefined) throw new Error(`Key "${path}" in ${where} is undefined`);
      return serializeJson(value);
    }
    const list = lookup(context, listPath, where);
    if (!Array.isArray(list)) throw new Error(`Key "${listPath}" is not a list in ${where}`);
    return list
      .filter((item) => item !== null && typeof item === 'object' && String(item[field]) === expected)
      .map((item) => render(body, { ...context, ...item, ariaCurrent: ariaCurrentFor(item, context) }, where))
      .join('');
  });
}

// Valida a estrutura das regiões antes de qualquer troca: aberta e fechada uma única vez, sem repetição.
function assertRegions(html, file) {
  const opens = [...html.matchAll(OPEN_PATTERN)].map((match) => match[1]);
  const closes = [...html.matchAll(CLOSE_PATTERN)].map((match) => match[1]);
  for (const name of new Set([...opens, ...closes])) {
    const openCount = opens.filter((item) => item === name).length;
    const closeCount = closes.filter((item) => item === name).length;
    if (openCount > 1 || closeCount > 1) {
      throw new Error(`Duplicate region "${name}" in ${file}`);
    }
    if (openCount === 0 || closeCount === 0) {
      throw new Error(`Region "${name}" in ${file} is missing its ${openCount === 0 ? 'opening' : 'closing'} marker`);
    }
    if (html.indexOf(`<!-- shared:${name} -->`) > html.indexOf(`<!-- /shared:${name} -->`)) {
      throw new Error(`Region "${name}" in ${file} is closed before it is opened`);
    }
  }
}

const detectEol = (text) => (text.includes('\r\n') ? '\r\n' : '\n');
const withEol = (text, eol) => (eol === '\n' ? text : text.replace(/\n/g, eol));
const normalizeEol = (text) => text.replace(/\r\n/g, '\n');

export function applyRegions(html, file, context, readPartial) {
  assertRegions(html, file);
  const eol = detectEol(html);
  return html.replace(REGION_PATTERN, (_, name) => {
    const partial = normalizeEol(readPartial(name));
    const rendered = render(partial, context, `${file} (partial "${name}")`).trimEnd();
    return withEol(`<!-- shared:${name} -->\n${rendered}\n<!-- /shared:${name} -->`, eol);
  });
}

function pageUrl(baseUrl, pagePath) {
  const clean = pagePath.replace(/(^|\/)index\.html$/, '$1');
  return `${baseUrl.replace(/\/$/, '')}/${clean}`;
}

export function buildSitemap(site) {
  const entries = Object.entries(site.pages ?? {})
    .filter(([, page]) => !page.noindex)
    .map(([path, page]) => {
      const lastmod = page.lastmod ? `\n    <lastmod>${escapeHtml(page.lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeHtml(pageUrl(site.url, path))}</loc>${lastmod}\n  </url>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

function validateUrl(value, key, where) {
  // Caracteres de controle são recusados de propósito: viram URL quebrada ou injeção no HTML gerado.
  // eslint-disable-next-line no-control-regex
  if (typeof value !== 'string' || /[\s\u0000-\u001f]/.test(value) || value.startsWith('//')) {
    throw new Error(`Invalid URL in ${where}: "${key}" must be a string without spaces`);
  }
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1]?.toLowerCase();
  const allowed = scheme === 'https' || (key === 'href' && (scheme === 'mailto' || scheme === 'tel'));
  const relative = scheme === undefined && RELATIVE_URL_KEYS.has(key);
  if (!allowed && !relative) {
    throw new Error(`Invalid URL in ${where}: "${key}" must use https${key === 'href' ? ', mailto or tel' : ''} (got "${value.slice(0, 40)}")`);
  }
}

// Valida na borda os campos de URL de qualquer profundidade (string ou lista de strings).
export function validateUrls(node, where, path = '') {
  if (Array.isArray(node)) {
    node.forEach((item, index) => validateUrls(item, where, `${path}[${index}]`));
  } else if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      const here = path ? `${path}.${key}` : key;
      if (!URL_KEYS.has(key)) {
        validateUrls(value, where, here);
      } else if (Array.isArray(value)) {
        value.forEach((item, index) => validateUrl(item, key, `${where} at ${here}[${index}]`));
      } else {
        validateUrl(value, key, `${where} at ${here}`);
      }
    }
  }
}

function parseIsoDate(value, name, where) {
  if (typeof value !== 'string' || !ISO_WITH_OFFSET.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error(`Invalid ${name} in ${where}: expected ISO 8601 with offset, e.g. 2027-03-20T19:00:00-03:00`);
  }
  return Date.parse(value);
}

// O evento dura 3 dias: com início, o fim é obrigatório e não pode ser anterior.
export function validateEdition(edition) {
  for (const [scope, node] of [['edition', edition], ['edition.next', edition?.next]]) {
    if (node === null || typeof node !== 'object' || node.startDate === undefined) continue;
    const where = `data/edition.json (${scope})`;
    const start = parseIsoDate(node.startDate, 'startDate', where);
    if (node.endDate === undefined) throw new Error(`Missing endDate in ${where}: required when startDate is set`);
    if (parseIsoDate(node.endDate, 'endDate', where) < start) {
      throw new Error(`Invalid endDate in ${where}: it is before startDate`);
    }
  }
}

function validateSite(site) {
  validateUrls(site, 'data/site.json');
  for (const [path, page] of Object.entries(site.pages ?? {})) {
    const { lastmod } = page;
    const valid = typeof lastmod === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(lastmod)
      && !Number.isNaN(Date.parse(lastmod)) && new Date(lastmod).toISOString().startsWith(lastmod);
    if (lastmod !== undefined && !valid) {
      throw new Error(`Invalid lastmod in data/site.json for "${path}": expected YYYY-MM-DD`);
    }
  }
}

function findHtmlFiles(root, dir = root) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return SKIPPED_DIRS.has(entry.name) ? [] : findHtmlFiles(root, join(dir, entry.name));
    }
    return entry.name.endsWith('.html') ? [join(dir, entry.name)] : [];
  });
}

function readJson(path, required) {
  if (!existsSync(path)) {
    if (required) throw new Error(`Required data file not found: ${path}`);
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}: ${error.message}`, { cause: error });
  }
}

// Retorna os arquivos cujo conteúdo muda; só os escreve fora do modo --check.
export function sync({ root, check = false }) {
  const site = readJson(join(root, 'data', 'site.json'), true);
  const edition = readJson(join(root, 'data', 'edition.json'), false);
  validateSite(site);
  if (edition !== undefined) {
    validateUrls(edition, 'data/edition.json');
    validateEdition(edition);
  }
  const readPartial = (name) => {
    const path = join(root, 'partials', `${name}.html`);
    if (!existsSync(path)) throw new Error(`Partial not found: partials/${name}.html`);
    return readFileSync(path, 'utf8');
  };

  const outputs = [];
  for (const file of findHtmlFiles(root)) {
    const original = readFileSync(file, 'utf8');
    if (!original.includes('<!-- shared:') && !original.includes('<!-- picture:')) continue;
    const key = relative(root, file).split(sep).join('/');
    const context = { site, edition, page: site.pages?.[key] ?? {} };
    // Prefixo relativo até a raiz: o do site.json (que pode ser "/" no 404) ou calculado pela profundidade.
    const base = '../'.repeat(key.split('/').length - 1);
    const withRegions = applyRegions(original, key, context, readPartial);
    const updated = applyPictures(withRegions, { base, readManifest: (category) => readManifest(root, category) });
    outputs.push({ file, original, updated });
  }
  if (site.url && site.pages) {
    const file = join(root, 'sitemap.xml');
    const original = existsSync(file) ? readFileSync(file, 'utf8') : '';
    outputs.push({ file, original, updated: withEol(buildSitemap(site), detectEol(original)) });
  }

  // Compara sem o estilo de quebra de linha: checkout com autocrlf não é divergência.
  const changed = outputs.filter(({ original, updated }) => normalizeEol(original) !== normalizeEol(updated));
  if (!check) {
    for (const { file, updated } of changed) writeFileSync(file, updated);
  }
  return changed.map(({ file }) => relative(root, file).split(sep).join('/'));
}

export function main(argv, log = console) {
  const rootIndex = argv.indexOf('--root');
  if (rootIndex >= 0 && (argv[rootIndex + 1] === undefined || argv[rootIndex + 1].startsWith('--'))) {
    throw new Error('Missing value for --root. Usage: sync-shared.mjs [--check] [--root <dir>]');
  }
  const root = resolve(rootIndex >= 0 ? argv[rootIndex + 1] : '.');
  const check = argv.includes('--check');
  const changed = sync({ root, check });
  if (check && changed.length > 0) {
    log.error(`Out of sync with data/ and partials/ (run "npm run sync"):\n  ${changed.join('\n  ')}`);
    return 1;
  }
  log.log(check ? 'Shared regions are in sync.' : `Synced ${changed.length} file(s).`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`sync-shared: ${error.message}`);
    process.exitCode = 1;
  }
}
