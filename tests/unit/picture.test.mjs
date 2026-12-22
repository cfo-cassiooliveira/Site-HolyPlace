import { describe, expect, it } from 'vitest';
import { applyPictures, buildPicture } from '../../scripts/picture.mjs';

const image = {
  category: 'hero',
  slug: 'hero-009',
  formats: ['avif', 'webp', 'jpg'],
  variants: [{ width: 1080, height: 720 }, { width: 480, height: 320 }, { width: 1920, height: 1280 }],
};

describe('buildPicture', () => {
  it('builds AVIF, WebP and JPG sources with ascending widths and a relative base', () => {
    const html = buildPicture(image, { base: '../', sizes: '50vw', alt: 'Jovens "cantando"' });
    expect(html).toContain('<source type="image/avif" srcset="../images/photos/hero/hero-009-480.avif 480w, ../images/photos/hero/hero-009-1080.avif 1080w');
    expect(html.indexOf('image/avif')).toBeLessThan(html.indexOf('image/webp'));
    expect(html).toContain('sizes="50vw"');
    expect(html).toContain('alt="Jovens &quot;cantando&quot;"');
    expect(html).toContain('src="../images/photos/hero/hero-009-1080.jpg"');
    expect(html).toContain('width="1080" height="720"');
  });

  it('marks photos as provisional with the quiet seal and lazy-loads by default', () => {
    const html = buildPicture(image);
    expect(html).toContain('class="pending-quiet"');
    expect(html).toContain('data-pending="PC-24"');
    expect(html).toContain('loading="lazy" decoding="async"');
    expect(html).not.toContain('fetchpriority');
  });

  it('uses fetchpriority high without lazy for the LCP image and accepts class and pending', () => {
    const html = buildPicture(image, { priority: 'high', class: 'kenburns', pending: 'PC-12' });
    expect(html).toContain('fetchpriority="high"');
    expect(html).not.toContain('loading="lazy"');
    expect(html).toContain('class="pending-quiet kenburns"');
    expect(html).toContain('data-pending="PC-12"');
  });

  it('falls back to the largest variant when none reaches 1080 px and skips absent formats', () => {
    const html = buildPicture({ ...image, formats: ['jpg'], variants: [{ width: 480, height: 725 }] });
    expect(html).toContain('src="images/photos/hero/hero-009-480.jpg"');
    expect(html).not.toContain('<source');
  });
});

describe('applyPictures', () => {
  const manifest = { images: [image] };
  const page = '<div><!-- picture:hero/hero-009 sizes="100vw" alt="x" priority="high" -->\nold\n<!-- /picture --></div>';

  it('rewrites the marker contents from the manifest and is idempotent', () => {
    const once = applyPictures(page, { base: '', readManifest: () => manifest });
    expect(once).toContain('<picture>');
    expect(once).toContain('<!-- picture:hero/hero-009 sizes="100vw" alt="x" priority="high" -->');
    expect(applyPictures(once, { base: '', readManifest: () => manifest })).toBe(once);
  });

  it('keeps the existing contents when the photos folder is absent on this machine', () => {
    expect(applyPictures(page, { base: '', readManifest: () => null })).toBe(page);
  });

  it('fails clearly for an unknown slug', () => {
    expect(() => applyPictures(page.replace('hero-009', 'hero-999'), { base: '', readManifest: () => manifest })).toThrow(/hero-999/);
  });
});
