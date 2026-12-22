// @vitest-environment node
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const { createServer, securityHeaders } = createRequire(import.meta.url)('../../server.js');
const SERVER_FILE = join(import.meta.dirname, '..', '..', 'server.js');

let sandbox;
let server;
let port;

function send(rawPath, method = 'GET', targetPort = port) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: targetPort, path: rawPath, method }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body, headers: res.headers }));
    });
    req.on('error', reject);
    req.end();
  });
}

beforeAll(async () => {
  sandbox = mkdtempSync(join(tmpdir(), 'holyplace-hardening-'));
  const root = join(sandbox, 'site');
  mkdirSync(join(root, 'about'), { recursive: true });
  mkdirSync(join(root, '.hidden'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<h1>home</h1>');
  writeFileSync(join(root, '404.html'), '<h1>nothing here</h1>');
  writeFileSync(join(root, 'about', 'index.html'), '<h1>about</h1>');
  writeFileSync(join(root, '.env'), 'SECRET');
  writeFileSync(join(root, '.hidden', 'a.txt'), 'SECRET');
  writeFileSync(join(sandbox, 'secret.txt'), 'SECRET');
  server = createServer(root);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  rmSync(sandbox, { recursive: true, force: true });
});

describe('security headers on every response', () => {
  it.each([
    ['301 redirect', '/about', 301],
    ['404 for a missing file', '/nope.html', 404],
    ['404 for a blocked path', '/../secret.txt', 404],
    ['400 for invalid encoding', '/%E0%A4%A', 400],
  ])('%s carries CSP, nosniff and Referrer-Policy', async (_name, path, status) => {
    const res = await send(path);
    expect(res.status).toBe(status);
    expect(res.headers['content-security-policy']).toBe(securityHeaders['Content-Security-Policy']);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });
});

describe('blocked paths', () => {
  it.each([
    '/%2e%2e/secret.txt',
    '/..%5csecret.txt',
    '/about/..%5c..%5csecret.txt',
    '/%252e%252e/secret.txt',
    '/.env',
    '/.hidden/a.txt',
    '/about/.%2e/.env',
  ])('%s answers 404 without leaking content', async (path) => {
    const res = await send(path);
    expect(res.status).toBe(404);
    expect(res.body).not.toContain('SECRET');
  });

  it('a missing folder with a trailing slash uses the 404.html page', async () => {
    const res = await send('/inexistente/');
    expect(res.status).toBe(404);
    expect(res.body).toContain('nothing here');
  });
});

describe('methods', () => {
  it.each(['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'])('%s answers 405 with Allow and the security headers', async (method) => {
    const res = await send('/', method);
    expect(res.status).toBe(405);
    expect(res.headers.allow).toBe('GET, HEAD');
    expect(res.headers['content-security-policy']).toBe(securityHeaders['Content-Security-Policy']);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });


  it('HEAD returns the headers without a body', async () => {
    const res = await send('/', 'HEAD');
    expect(res.status).toBe(200);
    expect(res.body).toBe('');
    expect(res.headers['content-security-policy']).toBeDefined();
  });
});

describe('null byte in the URL (regression)', () => {
  // Roda em processo separado: se o servidor quebrar, só o filho cai e o teste falha com clareza.
  it('does not crash the server and answers 404', async () => {
    const child = spawn(process.execPath, [SERVER_FILE], { env: { ...process.env, PORT: String(20000 + Math.floor(Math.random() * 20000)) }, stdio: ['ignore', 'pipe', 'pipe'] });
    let exited = false;
    child.on('exit', () => { exited = true; });
    try {
      const childPort = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('server did not start')), 5000);
        child.stdout.on('data', (chunk) => {
          const match = /:(\d+)/.exec(String(chunk));
          if (match) { clearTimeout(timer); resolve(Number(match[1])); }
        });
      }).catch(() => null);
      // Porta aleatória para não colidir com um npm start em execução.
      expect(childPort).not.toBeNull();
      const res = await send('/index.html%00.png', 'GET', childPort).catch((error) => ({ status: 0, error }));
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(exited).toBe(false);
      expect(res.status).toBe(404);
    } finally {
      child.kill();
    }
  });
});
