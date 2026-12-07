import assert from 'node:assert/strict'
import test from 'node:test'
import { getKmaTimes, kmaTimestamp, reading, toCurrentWeather, toDailyTemperatures } from '../server/kmaWeatherAdapter.mjs'
import observationResponse from './fixtures/kma-ultra-srt-ncst.json' with { type: 'json' }
import forecastResponse from './fixtures/kma-vilage-fcst.json' with { type: 'json' }

const observations = observationResponse.response.body.items.item
const forecasts = forecastResponse.response.body.items.item
const nextHour = Date.parse('2026-12-07T14:00:00+09:00')

test('formats KMA timestamps with the Seoul offset and rejects invalid inputs', () => {
  assert.equal(kmaTimestamp('20261207', '1300'), '2026-12-07T13:00:00+09:00')
  assert.equal(kmaTimestamp('2026127', '1300'), null)
  assert.equal(kmaTimestamp('20261207', '25:00'), null)
  assert.equal(kmaTimestamp('20261207', '2500'), null)
})

test('converts numeric readings within inclusive bounds and rejects missing or out-of-range values', () => {
  assert.equal(reading(0, 0, 100), 0)
  assert.equal(reading('4.5', 0, 100), 4.5)
  assert.equal(reading('100', 0, 100), 100)
  for (const value of [-1, '101', '', '  ', null]) {
    assert.equal(reading(value, 0, 100), null, JSON.stringify(value))
  }
})

test('switches the observation release at 40 minutes past the hour', () => {
  for (const [minute, latest, fallback] of [['39', '1200', '1100'], ['40', '1300', '1200'], ['41', '1300', '1200']]) {
    const { observations: releases } = getKmaTimes(Date.parse(`2026-12-07T13:${minute}:00+09:00`))
    assert.deepEqual(releases, [
      { base_date: '20261207', base_time: latest },
      { base_date: '20261207', base_time: fallback },
    ])
  }
})

test('switches each scheduled forecast release at 10 minutes past the hour', () => {
  const releases = ['02', '05', '08', '11', '14', '17', '20', '23']
  for (const [index, hour] of releases.entries()) {
    const previous = { base_date: index === 0 ? '20261206' : '20261207', base_time: releases.at(index - 1) + '00' }
    const before = getKmaTimes(Date.parse(`2026-12-07T${hour}:09:00+09:00`))
    const at = getKmaTimes(Date.parse(`2026-12-07T${hour}:10:00+09:00`))
    assert.deepEqual(before.forecasts[0], previous)
    assert.deepEqual(at.forecasts, [{ base_date: '20261207', base_time: hour + '00' }, previous])
  }
})

test('keeps releases on the previous date just after Seoul midnight and adds the morning daily release at 02:10', () => {
  const previousDaily = { base_date: '20261206', base_time: '2300' }
  assert.deepEqual(getKmaTimes(Date.parse('2026-12-07T00:05:00+09:00')), {
    observations: [previousDaily, { base_date: '20261206', base_time: '2200' }],
    forecasts: [previousDaily, { base_date: '20261206', base_time: '2000' }],
    dailyForecasts: [previousDaily],
    today: '20261207',
    todayStart: Date.parse('2026-12-07T00:00:00+09:00'),
    nextHour: Date.parse('2026-12-07T01:00:00+09:00'),
  })
  assert.deepEqual(getKmaTimes(Date.parse('2026-12-07T02:09:00+09:00')).dailyForecasts, [previousDaily])
  assert.deepEqual(getKmaTimes(Date.parse('2026-12-07T02:10:00+09:00')).dailyForecasts, [
    { base_date: '20261207', base_time: '0200' }, previousDaily,
  ])
})

test('reads daily temperature extremes only for the requested date and reports missing values', () => {
  assert.deepEqual(toDailyTemperatures(forecasts, '20261207'), { low: -2, high: 6 })
  assert.deepEqual(toDailyTemperatures(forecasts, '20261209'), { low: null, high: null })
  assert.deepEqual(toDailyTemperatures(forecasts.filter(({ category }) => category !== 'TMX'), '20261207'), { low: -2, high: null })
})

test('converts observation readings and uses wind chill in December', () => {
  const weather = toCurrentWeather(observations, forecasts, nextHour)
  const { feelsLike, ...readings } = weather
  assert.deepEqual(readings, {
    temperature: 4.5,
    humidity: 70,
    windSpeed: 5,
    windDirection: 270,
    rainChance: 20,
    sky: 'sunny',
    observedAt: '2026-12-07T13:00:00+09:00',
    forecastAt: '2026-12-07T14:00:00+09:00',
  })
  assert.ok(Math.abs(feelsLike - 0.694821) < 0.000001)

  const calm = observations.map((item) => item.category === 'WSD' ? { ...item, obsrValue: '0' } : item)
  assert.equal(toCurrentWeather(calm, forecasts, nextHour).feelsLike, weather.temperature)
})

test('uses the humidity-based feels-like temperature in July', () => {
  const summer = observations.map((item) => ({
    ...item,
    baseDate: '20260707',
    obsrValue: item.category === 'T1H' ? '30' : item.obsrValue,
  }))
  const { feelsLike } = toCurrentWeather(summer, [], Date.parse('2026-07-07T14:00:00+09:00'))
  assert.ok(Math.abs(feelsLike - 31.289416) < 0.000001)
})

test('prefers observed rain over the next-hour sky forecast', () => {
  const rainy = observations.map((item) => item.category === 'PTY' ? { ...item, obsrValue: '1' } : item)
  assert.equal(toCurrentWeather(rainy, forecasts, nextHour).sky, 'rain')
})

test('maps the next-hour sky when there is no observed precipitation', () => {
  for (const [code, expected] of [['1', 'sunny'], ['3', 'partlyCloudy'], ['4', 'cloudy']]) {
    const nextHourSky = forecasts.map((item) => item.category === 'SKY' && item.fcstTime === '1400'
      ? { ...item, fcstValue: code } : item)
    assert.equal(toCurrentWeather(observations, nextHourSky, nextHour).sky, expected)
  }
})

test('ignores sky and rain probability forecasts outside the next hour', () => {
  const otherTimes = forecasts.filter(({ fcstTime }) => fcstTime !== '1400')
  const { sky, rainChance, forecastAt } = toCurrentWeather(observations, otherTimes, nextHour)
  assert.deepEqual({ sky, rainChance, forecastAt }, { sky: null, rainChance: null, forecastAt: null })
})

test('rejects an invalid observation timestamp', () => {
  const invalid = observations.map((item) => ({ ...item, baseTime: '2500' }))
  assert.throws(() => toCurrentWeather(invalid, forecasts, nextHour), /Invalid KMA observation timestamp/)
})
