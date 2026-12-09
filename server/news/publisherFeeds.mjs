import { createRequestCache } from '../requestCache.mjs'
import { articleDate, asList, attr, elements, fetchText, html, parseFeed, plainText, rssItems, textOf, valueText, webAddress } from './feedParsing.mjs'
import { CATEGORY_NAMES, SOURCES, SECTION_FEEDS, SECTION_NAMES, EXCLUDED_SECTIONS, HEADLINE_CUES } from './publisherSettings.mjs'

const CACHE_MS = 600_000
const ARTICLE_LIMIT = 10
const RECENT_LIMIT = 48
const korea = /[가-힣]/
const cuePatterns = Object.entries(HEADLINE_CUES).map(([category, pattern]) => [category, new RegExp(pattern)])
const sections = new Map(Object.entries(SECTION_NAMES).flatMap(([category, names]) => names.map(name => [name, category])))
const timeOrder = (a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')
const hasClass = (el, name) => attr(el, 'class').split(/\s+/).includes(name)

function classify(publisher, title, address, tags) {
  const labels = tags.map(tag => valueText(tag).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))
  if (labels.some(label => EXCLUDED_SECTIONS.includes(label))) return null
  const official = new Set(labels.flatMap(label => sections.has(label) ? [sections.get(label)] : []))
  if (official.size) return official.size === 1 ? [...official][0] : null
  const [, head, tail] = address.pathname.split('/')
  const slug = publisher === 'chosun' ? head : publisher === 'hani' && head === 'arti' ? tail : ''
  if (EXCLUDED_SECTIONS.includes(slug)) return null
  if (sections.has(slug)) return sections.get(slug)
  const candidates = cuePatterns.filter(([, pattern]) => pattern.test(title))
  return candidates.length === 1 ? candidates[0][0] : null
}

function articleRows(raw, format, sourceUrl) {
  if (format === 'ranking') {
    const list = elements(html(raw), el => el.tagName === 'ul' && hasClass(el, 'story_rank'))[0]
    if (!list) return []
    return elements(list, el => el.tagName === 'li' && hasClass(el, 'card')).map(card => {
      const headline = elements(card, el => el.tagName === 'h2' && hasClass(el, 'headline'))[0]
      const link = headline && elements(headline, el => el.tagName === 'a')[0]
      return [textOf(headline), webAddress(attr(link, 'href'), sourceUrl)?.href,
        textOf(elements(card, el => el.tagName === 'p' && hasClass(el, 'date'))[0]), []]
    })
  }
  if (format === 'sitemap') {
    return asList(parseFeed(raw).urlset?.url).map(entry => {
      const news = asList(entry.news)[0]
      return [valueText(news?.title), valueText(entry.loc), news?.publication_date, asList(news?.category)]
    })
  }
  return rssItems(raw).map(entry =>
    [valueText(entry.title), valueText(entry.link), entry.pubDate ?? entry.date, asList(entry.category)])
}

export function parsePublisherArticles(raw, [label, format, sourceUrl], publisher) {
  const articles = new Map()
  for (const [rawTitle, url, date, tags] of articleRows(raw, format, sourceUrl)) {
    const titleMarkup = rawTitle.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
      .replace(/&amp;(?=#(?:\d+|x[\da-f]+);)/gi, '&')
    const title = plainText(titleMarkup).replace(/\s+/g, ' ')
    const address = webAddress(url)
    if (!title || !address || articles.has(address.href) || (publisher === 'kbs' && !korea.test(title))) continue
    articles.set(address.href, { title, url: address.href, publishedAt: articleDate(date),
      category: classify(publisher, title, address, tags) })
  }
  const result = [...articles.values()]
  if (label.startsWith('최신')) result.sort(timeOrder)
  return result.slice(0, RECENT_LIMIT)
}

export function createPublisherFeeds({ fetchImpl = fetch, now = Date.now } = {}) {
  const feedCache = createRequestCache(now, CACHE_MS, 160)
  const listCache = createRequestCache(now, CACHE_MS, 160)
  const lastList = new Map()
  const publisherIds = Object.keys(SOURCES)
  const read = (publisher, candidate) => feedCache(candidate[2], async () => {
    const xml = await fetchText(fetchImpl, candidate[2])
    return parsePublisherArticles(xml, candidate, publisher)
  }).promise.catch(() => [])

  async function recent(publisher) {
    const candidates = [...SOURCES[publisher]].sort((a,b) =>
      Number(!a[0].startsWith('최신')) - Number(!b[0].startsWith('최신')))
    for (const candidate of candidates) {
      const articles = await read(publisher, candidate)
      if (articles.length) return articles
    }
    return []
  }

  function get(publisher, category) {
    const key = publisher + ':' + category
    return listCache(key, async () => {
      if (category === 'all') {
        for (const candidate of SOURCES[publisher]) {
          const articles = await read(publisher, candidate)
          if (!articles.length) continue
          const result = { state:'ok', label:candidate[0], articles:articles.slice(0, ARTICLE_LIMIT) }
          lastList.set(key,result)
          return result
        }
      } else {
        const label = CATEGORY_NAMES[category] + ' 최신 기사'
        const feed = SECTION_FEEDS[publisher]?.[category]
        const section = feed ? await read(publisher, ['최신 기사','rss',feed]) : []
        const latest = section.length ? [] : await recent(publisher)
        if (section.length || latest.length) {
          const articles = section.length ? section.map(article => ({...article,category}))
            : latest.filter(article => article.category === category).sort(timeOrder)
          const result = { state:'ok', label, articles:articles.slice(0, ARTICLE_LIMIT) }
          lastList.set(key,result)
          return result
        }
      }
      return lastList.has(key) ? { ...lastList.get(key), state:'stale' }
        : { state:'unavailable', label:null, articles:[] }
    }).promise
  }

  function categoryNews(category) {
    return listCache('category:' + category, async () => {
      const groups = await Promise.all(publisherIds.map(async publisher => {
        const result = category === 'all' ? await recent(publisher).then(articles =>
          articles.length ? { state:'ok', articles } : get(publisher, 'all')) : await get(publisher,category)
        return { ...result, articles:result.articles.map(article => ({ ...article,publisher })) }
      }))
      const available = groups.filter(group => group.state !== 'unavailable')
      const articles = available.flatMap(group => group.articles).sort(timeOrder)
      const seen = new Set()
      const unique = articles.filter(article => {
        const url = article.url.split('#',1)[0]
        if (seen.has(url)) return false
        seen.add(url)
        return true
      })
      return { state:!available.length ? 'unavailable' : available.some(group => group.state === 'stale') ? 'stale' : 'ok',
        articles:unique.slice(0,ARTICLE_LIMIT), availablePublishers:available.length,totalPublishers:publisherIds.length }
    }).promise
  }

  return { get, recent, categoryNews }
}
