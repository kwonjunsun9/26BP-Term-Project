import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCompositeProvider, createGoogleProvider, createNaverProvider } from '../server/news/providers.mjs'
import { createSearchInterest } from '../server/news/searchInterest.mjs'
import { createNewsMiddleware } from '../server/newsMiddleware.mjs'

const date = 'Wed, 09 Dec 2026 09:00:00 +0900'
const now = () => Date.parse(date)
const item = (title, published = date, originallink = 'https://www.newsis.com/story') => ({ title, pubDate: published, originallink })
const key = { naverClientId: 'fixture-id', naverClientSecret: 'fixture-secret' }
const rss = '<rss><channel>' +
  '<item><title>오래된 기사 - 매체</title><link>https://news.google.com/rss/a</link><source url="https://example.com/">매체</source><pubDate>Tue, 08 Dec 2026 09:00:00 +0900</pubDate></item>' +
  '<item><title>새 기사 - 매체</title><link>https://news.google.com/rss/b</link><source url="https://example.com/">매체</source><pubDate>' + date + '</pubDate></item>' +
  '<item><title>깨진 기사</title></item></channel></rss>'

test('DataLab requests seven complete days in Korea and preserves gaps and zero values', async () => {
  const search = createSearchInterest({
    ...key,
    now: () => Date.parse('2026-12-08T15:10:00Z'),
    fetchImpl: async (url, options) => {
      assert.equal(url, 'https://naverapihub.apigw.ntruss.com/search-trend/v1/search')
      assert.equal(options.method, 'POST')
      assert.equal(options.redirect, 'error')
      assert.equal(options.headers['Content-Type'], 'application/json')
      assert.equal(options.headers['X-NCP-APIGW-API-KEY-ID'], key.naverClientId)
      assert.equal(options.headers['X-NCP-APIGW-API-KEY'], key.naverClientSecret)
      assert.deepEqual(JSON.parse(options.body), {
        startDate: '2026-12-01', endDate: '2026-12-08', timeUnit: 'date',
        keywordGroups: [{ groupName: '김유정', keywords: ['김유정'] }],
      })
      return Response.json({ results: [{ data: [
        { period: '2026-12-08', ratio: 100 },
        { period: '2026-12-03', ratio: 30.625 },
        { period: '2026-12-01', ratio: 80 },
        { period: '2026-12-02', ratio: 0 },
        { period: '2026-12-06', ratio: 110 },
      ] }] })
    },
  })
  assert.deepEqual(await search('김유정'), { state: 'ok', points: [
    { date: '2026-12-02', ratio: 0 },
    { date: '2026-12-03', ratio: 30.625 },
    { date: '2026-12-04', ratio: null },
    { date: '2026-12-05', ratio: null },
    { date: '2026-12-06', ratio: null },
    { date: '2026-12-07', ratio: null },
    { date: '2026-12-08', ratio: 100 },
  ] })
})

test('DataLab shows the seven days ending on the latest day it has published', async () => {
  const search = createSearchInterest({
    ...key,
    now: () => Date.parse('2026-12-08T15:10:00Z'),
    fetchImpl: async () => Response.json({ results: [{ data: [
      { period: '2026-12-01', ratio: 100 },
      { period: '2026-12-02', ratio: 40 },
      { period: '2026-12-07', ratio: 80 },
    ] }] }),
  })
  assert.deepEqual(await search('김유정'), { state: 'ok', points: [
    { date: '2026-12-01', ratio: 100 },
    { date: '2026-12-02', ratio: 40 },
    { date: '2026-12-03', ratio: null },
    { date: '2026-12-04', ratio: null },
    { date: '2026-12-05', ratio: null },
    { date: '2026-12-06', ratio: null },
    { date: '2026-12-07', ratio: 80 },
  ] })
  const rescaled = createSearchInterest({
    ...key,
    now: () => Date.parse('2026-12-08T15:10:00Z'),
    fetchImpl: async () => Response.json({ results: [{ data: [
      { period: '2026-12-01', ratio: 100 },
      { period: '2026-12-02', ratio: 40 },
      { period: '2026-12-08', ratio: 80 },
    ] }] }),
  })
  assert.deepEqual((await rescaled('김유정')).points.map(({ ratio }) => ratio), [50, null, null, null, null, null, 100])
})

test('DataLab distinguishes empty data from an invalid upstream response', async () => {
  const empty = createSearchInterest({ ...key, now, fetchImpl: async () => Response.json({ results: [{ data: [] }] }) })
  const invalid = createSearchInterest({ ...key, now, fetchImpl: async () => Response.json({ results: [{ data: null }] }) })
  assert.deepEqual(await empty('검색어'), { state: 'empty', points: [] })
  assert.deepEqual(await invalid('검색어'), { state: 'unavailable', points: [] })
})

test('NAVER API HUB sends server credentials, decodes display text and preserves the returned order', async () => {
  const naver = createNaverProvider({ ...key, now, fetchImpl: async (url, { headers }) => {
    const address = new URL(url)
    assert.equal(address.origin, 'https://naverapihub.apigw.ntruss.com')
    assert.equal(address.pathname, '/search/v1/news')
    assert.equal(address.searchParams.get('sort'), 'date')
    assert.equal(address.searchParams.get('display'), '8')
    assert.equal(address.searchParams.get('query'), '코스피 & 환율')
    assert.deepEqual(headers, { 'X-NCP-APIGW-API-KEY-ID': key.naverClientId, 'X-NCP-APIGW-API-KEY': key.naverClientSecret })
    return Response.json({ items: [
      item('<b>첫 번째</b> &amp; 증시', 'Tue, 08 Dec 2026 09:00:00 +0900'),
      item('오래된 기사', 'Tue, 01 Dec 2026 09:00:00 +0900'),
      item('두 번째', date, 'https://markets.hankyung.com/story'),
      item('세 번째', date, 'https://notnewsis.com/story'),
      item('최근 7일 경계', 'Wed, 02 Dec 2026 09:00:00 +0900'),
      item('다섯 번째'),
      item('여섯 번째'),
      item('일곱 번째'),
      item('아홉 번째'),
    ] })
  } })
  const [result] = await naver.search('코스피 & 환율')
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.items.map(entry => entry.title), ['첫 번째 & 증시', '두 번째', '세 번째', '최근 7일 경계', '다섯 번째', '여섯 번째', '일곱 번째'])
  assert.deepEqual(result.items.map(entry => entry.source), ['뉴시스', '한국경제', 'notnewsis.com', '뉴시스', '뉴시스', '뉴시스', '뉴시스'])
  assert.equal(result.items[0].domain, 'newsis.com')
  assert.equal(result.items[0].publishedAt, '2026-12-08T00:00:00.000Z')
})

test('Google RSS sorts by time, keeps the correct source and removes only its duplicate suffix', async () => {
  const google = createGoogleProvider({ fetchImpl: async () => new Response(rss) })
  const [result] = await google.search('코스피')
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.items.map(({ title,domain }) => [title,domain]), [['새 기사','example.com'],['오래된 기사','example.com']])
})

test('Google keeps at most eight items and resolves publisher domains without stripping a different suffix', async () => {
  const entries = [
    '<item><title>시장 기사 - www.hankyung.com</title><link>https://news.google.com/rss/0</link><source>www.hankyung.com</source></item>',
    '<item><title>댓글 - 전망</title><link>https://newsis.com/rss/1</link><source>뉴시스</source></item>',
    '<item><title>단독</title><link>https://news.google.com/rss/2</link><source url="https://other.example">other.example</source></item>',
    '<item><title>결산</title><link>https://news.google.com/rss/3</link><source>보도자료</source></item>',
    '<item><title>공시</title><link>https://other.example/rss/4</link></item>',
    '<item><title>추가 1</title><link>https://other.example/rss/6</link></item>',
    '<item><title>추가 2</title><link>https://other.example/rss/7</link></item>',
    '<item><title>추가 3</title><link>https://other.example/rss/8</link></item>',
    '<item><title>추가 기사</title><link>https://other.example/rss/5</link></item>',
  ]
  const google = createGoogleProvider({ fetchImpl: async () => new Response('<rss><channel>' + entries.join('') + '</channel></rss>') })
  const [result] = await google.search('코스피')
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.items.map(({ title, source }) => [title, source]), [
    ['시장 기사', '한국경제'], ['댓글 - 전망', '뉴시스'], ['단독', 'other.example'], ['결산', '보도자료'], ['공시', 'other.example'],
    ['추가 1', 'other.example'], ['추가 2', 'other.example'], ['추가 3', 'other.example'],
  ])
})

test('the Composite retains both groups, failure boundaries and repeated titles', async () => {
  const naver = { id:'naver', search: async () => [{ id:'naver',status:'ok',items:[{ title:'same' }] }] }
  const google = { id:'google', search: async () => [{ id:'google',status:'ok',items:[{ title:'same' }] }] }
  const all = createCompositeProvider([naver, google])
  assert.deepEqual((await all.search('q')).map(group => group.items.length), [1,1])
  google.search = async () => { throw new Error('broken') }
  assert.deepEqual((await all.search('q')).map(group => group.status), ['ok','failed'])
  naver.search = async () => { throw new Error('broken') }
  assert.deepEqual((await all.search('q')).map(group => group.status), ['failed','failed'])
})

test('the Composite starts both provider requests before either has returned', async () => {
  const started = []
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  const all = createCompositeProvider(['naver', 'google'].map(id => ({
    id,
    async search(query) {
      started.push([id, query])
      await pending
      return [{ id, status: 'ok', items: [] }]
    },
  })))
  const results = all.search('코스피')
  await new Promise(resolve => setImmediate(resolve))
  const initialCalls = [...started]
  finish()
  assert.deepEqual(initialCalls, [['naver', '코스피'], ['google', '코스피']])
  assert.deepEqual((await results).map(group => group.id), ['naver', 'google'])
})

function call(middleware, url, method = 'GET') {
  return new Promise((resolve,reject) => {
    const res = {
      setHeader(name, value) { (this.headers ??= {})[name] = value },
      writeHead(code) { this.code = code },
      end(text) {
        const result = { code: this.code, body: JSON.parse(text) }
        if (this.code === 429) result.retryAfter = this.headers?.['Retry-After']
        resolve(result)
      },
    }
    middleware({url,method},res,()=>reject(new Error('Unexpected fallthrough'))).catch(reject)
  })
}

test('search interest handles invalid requests, unset credentials and upstream failures', async () => {
  let upstreamCalls = 0
  const fetchImpl = async () => {
    upstreamCalls++
    return new Response('', { status: 403 })
  }
  const configured = createNewsMiddleware({ ...key, now, fetchImpl })
  const unconfigured = createNewsMiddleware({ now, fetchImpl })
  const url = '/api/search-interest?q=keyword'
  assert.equal((await call(configured, url, 'POST')).code, 405)
  assert.equal((await call(configured, '/api/search-interest?q=%20')).code, 400)
  assert.equal((await call(configured, url + '&q=other')).code, 400)
  assert.equal((await call(configured, '/api/search-interest?q=' + 'x'.repeat(121))).code, 400)
  assert.deepEqual(await call(unconfigured, url), { code: 200, body: { state: 'unconfigured', points: [] } })
  assert.equal(upstreamCalls, 0)
  assert.deepEqual(await call(configured, url), { code: 502, body: { state: 'unavailable', points: [] } })
  assert.equal(upstreamCalls, 1)
})

test('related news keeps the same contract for all and single-source retries', async () => {
  const calls = []
  let fail = true
  let time = now()
  const middleware = createNewsMiddleware({ ...key, now: () => time, fetchImpl: async url => {
    const naver = url.includes('ntruss')
    calls.push(naver ? 'naver' : 'google')
    if (!naver && fail) return new Response('', { status:503 })
    return naver ? Response.json({ items:[] }) : new Response(rss)
  } })
  const result = await call(middleware, '/api/news?q=%EC%BD%94%EC%8A%A4%ED%94%BC&source=all')
  assert.equal(result.code,200)
  assert.deepEqual(result.body.groups.map(group => group.status),['ok','failed'])
  assert.equal(result.body.groups[1].retryAfter, 4)
  fail = false
  const blocked = await call(middleware, '/api/news?q=%EC%BD%94%EC%8A%A4%ED%94%BC&source=google')
  assert.equal(blocked.body.groups[0].retryAfter, 4)
  assert.deepEqual(calls, ['naver', 'google'])
  time += 4_000
  const retry = await call(middleware, '/api/news?q=%EC%BD%94%EC%8A%A4%ED%94%BC&source=google')
  assert.deepEqual(calls,['naver','google','google'])
  assert.deepEqual(retry.body.groups.map(group => [group.id,group.status]),[['google','ok']])
  assert.equal((await call(middleware,'/api/news?q=%20')).code,400)
  assert.equal((await call(middleware,'/api/news?q='+ 'x'.repeat(121))).code,400)
  assert.equal((await call(middleware,'/api/news?q=x&source=invalid')).code,400)
})

test('when both providers fail, each can be retried independently after another failure', async () => {
  const calls = []
  const failing = new Set(['naver', 'google'])
  let time = now()
  const middleware = createNewsMiddleware({ ...key, now: () => time, fetchImpl: async url => {
    const id = url.includes('ntruss') ? 'naver' : 'google'
    calls.push(id)
    if (failing.has(id)) return new Response('', { status: 503 })
    return id === 'naver' ? Response.json({ items: [item('네이버 기사')] }) : new Response(rss)
  } })
  const request = source => call(middleware, '/api/news?q=k&source=' + source)
  assert.deepEqual((await request('all')).body.groups.map(group => group.status), ['failed', 'failed'])
  time += 4_000
  assert.deepEqual((await request('naver')).body.groups, [{ id: 'naver', status: 'failed', items: [], retryAfter: 4 }])
  failing.delete('google')
  assert.deepEqual((await request('google')).body.groups.map(group => [group.id, group.status, group.items.length]), [['google', 'ok', 2]])
  failing.delete('naver')
  time += 4_000
  assert.deepEqual((await request('naver')).body.groups.map(group => [group.id, group.status, group.items.length]), [['naver', 'ok', 1]])
  assert.deepEqual(calls, ['naver', 'google', 'naver', 'google', 'naver'])
})

test('unset NAVER credentials stay distinct from network failure and never call NAVER', async () => {
  const middleware = createNewsMiddleware({ fetchImpl: async url => {
    assert(url.startsWith('https://news.google.com'))
    return new Response('<rss><channel><title>empty</title></channel></rss>')
  } })
  const { body } = await call(middleware,'/api/news?q=x')
  assert.deepEqual(body.groups.map(({ status,items }) => [status,items.length]),[['unconfigured',0],['ok',0]])
})

test('concurrent all and source requests share lookups, and the source cache expires after 60 seconds', async () => {
  const ready = Promise.withResolvers()
  const calls = []
  let time = now()
  const middleware = createNewsMiddleware({ ...key, now: () => time, fetchImpl: async url => {
    calls.push(url)
    await ready.promise
    return url.includes('ntruss') ? Response.json({ items: [] }) : new Response(rss)
  } })
  const all = call(middleware, '/api/news?q=k')
  const naver = call(middleware, '/api/news?q=%20k%20&source=naver')
  const google = call(middleware, '/api/news?q=k&source=google')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 2)
  ready.resolve()
  const [combined, onlyNaver, onlyGoogle] = await Promise.all([all, naver, google])
  assert.deepEqual(combined.body.groups, [...onlyNaver.body.groups, ...onlyGoogle.body.groups])
  time += 59_999
  await call(middleware, '/api/news?q=k')
  assert.equal(calls.length, 2)
  time += 1
  await call(middleware, '/api/news?q=k')
  assert.equal(calls.length, 4)
})

test('DataLab coalesces pending and bounded empty responses, expires and changes date at Korean midnight', async () => {
  const pending = Promise.withResolvers()
  const requests = []
  let time = Date.parse('2026-12-09T23:57:30+09:00')
  const middleware = createNewsMiddleware({ ...key, now: () => time, fetchImpl: async (_url, options) => {
    requests.push(JSON.parse(options.body))
    await pending.promise
    return Response.json({ results: [] })
  } })
  const search = () => call(middleware, '/api/search-interest?q=k')
  const first = search()
  const second = search()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(requests.length, 1)
  pending.resolve()
  assert.deepEqual(await first, await second)
  assert.equal((await search()).body.state, 'empty')
  time += 120_000
  await search()
  assert.equal(requests.length, 2)
  time += 30_000
  await search()
  assert.deepEqual(requests.map(body => body.endDate), ['2026-12-08', '2026-12-08', '2026-12-09'])
})

test('excess new lookups are limited without sharing budgets across sources or blocking cache hits', async () => {
  const calls = []
  let time = now()
  const middleware = createNewsMiddleware({ ...key, now: () => time, fetchImpl: async url => {
    calls.push(url)
    return url.includes('search-trend') ? Response.json({ results: [] })
      : url.includes('ntruss') ? Response.json({ items: [] }) : new Response(rss)
  } })
  for (let index = 0; index < 8; index++) {
    assert.equal((await call(middleware, '/api/news?source=google&q=' + index)).body.groups[0].status, 'ok')
    assert.equal((await call(middleware, '/api/search-interest?q=' + index)).code, 200)
  }
  assert.equal((await call(middleware, '/api/news?source=google&q=0')).body.groups[0].status, 'ok')
  const combined = await call(middleware, '/api/news?q=excess')
  assert.deepEqual(combined.body.groups.map(group => [group.id, group.status, group.retryAfter]), [
    ['naver', 'ok', undefined], ['google', 'failed', 2],
  ])
  assert.deepEqual(await call(middleware, '/api/search-interest?q=excess'), {
    code: 429, body: { state: 'unavailable', points: [] }, retryAfter: '2',
  })
  assert.equal(calls.length, 17)
  time += 2_000
  assert.equal((await call(middleware, '/api/news?source=google&q=excess')).body.groups[0].status, 'ok')
  assert.equal((await call(middleware, '/api/search-interest?q=excess')).code, 200)
  assert.equal(calls.length, 19)
})
