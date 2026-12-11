import { fetchText } from './feedParsing.mjs'

const trendUrl = 'https://naverapihub.apigw.ntruss.com/search-trend/v1/search'
const dayMs = 24 * 60 * 60 * 1000
const koreaOffsetMs = 9 * 60 * 60 * 1000

export function createSearchInterest({ naverClientId, naverClientSecret, fetchImpl = fetch, now = Date.now } = {}) {
  return async query => {
    if (!naverClientId || !naverClientSecret) return { state: 'unconfigured', points: [] }

    const koreaTime = now() + koreaOffsetMs
    // 어제까지 8일을 받아 둔다. 네이버가 어제 값을 아직 내놓지 않았으면 하루 앞당긴 7일을 보여 줘서
    // 그래프 맨 오른쪽 칸이 비지 않게 한다.
    const dates = Array.from({ length: 8 }, (_, index) =>
      new Date(koreaTime - (8 - index) * dayMs).toISOString().slice(0, 10))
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
          endDate: dates[7],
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
      const shown = ratios.has(dates[7]) ? dates.slice(1) : dates.slice(0, 7)
      const values = shown.map(date => ratios.get(date)).filter(ratio => ratio !== undefined)
      if (!values.length) return { state: 'empty', points: [] }
      // 네이버 값은 받은 기간에서 가장 높은 날을 100으로 둔 비율이다. 보여 주는 7일 기준으로 다시 맞춘다.
      const highest = Math.max(...values)
      const scale = ratio => highest > 0 && highest !== 100 ? Number((ratio * 100 / highest).toFixed(3)) : ratio
      return { state: 'ok', points: shown.map(date => ({ date, ratio: ratios.has(date) ? scale(ratios.get(date)) : null })) }
    } catch {
      return { state: 'unavailable', points: [] }
    }
  }
}
