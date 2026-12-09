import { createTrendsService } from './news/trends.mjs'

function respond(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}

export function createNewsMiddleware(options = {}) {
  const trends = createTrendsService(options)
  return async (req, res, next) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    if (pathname !== '/api/trends') return next()
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return respond(res, 405, { error: 'method_not_allowed' })
    }
    return respond(res, 200, await trends())
  }
}
