import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGoogleProvider, createNaverProvider } from '../server/news/providers.mjs'
import { publisherName } from '../server/news/publisherNames.mjs'

test('NAVER uses the verified names of the five publishers shown in the OTT search', async () => {
  const expected = [
    ['megaeconomy.co.kr', '메가경제'],
    ['queen.co.kr', '이코노미퀸'],
    ['efnews.co.kr', '파이낸셜신문'],
    ['thebigdata.co.kr', '빅데이터뉴스'],
    ['jasm.co.kr', '중앙신문'],
  ]
  const naver = createNaverProvider({
    naverClientId: 'test-id',
    naverClientSecret: 'test-secret',
    now: () => Date.parse('2026-12-09T11:00:00+09:00'),
    fetchImpl: async () => Response.json({
      items: expected.map(([host]) => ({
        title: '테스트 기사',
        originallink: `https://www.${host}/news/1`,
        pubDate: 'Wed, 09 Dec 2026 10:00:00 +0900',
      })),
    }),
  })
  const [result] = await naver.search('ott 서비스')
  assert.deepEqual(result.items.map(({ domain, source }) => [domain, source]), expected)
})

test('Google shares the publisher names and retains the RSS name for an unknown domain', async () => {
  const google = createGoogleProvider({ fetchImpl: async () => new Response(
    '<rss><channel>' +
    '<item><title>기업 소식 - Mega Economy</title><link>https://news.google.com/rss/a</link><source url="https://m.megaeconomy.co.kr">Mega Economy</source></item>' +
    '<item><title>공시 - 매체</title><link>https://news.google.com/rss/b</link><source url="https://other.example">매체</source></item>' +
    '</channel></rss>') })
  const [result] = await google.search('산업')
  assert.deepEqual(result.items.map(({ title, source }) => [title, source]), [
    ['기업 소식', '메가경제'],
    ['공시', '매체'],
  ])
  assert.equal(publisherName('news.biz.chosun.com'), '조선비즈')
  assert.equal(publisherName('www.chosun.com'), '조선일보')
  assert.equal(publisherName('chosun.com.other.example'), 'chosun.com.other.example')
})
