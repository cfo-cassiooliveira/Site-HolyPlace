// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const { createServer, securityHeaders } = createRequire(import.meta.url)('../../server.js');

const SECRET = 'secret-outside-site-root';

let sandbox;
let server;
let port;

// Envia o caminho exatamente como recebido (sem normalizar "../"), como um atacante faria.
function get(rawPath) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: rawPath, method: 'GET' }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.on('error', reject);
    req.end();
  });
}

beforeAll(async () => {
  // Pasta temporária: site/ é a raiz servida; o segredo fica fora dela.
  sandbox = mkdtempSync(join(tmpdir(), 'holyplace-server-'));
  const root = join(sandbox, 'site');
  for (const dir of ['css', 'js', 'about', 'images', 'fonts', 'data', '.git']) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  writeFileSync(join(root, 'index.html'), '<h1>home</h1>');
  writeFileSync(join(root, '404.html'), '<h1>pagina nao encontrada</h1>');
  writeFileSync(join(root, 'about', 'index.html'), '<h1>about</h1>');
  writeFileSync(join(root, 'css', 'base.css'), 'body {}');
  writeFileSync(join(root, 'js', 'main.js'), 'export {};');
  writeFileSync(join(root, 'data', 'site.json'), '{}');
  writeFileSync(join(root, 'favicon.svg'), '<svg/>');
  writeFileSync(join(root, 'favicon.ico'), 'ico');
  writeFileSync(join(root, 'site.webmanifest'), '{}');
  writeFileSync(join(root, 'sitemap.xml'), '<urlset/>');
  writeFileSync(join(root, 'robots.txt'), 'User-agent: *');
  writeFileSync(join(root, 'images', 'a.png'), 'png');
  writeFileSync(join(root, 'images', 'a.jpg'), 'jpg');
  writeFileSync(join(root, 'images', 'a.webp'), 'webp');
  writeFileSync(join(root, 'images', 'a.avif'), 'avif');
  writeFileSync(join(root, 'fonts', 'a.woff2'), 'woff2');
  writeFileSync(join(root, 'data.bin'), 'bin');
  writeFileSync(join(root, '.git', 'config'), SECRET);
  writeFileSync(join(sandbox, 'secret.txt'), SECRET);

  server = createServer(root);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(sandbox, { recursive: true, force: true });
});

describe('MIME types', () => {
  it.each([
    ['/', 'text/html; charset=utf-8'],
    ['/css/base.css', 'text/css; charset=utf-8'],
    ['/js/main.js', 'text/javascript; charset=utf-8'],
    ['/data/site.json', 'application/json; charset=utf-8'],
    ['/favicon.svg', 'image/svg+xml'],
    ['/images/a.png', 'image/png'],
    ['/images/a.jpg', 'image/jpeg'],
    ['/images/a.webp', 'image/webp'],
    ['/images/a.avif', 'image/avif'],
    ['/fonts/a.woff2', 'font/woff2'],
    ['/favicon.ico', 'image/x-icon'],
    ['/site.webmanifest', 'application/manifest+json'],
    ['/sitemap.xml', 'application/xml'],
    ['/robots.txt', 'text/plain; charset=utf-8'],
    ['/data.bin', 'application/octet-stream'],
  ])('%s is served as %s', async (path, contentType) => {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe(contentType);
  });
});

describe('folders', () => {
  it('serves the folder index.html when the URL ends with a slash', async () => {
    const res = await get('/about/');
    expect(res.status).toBe(200);
    expect(res.body).toBe('<h1>about</h1>');
  });

  it('redirects a folder without a trailing slash, keeping the query', async () => {
    const res = await get('/about?x=1');
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/about/?x=1');
  });
});

describe('404 real', () => {
  it('answers 404 with the 404.html content for a missing file', async () => {
    const res = await get('/nao-existe.html');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(res.body).toContain('pagina nao encontrada');
  });
});

describe('security headers', () => {
  it('sends CSP, nosniff and Referrer-Policy on success and on error', async () => {
    for (const path of ['/', '/nao-existe.html']) {
      const res = await get(path);
      expect(res.headers['content-security-policy']).toBe(securityHeaders['Content-Security-Policy']);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    }
  });

  it('the CSP follows the plan: own and jsDelivr scripts, facade-only embeds, no forms', async () => {
    const csp = (await get('/')).headers['content-security-policy'];
    expect(csp).toContain("script-src 'self' https://cdn.jsdelivr.net");
    expect(csp).toContain('frame-src https://www.youtube-nocookie.com https://www.openstreetmap.org https://open.spotify.com');
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).not.toContain('unsafe-inline');
  });

  it('does not send CORS headers', async () => {
    const res = await get('/');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('path protection', () => {
  it.each([
    '/../secret.txt',
    '/%2e%2e/secret.txt',
    '/..%2fsecret.txt',
    '/css/..%2f..%2fsecret.txt',
    '/%2e%2e%5csecret.txt',
  ])('does not serve files outside the root (%s)', async (path) => {
    const res = await get(path);
    expect(res.status).toBe(404);
    expect(res.body).not.toContain(SECRET);
  });

  it('does not serve hidden items', async () => {
    const res = await get('/.git/config');
    expect(res.status).toBe(404);
    expect(res.body).not.toContain(SECRET);
  });

  it('answers 400 for invalid encoding', async () => {
    expect((await get('/%E0%A4%A')).status).toBe(400);
  });
});
