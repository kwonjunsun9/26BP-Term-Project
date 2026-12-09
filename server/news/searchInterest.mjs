import { fetchText } from './feedParsing.mjs'

const trendUrl = 'https://naverapihub.apigw.ntruss.com/search-trend/v1/search'
const dayMs = 24 * 60 * 60 * 1000
const koreaOffsetMs = 9 * 60 * 60 * 1000

export function createSearchInterest({ naverClientId, naverClientSecret, fetchImpl = fetch, now = Date.now } = {}) {
  return async query => {
    if (!naverClientId || !naverClientSecret) return { state: 'unconfigured', points: [] }

    const koreaTime = now() + koreaOffsetMs
    const dates = Array.from({ length: 7 }, (_, index) =>
      new Date(koreaTime - (7 - index) * dayMs).toISOString().slice(0, 10))
    try {
      const { results } = JSON.parse(await fetchText(fetchImpl, trendUrl, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(5_000),
        headers: {
          'Content-Type': 'application/json',
          'X-NCP-APIGW-API-KEY-ID': naverClientId,
          'X-NCP-APIGW-API-KEY': naverClientSecret,
        },
        body: JSON.stringify({
          startDate: dates[0],
          endDate: dates[6],
          timeUnit: 'date',
          keywordGroups: [{ groupName: query, keywords: [query] }],
        }),
      }))
      if (!Array.isArray(results)) throw new Error('Invalid DataLab response')
      const data = results.length ? results[0]?.data : []
      if (!Array.isArray(data)) throw new Error('Invalid DataLab data')

      const ratios = new Map()
      for (const { period, ratio } of data) {
        if (dates.includes(period) && Number.isFinite(ratio) && ratio >= 0 && ratio <= 100) {
          ratios.set(period, ratio)
        }
      }
      if (!ratios.size) return { state: 'empty', points: [] }
      return { state: 'ok', points: dates.map(date => ({ date, ratio: ratios.get(date) ?? null })) }
    } catch {
      return { state: 'unavailable', points: [] }
    }
  }
}
