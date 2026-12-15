import { createTrendsService } from './news/trends.mjs'
import { createPublisherFeeds } from './news/publisherFeeds.mjs'
import { createHotIssues } from './news/hotIssues.mjs'
import { CATEGORY_NAMES, SOURCES } from './news/publisherSettings.mjs'
import { createCompositeProvider, createGoogleProvider, createNaverProvider } from './news/providers.mjs'
import { createSearchInterest } from './news/searchInterest.mjs'
import { protectLookup } from './news/lookupProtection.mjs'

function respond(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}

function protectedProvider(provider, now) {
  const search = protectLookup(async query => (await provider.search(query))[0], {
    ttl: 60_000,
    now,
    isFailure: group => group.status === 'failed',
    onLimited: () => ({ id: provider.id, status: 'failed', items: [] }),
  })
  return {
    id: provider.id,
    async search(query) {
      const { value, retryAfter } = await search(query)
      return [retryAfter ? { ...value, retryAfter } : value]
    },
  }
}

export function createNewsMiddleware(options = {}) {
  const trends = createTrendsService(options)
  const publishers = createPublisherFeeds(options)
  const hotIssues = createHotIssues(publishers, options.now)
  const now = options.now ?? Date.now
  const naverConfigured = Boolean(options.naverClientId && options.naverClientSecret)
  const naverProvider = createNaverProvider(options)
  const naver = naverConfigured ? protectedProvider(naverProvider, now) : naverProvider
  const google = protectedProvider(createGoogleProvider(options), now)
  const fetchInterest = createSearchInterest(options)
  const searchInterest = naverConfigured ? protectLookup(fetchInterest, {
    ttl: 120_000,
    now,
    isFailure: result => result.state === 'unavailable',
    onLimited: () => ({ state: 'unavailable', points: [] }),
    cacheKey: (query, time) => Math.floor((time + 9 * 60 * 60 * 1_000) / 86_400_000) + ':' + query,
  }) : async query => ({ value: await fetchInterest(query) })
  const providers = new Map([naver, google, createCompositeProvider([naver, google])].map(provider => [provider.id, provider]))
  return async (req, res, next) => {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost')
    const publisher = pathname.startsWith('/api/press/') ? pathname.slice('/api/press/'.length) : null
    const categoryRoute = pathname === '/api/category-news'
    if (!['/api/trends','/api/news','/api/hot-issues','/api/search-interest'].includes(pathname)
      && !categoryRoute && publisher === null) return next()
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      return respond(res, 405, { error: 'method_not_allowed' })
    }
    if (pathname === '/api/trends') return respond(res, 200, await trends(searchParams.get('retry') === '1'))
    if (pathname === '/api/hot-issues') {
      const value = await hotIssues()
      return respond(res, value.state === 'unavailable' ? 503 : 200, value)
    }
    if (categoryRoute || publisher !== null) {
      if (publisher !== null && !Object.hasOwn(SOURCES, publisher)) return respond(res, 404, { error:'unknown_publisher' })
      const categories = searchParams.getAll('category')
      const category = categories[0] ?? 'all'
      if (categories.length > 1 || (category !== 'all' && !Object.hasOwn(CATEGORY_NAMES, category))) {
        return respond(res, 400, { error:'unknown_category' })
      }
      const value = categoryRoute ? await publishers.categoryNews(category) : await publishers.get(publisher, category)
      return respond(res, value.state === 'unavailable' ? 503 : 200, value)
    }
    const queries = searchParams.getAll('q')
    const query = queries[0]?.trim()
    const validQuery = queries.length === 1 && query && query.length <= 120
    if (pathname === '/api/search-interest') {
      if (!validQuery) return respond(res, 400, { error: 'invalid_interest_query' })
      const { value, retryAfter, limited } = await searchInterest(query)
      if (retryAfter) res.setHeader('Retry-After', String(retryAfter))
      return respond(res, limited ? 429 : value.state === 'unavailable' ? 502 : 200, value)
    }
    const sources = searchParams.getAll('source')
    const source = sources[0] ?? 'all'
    const provider = providers.get(source)
    if (!validQuery || sources.length > 1 || !provider) {
      return respond(res, 400, { error: 'invalid_news_query' })
    }
    return respond(res, 200, { query, source, groups: await provider.search(query) })
  }
}
