const fs = require('fs');
const http = require('http');
const path = require('path');

const BASE_PATH = '/musclog-app';
const BUILD_HEADER = 'x-musclog-web-build';

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
};

const isFile = (candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile();

function resolveDistFile(distPath, pathname) {
  let relativePath = pathname.startsWith(BASE_PATH) ? pathname.slice(BASE_PATH.length) : pathname;
  if (relativePath === '/' || relativePath === '') {
    relativePath = '/index.html';
  }

  const fullPath = path.join(distPath, relativePath);
  if (!fullPath.startsWith(distPath)) {
    return null;
  }

  const exportedHtml = [`${fullPath}.html`, path.join(fullPath, 'index.html')].find(isFile);
  if (exportedHtml) {
    return exportedHtml;
  }

  if (isFile(fullPath)) {
    return fullPath;
  }

  const indexPath = path.join(distPath, 'index.html');
  return isFile(indexPath) ? indexPath : null;
}

function createDistServer(distPath, { buildId = 'unstamped' } = {}) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const file = resolveDistFile(distPath, decodeURIComponent(url.pathname));
    if (!file) {
      res.writeHead(404, { [BUILD_HEADER]: buildId });
      res.end('Not Found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      [BUILD_HEADER]: buildId,
    });
    fs.createReadStream(file).pipe(res);
  });
}

module.exports = { BASE_PATH, BUILD_HEADER, createDistServer, resolveDistFile };
