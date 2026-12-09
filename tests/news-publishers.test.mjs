import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPublisherFeeds, parsePublisherArticles } from '../server/news/publisherFeeds.mjs'
import { groupHotIssues } from '../server/news/hotIssues.mjs'
import { SOURCES } from '../server/news/publisherSettings.mjs'

const now = Date.parse('2026-12-09T12:00:00+09:00')
const date = 'Wed, 09 Dec 2026 10:00:00 +0900'
const rss = (title,url) => `<rss><channel><item><title>${title}</title><link>${url}</link><pubDate>${date}</pubDate><category>경제</category></item></channel></rss>`
const han = '코스피 환율 상승'
const list = SOURCES.newsis[0]

test('publisher RSS decodes titles, resolves categories and rejects non-web links', () => {
  assert.deepEqual(parsePublisherArticles(rss('코스피 &amp; 환율','https://example.com/article'),list,'newsis'),
    [{title:'코스피 & 환율',url:'https://example.com/article',publishedAt:'2026-12-09T01:00:00.000Z',category:'economy'}])
  assert.deepEqual(parsePublisherArticles(rss(han,'javascript:alert(1)'),list,'newsis'),[])
})

test('JoongAng latest-article sitemap decodes escaped numeric references as title text', () => {
  const feed = SOURCES.joongang.find(([, format]) => format === 'sitemap')
  const sitemap = `
    <urlset xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
      <url>
        <loc>https://www.joongang.co.kr/article/1</loc>
        <news:news>
          <news:title><![CDATA[&amp;#91;속보&amp;#x5D; AI &amp;#60;검색&amp;#62;]]></news:title>
        </news:news>
      </url>
    </urlset>
  `

  assert.equal(parsePublisherArticles(sitemap, feed, 'joongang')[0].title, '[속보] AI <검색>')
})

test('publisher and category results share in-flight feed fetches', async () => {
  let hits=0
  const feeds=createPublisherFeeds({fetchImpl: async url => {
    if (url === list[2]) {
      hits++
      return new Response(rss(han,'https://example.com/article'))
    }
    return new Response('',{status:503})
  }})
  const [publisher,all,category] = await Promise.all([feeds.get('newsis','all'),feeds.categoryNews('all'),feeds.categoryNews('economy')])
  assert.equal(hits,1)
  assert.equal(publisher.articles[0].title,han)
  assert.equal(all.availablePublishers,1)
  assert.equal(category.articles[0].publisher,'newsis')
})

test('HOT issues count different publishers and ignore articles outside the time window', () => {
  const story = (publisher,publishedAt) => ({publisher,title:han,url:'https://example.com/'+publisher,publishedAt})
  const current = new Date(now - 3600000).toISOString()
  const old = new Date(now - 90000000).toISOString()
  assert.deepEqual(groupHotIssues([story('a',current),story('a',current),story('b',old)],now),[])
  const issues = groupHotIssues([story('a',current),story('b',current),story('c',old)],now)
  assert.equal(issues.length,1)
  assert.deepEqual(issues[0].articles.map(article=>article.publisher),['a','b'])
})
