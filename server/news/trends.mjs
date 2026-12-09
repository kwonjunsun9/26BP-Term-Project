import { readFile, rename, writeFile } from 'node:fs/promises'
import { createRequestCache } from '../requestCache.mjs'
import { elements, fetchText, html, rssItems, textOf, valueText } from './feedParsing.mjs'

export const TREND_WEB = 'https://trends.google.com/trending?geo=KR&hours=24&hl=en-US'
export const TREND_RSS = 'https://trends.google.com/trending/rss?geo=KR'
const ttl = 600_000
const defaults = ['오늘 날씨', '미세먼지', '코스피', '환율']

export function webTrends(markup) {
  const rows = elements(html(markup), el => el.tagName === 'tr')
  const seen = new Set()
  const items = []
  for (const row of rows) {
    const cells = row.childNodes.filter(node => node.tagName === 'td')
    const keyword = cells[1]?.childNodes
      .map(node => textOf(node).trim()).find(Boolean)
    if (cells.length < 4 || !keyword || seen.has(keyword)) continue
    seen.add(keyword)
    items.push({ keyword, traffic: textOf(cells[2]).trim() })
    if (items.length === 20) break
  }
  return items
}

export function rssTrends(xml) {
  const byKeyword = new Map()
  for (const entry of rssItems(xml)) {
    const keyword = valueText(entry.title).trim()
    if (keyword && !byKeyword.has(keyword)) {
      byKeyword.set(keyword, { keyword, traffic: valueText(entry.approx_traffic) })
    }
    if (byKeyword.size === 10) break
  }
  return [...byKeyword.values()]
}

export function createTrendsService({ fetchImpl = fetch, now = Date.now, snapshotFile } = {}) {
  const cache = createRequestCache(now, ttl, 1)
  let lastSuccess
  let requestVersion = 0
  let nextRetry = -Infinity
  const initial = snapshotFile ? readFile(snapshotFile, 'utf8').then(text => {
    const snapshot = JSON.parse(text)
    if (['web','rss'].includes(snapshot?.source) && snapshot.state === 'ok'
        && Number.isFinite(Date.parse(snapshot.fetchedAt)) && snapshot.items?.length
        && snapshot.items.every(item => typeof item.keyword === 'string')) lastSuccess = snapshot
  }).catch(() => {}) : Promise.resolve()

  async function record(source, entries) {
    if (!entries.length) throw new Error('Empty trend list')
    const previous = lastSuccess?.source === source
      ? new Map(lastSuccess.items.map(({ keyword }, index) => [keyword, index + 1])) : null
    const items = entries.map(({ keyword, traffic }, index) => {
      const rank = index + 1
      const oldRank = previous?.get(keyword)
      const delta = oldRank === undefined ? 0 : oldRank - rank
      const movement = !previous ? undefined : oldRank === undefined
        ? 'new' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'same'
      return { keyword, rank, traffic: traffic || null, movement, difference: Math.abs(delta) || null,
        change: movement?.toUpperCase() ?? 'SAME', diff: Math.abs(delta) }
    })
    lastSuccess = { source, state: 'ok', fetchedAt: new Date(now()).toISOString(), items }
    if (snapshotFile) {
      const pending = snapshotFile + '.tmp'
      try {
        await writeFile(pending, JSON.stringify(lastSuccess), 'utf8')
        await rename(pending, snapshotFile)
      } catch {
        // Continue with the in-memory snapshot if the directory is read-only.
      }
    }
    return lastSuccess
  }

  async function refresh() {
    await initial
    try {
      return await record('web', webTrends(await fetchText(fetchImpl, TREND_WEB)))
    } catch {
      if (lastSuccess) return { ...lastSuccess, state: 'stale' }
    }
    try {
      return await record('rss', rssTrends(await fetchText(fetchImpl, TREND_RSS)))
    } catch {
      return { source: 'fallback', state: 'fallback', fetchedAt: null,
        items: defaults.map(keyword => ({ keyword })) }
    }
  }

  return (retry = false) => {
    if (retry && now() >= nextRetry) {
      nextRetry = now() + 30_000
      requestVersion++
    }
    return cache(requestVersion, refresh).promise
  }
}
