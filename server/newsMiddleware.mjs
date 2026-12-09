import { createTrendsService } from './news/trends.mjs'
import { createCompositeProvider, createGoogleProvider, createNaverProvider } from './news/providers.mjs'

function respond(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}

export function createNewsMiddleware(options = {}) {
  const trends = createTrendsService(options)
  const naver = createNaverProvider(options)
  const google = createGoogleProvider(options)
  const providers = new Map([naver, google, createCompositeProvider([naver, google])].map(provider => [provider.id, provider]))
  return async (req, res, next) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')
    if (pathname !== '/api/trends' && pathname !== '/api/news') return next()
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return respond(res, 405, { error: 'method_not_allowed' })
    }
    if (pathname === '/api/trends') return respond(res, 200, await trends())
    const queries = searchParams.getAll('q')
    const sources = searchParams.getAll('source')
    const query = queries[0]?.trim()
    const source = sources[0] ?? 'all'
    const provider = providers.get(source)
    if (queries.length !== 1 || !query || query.length > 120 || sources.length > 1 || !provider) {
      return respond(res, 400, { error: 'invalid_news_query' })
    }
    return respond(res, 200, { query, source, groups: await provider.search(query) })
  }
}
