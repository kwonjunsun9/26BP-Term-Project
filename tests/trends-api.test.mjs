import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTrendsService, rssTrends, webTrends, TREND_WEB } from '../server/news/trends.mjs'

const web = words => '<table>' + words.map(word => `<tr><td></td><td>${word}</td><td>100+</td><td></td></tr>`).join('') + '</table>'
const rss = words => '<rss xmlns:ht="https://trends.google.com"><channel>' + words.map(word =>
  `<item><title>${word}</title><ht:approx_traffic>100+</ht:approx_traffic></item>`).join('') + '</channel></rss>'

test('trends parse in source order, decode entities, de-duplicate and cap 20/10', () => {
  const words = Array.from({ length: 25 }, (_, n) => '검색어 ' + n)
  assert.equal(webTrends(web(words)).length, 20)
  assert.equal(rssTrends(rss(words)).length, 10)
  assert.deepEqual(rssTrends(rss(['  A &amp; B  ', 'A &amp; B'])),
    [{ keyword: 'A & B', traffic: '100+' }])
})

test('trends reuse cache, compare ranks and serve stale on upstream failure', async () => {
  let now = 1000
  let requests = 0
  let words = ['A', 'B', 'C']
  const trends = createTrendsService({ now: () => now, fetchImpl: async () => {
    requests++
    if (!words) throw new Error('offline')
    return new Response(web(words))
  } })
  const [first, same] = await Promise.all([trends(),trends()])
  assert.equal(requests,1)
  assert.equal(first,same)
  assert.equal(first.items[0].movement, undefined)
  words = ['B','A','C','D']
  now += 600_000
  const next = await trends()
  assert.deepEqual(next.items.map(({ movement, difference }) => [movement,difference]),
    [['up',1],['down',1],['same',null],['new',null]])
  words = null
  now += 600_000
  assert.deepEqual(await trends(), { ...next, state:'stale' })
})

test('cold start tries RSS then gives honest recommended keywords', async () => {
  const rssOnly = createTrendsService({ fetchImpl: async url => {
    if (url === TREND_WEB) throw new Error('offline')
    return new Response(rss(['코스피']))
  } })
  assert.equal((await rssOnly()).source, 'rss')
  const off = createTrendsService({ fetchImpl: async () => { throw new Error('offline') } })
  const result = await off()
  assert.equal(result.state, 'fallback')
  assert(result.items.length)
  assert.equal(result.items[0].rank, undefined)
})
