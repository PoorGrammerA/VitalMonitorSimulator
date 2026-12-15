import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 5173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// Pre-cache built dist/ files + gzipped buffers in memory for instant zero-stall serving
const fileCache = new Map();
function loadDistFiles(dir, basePrefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    const urlPath = `${basePrefix}/${entry.name}`;
    if (entry.isDirectory()) {
      loadDistFiles(fullPath, urlPath);
    } else {
      const raw = fs.readFileSync(fullPath);
      const gz = zlib.gzipSync(raw, { level: 6 });
      const ext = path.extname(entry.name).toLowerCase();
      fileCache.set(urlPath, {
        raw,
        gz,
        contentType: MIME[ext] || 'application/octet-stream',
        immutable: urlPath.startsWith('/assets/'),
      });
    }
  }
}

loadDistFiles(DIST_DIR);

function handleRequest(req, res) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  const pathname = decodeURIComponent(urlObj.pathname);
  const key = pathname === '/' ? '/index.html' : pathname;
  const asset = fileCache.get(key) || fileCache.get('/index.html');

  const acceptEnc = String(req.headers['accept-encoding'] || '');
  const useGzip = acceptEnc.includes('gzip');
  const body = useGzip ? asset.gz : asset.raw;

  const headers = {
    'Content-Type': asset.contentType,
    'Content-Length': String(body.length),
    'Cache-Control': asset.immutable
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  };
  if (useGzip) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
  }

  console.log(
    `[${new Date().toISOString()}] ${req.socket.remoteAddress} ${req.method} ${pathname} -> 200 (${body.length}B${useGzip ? ' gzip' : ''})`
  );
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
  } else {
    res.end(body);
  }
}

// Listen on BOTH IPv4 (0.0.0.0) and IPv6 (::1) so localhost resolves cleanly on Windows
const ipv4Server = http.createServer(handleRequest);
ipv4Server.keepAliveTimeout = 65000;
ipv4Server.listen(PORT, '0.0.0.0', () => {
  console.log(`VitalStage static server listening on http://0.0.0.0:${PORT} (IPv4)`);
});

const ipv6Server = http.createServer(handleRequest);
ipv6Server.keepAliveTimeout = 65000;
ipv6Server.on('error', (err) => {
  console.warn(`IPv6 ::1 listener skipped: ${err.message}`);
});
ipv6Server.listen({ port: PORT, host: '::1', ipv6Only: true }, () => {
  console.log(`VitalStage static server listening on http://[::1]:${PORT} (IPv6)`);
});
