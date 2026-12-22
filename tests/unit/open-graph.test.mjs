// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listIndexablePages, validatePreview } from '../../scripts/og-meta.mjs';

const ROOT = join(import.meta.dirname, '..', '..');
const pages = await listIndexablePages(ROOT);
const pageHtml = new Map(await Promise.all(pages.map(async (rel) => [rel, await readFile(join(ROOT, rel), 'utf8')])));

// Enquanto nenhuma página declarar og:image (shell do T12 ainda não aplicado), o teste fica pulado;
// a partir do primeiro og:image, TODAS as páginas indexáveis passam a ser exigidas.
const integrated = [...pageHtml.values()].some((html) => html.includes('og:image'));

describe.skipIf(!integrated)('prévia de compartilhamento de todas as páginas', () => {
  it.each(pages)('%s tem metas e imagem válidas', async (rel) => {
    expect(await validatePreview(pageHtml.get(rel), { root: ROOT })).toEqual([]);
  });
});

describe('artes versionadas', () => {
  it('existem as artes padrão e do evento sem foto', async () => {
    for (const name of ['og-default-v1.jpg', 'og-event-soon-v1.jpg']) {
      const html = `<meta property="og:image" content="https://exemplo.invalid/images/og/${name}">`;
      const problems = await validatePreview(html, { root: ROOT });
      expect(problems.filter((p) => p.startsWith('og:image'))).toEqual([]);
    }
  });
});
