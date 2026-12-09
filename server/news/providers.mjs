import { articleDate, fetchText, plainText, rssItems, valueText, webAddress } from './feedParsing.mjs'

const limit = 5
const recentNewsWindow = 7 * 24 * 60 * 60 * 1000
const hostOf = address => address?.hostname.replace(/^www\./, '') ?? ''
const publishers = [
  ['newsis.com', '뉴시스'],
  ['hankyung.com', '한국경제'],
  ['imbc.com', 'MBC'],
  ['mbc.co.kr', 'MBC'],
  ['kbs.co.kr', 'KBS'],
  ['sbs.co.kr', 'SBS'],
  ['jtbc.co.kr', 'JTBC'],
  ['yna.co.kr', '연합뉴스'],
  ['chosun.com', '조선일보'],
  ['joongang.co.kr', '중앙일보'],
  ['donga.com', '동아일보'],
  ['khan.co.kr', '경향신문'],
  ['hani.co.kr', '한겨레'],
  ['mk.co.kr', '매일경제'],
  ['nocutnews.co.kr', '노컷뉴스'],
]

function publisherName(domain, feedName = '') {
  const publisher = publishers.find(([host]) => domain === host || domain.endsWith('.' + host))
  return publisher?.[1] || feedName || domain
}

function provider(id, load) {
  return {
    id,
    async search(query) {
      if (!load) return [{ id, status: 'unconfigured', items: [] }]
      try {
        return [{ id, status: 'ok', items: await load(query) }]
      } catch {
        return [{ id, status: 'failed', items: [] }]
      }
    },
  }
}

export function createNaverProvider({ naverClientId, naverClientSecret, fetchImpl = fetch, now = Date.now } = {}) {
  if (!naverClientId || !naverClientSecret) return provider('naver')
  return provider('naver', async query => {
    const url = new URL('https://naverapihub.apigw.ntruss.com/search/v1/news')
    url.search = new URLSearchParams({ query, display: String(limit), sort: 'date' })
    const payload = JSON.parse(await fetchText(fetchImpl, url.href, {
      redirect: 'error',
      headers: { 'X-NCP-APIGW-API-KEY-ID': naverClientId, 'X-NCP-APIGW-API-KEY': naverClientSecret },
    }))
    if (!Array.isArray(payload.items)) throw new Error('Invalid NAVER response')
    const currentTime = now()
    return payload.items.slice(0, limit).flatMap(entry => {
      const title = plainText(valueText(entry.title))
      const original = webAddress(entry.originallink)
      const address = original ?? webAddress(entry.link)
      const publishedAt = articleDate(entry.pubDate)
      const elapsed = currentTime - Date.parse(publishedAt)
      if (!title || !address || !publishedAt || elapsed < 0 || elapsed > recentNewsWindow) return []
      const domain = hostOf(address)
      return [{ title, source: publisherName(domain), domain, publishedAt, url: address.href }]
    })
  })
}

export function createGoogleProvider({ fetchImpl = fetch } = {}) {
  return provider('google', async query => {
    const url = new URL('https://news.google.com/rss/search')
    url.search = new URLSearchParams({ q: query, hl: 'ko', gl: 'KR', ceid: 'KR:ko' })
    const xml = await fetchText(fetchImpl, url.href)
    return rssItems(xml).flatMap(entry => {
      const address = webAddress(valueText(entry.link))
      const title = valueText(entry.title)
      if (!address || !title) return []
      const sourceName = valueText(entry.source).trim()
      const sourceHost = /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(sourceName) ? hostOf(webAddress('https://' + sourceName)) : ''
      const domain = hostOf(webAddress(entry.source?.['@_url']))
        || sourceHost || hostOf(address)
      const suffix = ' - ' + sourceName
      const displayTitle = sourceName && title.endsWith(suffix) ? title.slice(0, -suffix.length) : title
      return [{
        title: displayTitle,
        source: publisherName(domain, sourceHost ? '' : sourceName),
        domain,
        publishedAt: articleDate(entry.pubDate),
        url: address.href,
      }]
    }).sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')).slice(0, limit)
  })
}

export function createCompositeProvider(children) {
  return {
    id: 'all',
    async search(query) {
      const groups = await Promise.allSettled(children.map(child => Promise.resolve().then(() => child.search(query))))
      return groups.flatMap((result, index) => result.status === 'fulfilled' ? result.value
        : [{ id: children[index].id, status: 'failed', items: [] }])
    },
  }
}
