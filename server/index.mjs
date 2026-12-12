import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { createWeatherMiddleware } from './weatherProxy.mjs'
import { createNewsMiddleware } from './newsMiddleware.mjs'

const newsMiddleware = createNewsMiddleware({
  naverClientId: process.env.NAVER_CLIENT_ID,
  naverClientSecret: process.env.NAVER_CLIENT_SECRET,
  snapshotFile: process.env.NEWS_TRENDS_SNAPSHOT,
})
const dist = new URL('../dist/', import.meta.url)
const weatherMiddleware = createWeatherMiddleware({ serviceKey: process.env.KMA_SERVICE_KEY })
const contentTypes = {
  '.bin': 'application/octet-stream',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

async function serveApp(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  const { pathname } = new URL(req.url, 'http://localhost')
  const file = pathname === '/' ? 'index.html' : pathname.slice(1)
  const contentType = contentTypes[extname(file)]
  if (!contentType || (file !== 'index.html' && !/^(?:assets|fonts)\/[\w.-]+$/.test(file))) {
    res.writeHead(404).end()
    return
  }

  try {
    const data = await readFile(new URL(file, dist))
    res.writeHead(200, { 'Content-Type': contentType, 'Content-Length': data.length })
    res.end(req.method === 'HEAD' ? undefined : data)
  } catch (error) {
    res.writeHead(error.code === 'ENOENT' ? 404 : 500).end()
  }
}

const port = Number(process.env.PORT ?? 3000)
createServer((req, res) => {
  void weatherMiddleware(req, res, () => newsMiddleware(req, res, () => serveApp(req, res))).catch(() => {
    // 응답을 이미 보내기 시작했다면 상태 코드를 바꿀 수 없으니 연결만 닫는다.
    if (res.headersSent) res.destroy()
    else res.writeHead(500).end()
  })
}).listen(port, '0.0.0.0', () => console.log(`WOW http://localhost:${port}`))
