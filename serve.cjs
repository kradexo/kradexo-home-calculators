// Local preview that serves URLs the way Cloudflare Pages does. Run: node serve.cjs [port]
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, 'public')
const port = Number(process.argv[2] || 8790)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain' }
const isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile()

http
  .createServer((req, res) => {
    let url
    try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { url = '/404' }
    const redirect = (to) => res.writeHead(308, { Location: to }).end()
    if (url.endsWith('/index.html')) return redirect(url.slice(0, -10))
    if (url.endsWith('.html')) return redirect(url.slice(0, -5))
    const full = path.join(root, url)
    if (full !== root && !full.startsWith(root + path.sep)) return res.writeHead(403).end()
    let file = url.endsWith('/') ? path.join(full, 'index.html') : isFile(full) ? full : full + '.html'
    if (!url.endsWith('/') && !isFile(file) && isFile(path.join(full, 'index.html'))) return redirect(url + '/')
    let status = 200
    if (!isFile(file) || path.basename(file) === '_headers') {
      status = 404
      return res.writeHead(404).end('Not found')
    }
    res.writeHead(status, { 'Content-Type': (types[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' })
    fs.createReadStream(file).pipe(res)
  })
  .listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
