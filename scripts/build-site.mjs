#!/usr/bin/env node
// Monta _site/ com SÓ os arquivos públicos (lista explícita) para o deploy do GitHub Pages.
// Uso: node scripts/build-site.mjs [--root <dir>] [--out <dir>]
// Lista explícita (e não "tudo menos o que atrapalha"): arquivo novo na raiz nunca vai ao ar por acidente.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Tudo que o site publicado carrega; nada de tests/, scripts/, docs/, data/, partials/, server.js ou package*.json. */
export const PUBLIC_ENTRIES = [
  'index.html', '404.html',
  'about', 'missions', 'gallery', 'support', 'privacy',
  'css', 'js', 'fonts', 'images', 'favicons',
  'site.webmanifest', 'robots.txt', 'sitemap.xml', 'llms.txt',
];

const SITE_ORIGIN_PATTERN = /^https:\/\/holyplace\.com\.br(?=\/|$)/;

/** Copia a lista pública para a pasta de saída (recriada do zero) e devolve os caminhos relativos copiados. */
export function buildSite(root, outDir) {
  const missing = PUBLIC_ENTRIES.filter((entry) => !existsSync(join(root, entry)));
  if (missing.length > 0) throw new Error(`Public entries not found: ${missing.join(', ')}`);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const entry of PUBLIC_ENTRIES) {
    cpSync(join(root, entry), join(outDir, entry), { recursive: true });
  }
  return listFiles(outDir);
}

/** Lista recursiva dos arquivos de uma pasta, em caminhos relativos com "/". */
export function listFiles(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, base) : [relative(base, full).split(sep).join('/')];
  });
}

/** Extrai as referências locais de um arquivo publicado (HTML, CSS, JS com import relativo ou manifesto). */
export function extractReferences(file, text) {
  const refs = [];
  if (file.endsWith('.html')) {
    for (const [, , value] of text.matchAll(/\b(?:href|src|poster)\s*=\s*(["'])(.*?)\1/gs)) refs.push(value.trim());
    for (const [, , value] of text.matchAll(/\bsrcset\s*=\s*(["'])(.*?)\1/gs)) {
      for (const candidate of value.split(',')) refs.push(candidate.trim().split(/\s+/)[0]);
    }
    for (const [tag] of text.matchAll(/<meta\b[^>]*>/gis)) {
      if (!/\b(?:property|name)\s*=\s*(["'])(?:og:image|twitter:image)\1/i.test(tag)) continue;
      const content = /\bcontent\s*=\s*(["'])(.*?)\1/is.exec(tag);
      if (content) refs.push(content[2].trim());
    }
  } else if (file.endsWith('.css')) {
    for (const [, , value] of text.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gs)) refs.push(value.trim());
  } else if (file.endsWith('.js')) {
    for (const [, , value] of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\1/g)) refs.push(value);
  } else if (file.endsWith('.webmanifest')) {
    for (const [, value] of text.matchAll(/"(?:src|start_url)"\s*:\s*"([^"]+)"/g)) refs.push(value);
  }
  return refs.filter(Boolean);
}

/** Resolve uma referência para um caminho relativo à raiz do site; null se for externa ou irrelevante. */
function toSitePath(file, ref) {
  const clean = ref.replace(SITE_ORIGIN_PATTERN, '').split('#')[0].split('?')[0];
  if (!clean || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(clean)) return null;
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    // Codificação inválida: usa o texto como está; o arquivo não será encontrado e a referência aparece como faltante.
  }
  const resolved = decoded.startsWith('/') ? posix.normalize(decoded) : posix.normalize(posix.join(posix.dirname(file), decoded));
  return resolved.replace(/^\/+/, '');
}

/** Referências de arquivos publicados que não existem na pasta de saída. */
export function findMissingReferences(outDir) {
  const problems = [];
  for (const file of listFiles(outDir)) {
    if (!/\.(?:html|css|js|webmanifest)$/.test(file)) continue;
    const text = readFileSync(join(outDir, file), 'utf8');
    for (const ref of extractReferences(file, text)) {
      const target = toSitePath(file, ref);
      if (target === null) continue;
      const full = join(outDir, target);
      const found = existsSync(full) && (statSync(full).isFile() || existsSync(join(full, 'index.html')));
      if (target !== '' && !found) problems.push(`${file}: missing ${ref}`);
    }
  }
  return problems;
}

/** Argumento "--chave valor" da linha de comando, ou o padrão. */
function readOption(args, name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? resolve(args[index + 1]) : fallback;
}

// Só roda como CLI (workflow do Pages); nos testes as funções são importadas.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const root = readOption(process.argv, '--root', defaultRoot);
  const outDir = readOption(process.argv, '--out', join(root, '_site'));
  const files = buildSite(root, outDir);
  const problems = findMissingReferences(outDir);
  if (problems.length > 0) {
    console.error(`Site build has missing references (${problems.length}):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Site built in ${outDir}: ${files.length} files.`);
}
