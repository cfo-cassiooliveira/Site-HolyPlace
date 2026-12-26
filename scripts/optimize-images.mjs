// Gera as variantes responsivas (AVIF, WebP, JPG) das fotos de `assets-src/` em `images/<category>/`.
// Uso: node scripts/optimize-images.mjs [--src assets-src] [--out images] [--category nome]
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';

const CONTENT_WIDTHS = [480, 768, 1080, 1440, 1920];

/** Perfis de saída (plan.md §6). `aspect` fixo recorta; sem `aspect` mantém a proporção da foto. */
export const PROFILES = {
  content: { widths: CONTENT_WIDTHS },
  fullbleed: { widths: [...CONTENT_WIDTHS, 2560, 3840] },
  poster: { widths: [360, 540, 720], aspect: [9, 16] },
  cover: { widths: [320, 640, 960], aspect: [1, 1] },
};

/** Categoria (pasta em assets-src) -> perfil. Categoria desconhecida usa `content`. */
export const CATEGORY_PROFILES = {
  hero: 'fullbleed',
  fullbleed: 'fullbleed',
  posters: 'poster',
  covers: 'cover',
};

/** Fundo opaco do JPG (off-white da marca). */
export const JPG_BACKGROUND = '#faf9f6';

/** Qualidade por formato: AVIF menor que WebP, que é menor que JPG, para peso visual parecido. */
export const FORMATS = [
  { ext: 'avif', apply: (img) => img.avif({ quality: 50, effort: 4 }) },
  { ext: 'webp', apply: (img) => img.webp({ quality: 78, effort: 4 }) },
  // JPG não tem alpha: achata sobre o off-white da marca, senão a transparência viraria preto.
  { ext: 'jpg', apply: (img) => img.flatten({ background: JPG_BACKGROUND }).jpeg({ quality: 80, mozjpeg: true, progressive: true }) },
];

const SOURCE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.tif']);

/** Nome de arquivo -> slug ASCII em minúsculas (ex.: "Foto Ação 01.JPG" -> "foto-acao-01"). */
export function toSlug(fileName) {
  const stem = basename(fileName, extname(fileName));
  const slug = stem
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) throw new Error(`Cannot derive a slug from file name: ${fileName}`);
  return slug;
}

/** Larguras e alturas das variantes que cabem na foto, sem ampliar (nunca upscale). */
export function planVariants(profile, sourceWidth, sourceHeight) {
  const { widths, aspect } = profile;
  // Com proporção fixa, a maior área recortável limita a largura útil.
  const usableWidth = aspect
    ? Math.min(sourceWidth, Math.floor((sourceHeight * aspect[0]) / aspect[1]))
    : sourceWidth;
  let selected = widths.filter((w) => w <= usableWidth);
  // Foto menor que a menor largura: gera uma única variante no tamanho real.
  if (selected.length === 0) selected = [usableWidth];
  return selected.map((width) => ({
    width,
    height: aspect ? Math.round((width * aspect[1]) / aspect[0]) : Math.round((width * sourceHeight) / sourceWidth),
  }));
}

/** Dimensões da foto já com a orientação EXIF aplicada. */
async function readOrientedSize(file) {
  const meta = await sharp(file).metadata();
  const swapped = meta.orientation >= 5;
  return { width: swapped ? meta.height : meta.width, height: swapped ? meta.width : meta.height };
}

/** Gera as variantes de uma foto e devolve a entrada do manifest. */
async function processImage(file, slug, profileName, outDir) {
  const profile = PROFILES[profileName];
  const source = await readOrientedSize(file);
  const variants = planVariants(profile, source.width, source.height);

  for (const { width, height } of variants) {
    for (const format of FORMATS) {
      // rotate() aplica a orientação EXIF antes de a saída (sem metadados) perdê-la.
      let pipeline = sharp(file).rotate();
      pipeline = profile.aspect
        ? pipeline.resize(width, height, { fit: 'cover', position: sharp.strategy.attention })
        : pipeline.resize({ width, withoutEnlargement: true });
      // Sem keepMetadata(), o sharp converte para sRGB usando o perfil embutido (ex.: Display P3) e remove
      // ICC, EXIF, GPS e XMP da saída.
      await format.apply(pipeline).toFile(join(outDir, `${slug}-${width}.${format.ext}`));
    }
  }

  return {
    slug,
    profile: profileName,
    formats: FORMATS.map((f) => f.ext),
    variants,
  };
}

const VARIANT_NAME = /^.+-\d+\.(avif|webp|jpg)$/;

/** Remove variantes de execuções anteriores que não fazem mais parte do manifest (só nomes `<slug>-<width>.<ext>`). */
async function removeOrphanVariants(outDir, images) {
  const expected = new Set(images.flatMap((i) => i.variants.flatMap((v) => i.formats.map((ext) => `${i.slug}-${v.width}.${ext}`))));
  for (const name of await readdir(outDir)) {
    if (VARIANT_NAME.test(name) && !expected.has(name)) await rm(join(outDir, name));
  }
}

/** Processa todas as fotos de uma categoria e grava `manifest.json` ao lado delas. */
export async function optimizeCategory(srcDir, outRoot, category) {
  const files = (await readdir(join(srcDir, category), { withFileTypes: true }))
    .filter((e) => e.isFile() && SOURCE_EXTENSIONS.has(extname(e.name).toLowerCase()))
    .map((e) => e.name)
    .sort();
  const profileName = CATEGORY_PROFILES[category] ?? 'content';
  const outDir = join(outRoot, category);
  await mkdir(outDir, { recursive: true });

  const images = [];
  const seen = new Set();
  for (const name of files) {
    const slug = toSlug(name);
    if (seen.has(slug)) throw new Error(`Duplicate slug "${slug}" in category "${category}" (file ${name})`);
    seen.add(slug);
    try {
      images.push(await processImage(join(srcDir, category, name), slug, profileName, outDir));
    } catch (error) {
      throw new Error(`Failed to process ${category}/${name}: ${error.message}`, { cause: error });
    }
  }

  images.sort((a, b) => a.slug.localeCompare(b.slug));
  await removeOrphanVariants(outDir, images);
  const manifest = { version: 1, category, images };
  await writeFile(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

/** Lê `--chave valor` dos argumentos. */
function parseArgs(argv) {
  const options = { src: 'assets-src', out: 'images', category: undefined };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, '');
    if (!(key in options) || argv[i + 1] === undefined) throw new Error(`Invalid argument: ${argv[i]}`);
    options[key] = argv[i + 1];
  }
  return options;
}

/** Ponto de entrada da linha de comando; devolve os manifests gerados. */
export async function main(argv = process.argv.slice(2), log = console.log) {
  const options = parseArgs(argv);
  const srcDir = resolve(options.src);
  const outRoot = resolve(options.out);

  let categories;
  try {
    categories = (await readdir(srcDir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    throw new Error(`Source folder not found: ${srcDir}`);
  }
  if (options.category) {
    if (!categories.includes(options.category)) throw new Error(`Category not found in source: ${options.category}`);
    categories = [options.category];
  }

  const manifests = [];
  for (const category of categories.sort()) {
    const manifest = await optimizeCategory(srcDir, outRoot, category);
    log(`${category}: ${manifest.images.length} image(s)`);
    manifests.push(manifest);
  }
  return manifests;
}

// Executa só quando chamado direto (não ao importar nos testes).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
