// Petit serveur local : sert le terminal web et execute les operations reelles (ops.py).
const http = require('http'), fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const IMG = path.join(__dirname, '..', '..', '..', 'rapport', 'shots-cropped');
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(fs.readFileSync(path.join(__dirname, 'terminal.html'))); }
  if (u.pathname === '/img') { const f = path.join(IMG, path.basename(u.searchParams.get('f'))); res.setHeader('Content-Type', 'image/png'); return res.end(fs.readFileSync(f)); }
  if (u.pathname === '/run') {
    const args = JSON.parse(u.searchParams.get('a'));
    execFile('python', ['-X', 'utf8', path.join(__dirname, 'ops.py'), ...args], { env: { ...process.env, BOT_SERVICE_KEY: 'demo-service-key-local', PYTHONIOENCODING: 'utf-8' }, timeout: 300000, maxBuffer: 1 << 22 },
      (err, out, errOut) => { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end((out || '') + (err ? '\n[erreur] ' + (errOut || err.message).split('\n').slice(-3).join('\n') : '')); });
    return;
  }
  res.statusCode = 404; res.end();
}).listen(8099, () => console.log('terminal de demo sur http://localhost:8099'));
