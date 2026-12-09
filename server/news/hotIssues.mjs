import { createRequestCache } from '../requestCache.mjs'
import { SOURCES } from './publisherSettings.mjs'

const stop = new Set(['뉴스','속보','종합','오늘','단독','기자','논란','관련','공개','영상'])
function keywords(title) {
  const clean = title.normalize('NFKC').toLowerCase().replace(/^(?:\s*[\[【][^\]】]{1,20}[\]】]\s*)+/, '')
  return new Set((clean.match(/[가-힣]+|[a-z0-9]+/g) ?? []).map(word =>
    word.replace(/([가-힣]{2,})(?:에서는|에서|에게|으로|부터|까지|에도|에는|와|과|을|를|은|는|이|가|도|의|에|로)$/, '$1'))
    .filter(word => word.length >= 2 && !stop.has(word)))
}
function similarities(articles) {
  const terms = articles.map(article => keywords(article.title))
  const frequency = new Map()
  const features = terms.map(words => {
    const vector = new Map()
    for (const word of words) {
      vector.set('w:' + word, 2.2)
      for (const [size,weight] of [[2,0.6],[3,1.1]]) {
        for (let i=0; i+size<=word.length; i++) vector.set('c:' + word.slice(i,i+size),weight)
      }
    }
    for (const key of vector.keys()) frequency.set(key,(frequency.get(key) ?? 0)+1)
    return vector
  })
  for (const vector of features) {
    for (const [key,weight] of vector) {
      vector.set(key,weight*(1+Math.log((1+articles.length)/(1+frequency.get(key)))))
    }
    const norm = Math.hypot(...vector.values())
    for (const [key,weight] of vector) vector.set(key, weight/norm)
  }
  const neighbors = articles.map((_,i) => new Map([[i,1]]))
  for (const [i,vector] of features.entries()) {
    for (let j=0; j<i; j++) {
      let shared=0
      for (const word of terms[i]) if (!/^\d+$/.test(word) && terms[j].has(word)) shared++
      if (!shared) continue
      let score=0
      for (const [key,weight] of vector) score += weight * (features[j].get(key) ?? 0)
      score = Math.min(score, 1)
      if (score >= 0.51 || (score >= 0.37 && shared >= 2)) {
        neighbors[i].set(j,score)
        neighbors[j].set(i,score)
      }
    }
  }
  return neighbors
}

export function groupHotIssues(articles, now) {
  const recent = articles.filter(article => {
    if (!/[가-힣]/.test(article.title)) return false
    if (!article.publishedAt) return true
    const stamp = Date.parse(article.publishedAt)
    return stamp <= now && stamp >= now-86_400_000
  })
  const neighbors = similarities(recent)
  const remaining = new Set(recent.map((_,index)=>index))
  const issues = []
  while (remaining.size && issues.length < 8) {
    let best
    for (const index of remaining) {
      const matches = new Set([...neighbors[index].keys()].filter(i=>remaining.has(i)))
      const support = new Map()
      for (const match of matches) {
        for (const other of neighbors[match].keys()) {
          if (!remaining.has(other) || matches.has(other)) continue
          const outlets = support.get(other) ?? new Set()
          outlets.add(recent[match].publisher)
          support.set(other,outlets)
        }
      }
      for (const [other,outlets] of support) if (outlets.size >= 2) matches.add(other)
      const score = i => neighbors[index].get(i) ?? 0
      const ordered = [...matches].sort((a,b)=>score(b)-score(a) || a-b)
      const outlets = new Map()
      for (const match of ordered) if (!outlets.has(recent[match].publisher)) outlets.set(recent[match].publisher,match)
      if (outlets.size < 2) continue
      const items = [...outlets.values()]
      const freshness = Math.max(...items.map(i=>Date.parse(recent[i].publishedAt) || 0))
      const confidence = items.reduce((sum,i)=>sum+score(i),0)/items.length
      if (!best || items.length > best.items.length || (items.length === best.items.length
        && (freshness > best.freshness || (freshness === best.freshness && confidence > best.confidence)))) {
        best = { index, matches, items, freshness, confidence }
      }
    }
    if (!best) break
    const {title,url} = recent[best.index]
    issues.push({ title,url,articles:best.items.map(i=>recent[i]) })
    for (const match of best.matches) remaining.delete(match)
  }
  return issues
}

export function createHotIssues(feeds, now = Date.now) {
  const cache = createRequestCache(now, 600_000, 1)
  let previous
  return () => cache('hot', async () => {
    const batches = await Promise.all(Object.keys(SOURCES).map(async publisher =>
      (await feeds.recent(publisher)).map(article => ({ ...article,publisher }))))
    const availablePublishers = batches.filter(batch=>batch.length).length
    if (availablePublishers < 2) return previous?.issues.length ? {...previous,state:'stale'}
      : { state:'unavailable',issues:[],availablePublishers }
    const stamp = now()
    previous = { state:'ok',issues:groupHotIssues(batches.flat(),stamp),
      availablePublishers,fetchedAt:new Date(stamp).toISOString() }
    return previous
  }).promise
}
