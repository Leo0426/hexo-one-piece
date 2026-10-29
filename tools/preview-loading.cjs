// PROTOTYPE ONLY: inject three loading variants into the existing homepage.
// This loopback server is the development gate; no preview assets enter public/.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const publicRoot = path.join(root, 'public');
const prototypeRoot = path.join(root, 'themes/onePiece/prototypes/loading');
const port = Number(process.env.LOADING_PREVIEW_PORT || 4175);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.ico': 'image/x-icon' };

http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);
    const previewAsset = pathname.startsWith('/__loading-prototype__/');
    const base = previewAsset ? prototypeRoot : publicRoot;
    let relative = previewAsset ? pathname.slice('/__loading-prototype__/'.length) : pathname.slice(1);
    if (!relative || relative.endsWith('/')) relative += 'index.html';
    const file = path.resolve(base, relative);
    if (!file.startsWith(base + path.sep)) {
      response.writeHead(403).end();
      return;
    }
    let content = await fs.readFile(file);
    if (pathname === '/' && ['A', 'B', 'C'].includes(url.searchParams.get('variant'))) {
      content = content.toString()
        .replace('<html ', '<html data-loading-prototype="true" ')
        .replace('</head>', '<link rel="stylesheet" href="/__loading-prototype__/preview.css"></head>')
        .replace('</body>', '<script src="/__loading-prototype__/preview.js"></script></body>');
    }
    response.writeHead(200, { 'Content-Type': (types[path.extname(file)] || 'application/octet-stream'), 'Cache-Control': 'no-store' });
    response.end(content);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Loading prototypes: http://127.0.0.1:${port}/?variant=A`);
  console.log('A / B / C · arrows to compare · preview only, no production changes');
});
