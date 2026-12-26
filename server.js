const http = require('http');
const fs = require('fs');
const path = require('path');

// Só os tipos de arquivo que o site realmente publica.
const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.woff2': 'font/woff2',
    '.ico': 'image/x-icon',
    '.webmanifest': 'application/manifest+json',
    '.xml': 'application/xml',
    '.txt': 'text/plain; charset=utf-8'
};

// Mesma política da meta CSP das páginas (plan.md §9). Sem "upgrade-insecure-requests" nas duas: o WebKit
// a aplica em http://localhost e quebraria os recursos locais; em produção o Pages força HTTPS.
const securityHeaders = {
    'Content-Security-Policy': "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; "
        + "style-src 'self' https://cdn.jsdelivr.net; img-src 'self' data:; font-src 'self'; "
        + "frame-src https://www.youtube-nocookie.com https://www.openstreetmap.org https://open.spotify.com; "
        + "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
};

/** Responde com os cabeçalhos de segurança em todo status (inclusive erros). */
function send(res, status, body, headers = {}) {
    res.writeHead(status, { ...securityHeaders, ...headers });
    res.end(body);
}

/**
 * Converte a URL da requisição em um caminho dentro de root.
 * Devolve null quando o caminho sai de root ("../", inclusive codificado) ou passa por item oculto (.git, .env).
 * Lança URIError quando a URL tem codificação inválida.
 */
function resolvePath(root, requestUrl) {
    const pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
    // Byte nulo faz o fs lançar erro síncrono; tratado como caminho bloqueado.
    if (pathname.includes('\0') || pathname.split(/[\\/]/).some(segment => segment.startsWith('.'))) {
        return null;
    }

    const rootPath = path.resolve(root);
    const target = path.resolve(rootPath, '.' + pathname);
    return target === rootPath || target.startsWith(rootPath + path.sep) ? target : null;
}

/** Entrega a página 404.html (se existir) com status 404; senão, texto simples. */
function sendNotFound(root, res) {
    fs.readFile(path.join(root, '404.html'), (error, content) => {
        if (error) {
            send(res, 404, '404 - File not found', { 'Content-Type': mimeTypes['.txt'] });
        } else {
            send(res, 404, content, { 'Content-Type': mimeTypes['.html'] });
        }
    });
}

/** Trata uma requisição GET/HEAD; qualquer erro síncrono vira 500 em vez de derrubar o processo. */
function handle(root, req, res) {
    let target;
    try {
        target = resolvePath(root, req.url);
    } catch {
        send(res, 400, '400 - Bad request', { 'Content-Type': mimeTypes['.txt'] });
        return;
    }
    // Caminho fora da raiz ou oculto: responde como inexistente, sem revelar se o arquivo existe.
    if (!target) {
        sendNotFound(root, res);
        return;
    }

    fs.stat(target, (statError, stats) => {
        if (!statError && stats.isDirectory()) {
            // Como o GitHub Pages: pasta sem barra final redireciona; com barra, entrega o index.html.
            if (!new URL(req.url, 'http://localhost').pathname.endsWith('/')) {
                const url = new URL(req.url, 'http://localhost');
                send(res, 301, '', { Location: url.pathname + '/' + url.search });
                return;
            }
            target = path.join(target, 'index.html');
        }

        const contentType = mimeTypes[path.extname(target).toLowerCase()] || 'application/octet-stream';
        fs.readFile(target, (error, content) => {
            if (!error) {
                // Sem CORS: o site só é lido pela própria origem.
                send(res, 200, content, { 'Content-Type': contentType });
            } else if (error.code === 'ENOENT' || error.code === 'EISDIR') {
                sendNotFound(root, res);
            } else {
                send(res, 500, '500 - Internal server error', { 'Content-Type': mimeTypes['.txt'] });
            }
        });
    });
}

/** Cria o servidor de desenvolvimento que entrega os arquivos estáticos da pasta root. */
function createServer(root) {
    return http.createServer((req, res) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            send(res, 405, '405 - Method not allowed', { Allow: 'GET, HEAD', 'Content-Type': mimeTypes['.txt'] });
            return;
        }
        try {
            handle(root, req, res);
        } catch {
            send(res, 500, '500 - Internal server error', { 'Content-Type': mimeTypes['.txt'] });
        }
    });
}

module.exports = { createServer, mimeTypes, securityHeaders };

// Só escuta a porta quando executado direto (npm start); nos testes o servidor é criado sob demanda.
if (require.main === module) {
    const PORT = Number(process.env.PORT) || 8000;
    // Servidor de desenvolvimento: só na máquina local, nunca exposto à rede.
    createServer(__dirname).listen(PORT, '127.0.0.1', () => {
        console.log(`Server running at http://localhost:${PORT}`);
    });
}
