import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const mime = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
const port = Number(process.argv[2] || 8000);
createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/' || url === '/examples') {
    res.writeHead(302, { Location: '/examples/' });
    return res.end();
  }
  const path = url === '/examples/' ? '/examples/index.html' : url;
  const match = /^\/(?:examples|dist)\/[\w.-]+\.(html|css|js)$/.exec(path);
  if (match && ['GET', 'HEAD'].includes(req.method)) {
    try {
      const file = await readFile(new URL('..' + path, import.meta.url));
      res.writeHead(200, {
        'Content-Type': mime[match[1]] + '; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      return res.end(file);
    } catch {
      // Unknown files use the same response as unsupported paths.
    }
  }
  res.writeHead(404);
  res.end('Not found');
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/examples/`));
