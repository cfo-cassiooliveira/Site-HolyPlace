import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Pastas que nunca fazem parte do site publicado.
const IGNORED_DIRS = new Set(['node_modules', 'docs', 'coverage', 'test-results', 'playwright-report', 'assets-src', 'tests', 'scripts', 'og-templates', '_site']);

const CHECKS = [
  { name: 'pending content (data-pending)', pattern: /\bdata-pending\b/ },
  { name: 'reserved .invalid host', pattern: /https?:\/\/[^\s"'<>/]+\.invalid\b/i },
  { name: 'noindex (prototype preview not indexable)', pattern: /<meta\b(?=[^>]*\bname\s*=\s*["']robots["'])[^>]*\bnoindex\b/i },
  { name: 'unauthorized photo (images/photos, PC-24)', pattern: /images\/photos\//i },
  { name: 'draft marker (TODO, FIXME, lorem ipsum)', pattern: /\b(?:TODO|FIXME)\b|lorem ipsum/i },
];

/** Lista os HTML, JSON, JS e CSS do site publicado (relativos à raiz), ignorando as pastas de apoio. */
function listSiteFiles(root, dir = root) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listSiteFiles(root, full));
    } else if (/\.(html|json|js|css)$/.test(entry.name) && entry.name !== 'package.json' && entry.name !== 'package-lock.json') {
      files.push(full);
    }
  }
  return files;
}

/** Resolve um link interno para um arquivo existente; pasta vale como pasta/index.html. */
function internalTargetExists(root, file, href) {
  const raw = href.split('#')[0].split('?')[0];
  if (!raw) return true;
  // %20 e afins: o arquivo no disco tem o nome decodificado.
  let clean = raw;
  try {
    clean = decodeURIComponent(raw);
  } catch {
    // Codificação inválida: checa o texto como está, o que normalmente aponta link quebrado.
  }
  const base = clean.startsWith('/') ? join(root, clean) : resolve(dirname(file), clean);
  const target = resolve(base);
  if (target !== resolve(root) && !target.startsWith(resolve(root) + sep)) return false;
  if (existsSync(target) && statSync(target).isFile()) return true;
  return existsSync(join(target, 'index.html'));
}

/** Extrai os destinos locais ou externos de href, src, poster, srcset e das metas de imagem de compartilhamento. */
function extractLinks(html) {
  const links = [];
  for (const [, , value] of html.matchAll(/\b(?:href|src|poster)\s*=\s*(["'])(.*?)\1/gs)) links.push(value.trim());
  for (const [, , value] of html.matchAll(/\bsrcset\s*=\s*(["'])(.*?)\1/gs)) {
    // Cada candidato é "url descritor"; só a URL interessa.
    for (const candidate of value.split(',')) links.push(candidate.trim().split(/\s+/)[0]);
  }
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gis)) {
    if (!/\b(?:property|name)\s*=\s*(["'])(?:og:image|twitter:image)\1/i.test(tag)) continue;
    const content = /\bcontent\s*=\s*(["'])(.*?)\1/is.exec(tag);
    if (content) links.push(content[2].trim());
  }
  return links.filter(Boolean);
}

/** Procura pendências que impedem a publicação. Devolve a lista de problemas (vazia = liberado). */
export function checkRelease(root) {
  const problems = [];
  for (const file of listSiteFiles(root)) {
    const rel = relative(root, file).split(sep).join('/');
    const text = readFileSync(file, 'utf8');

    for (const { name, pattern } of CHECKS) {
      if (pattern.test(text)) problems.push(`${rel}: ${name}`);
    }

    if (!file.endsWith('.html')) continue;
    for (const href of extractLinks(text)) {
      // Externos, âncoras e esquemas especiais não apontam para arquivo local.
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) continue;
      if (!internalTargetExists(root, file, href)) problems.push(`${rel}: broken internal link (${href})`);
    }
  }
  return problems;
}

// Só roda como CLI (npm run check:release); nos testes a função é importada.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = checkRelease(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
  if (problems.length > 0) {
    console.error(`Release blocked (${problems.length}):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('Release ready: no pending items.');
}
