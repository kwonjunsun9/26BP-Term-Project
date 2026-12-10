import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { photoCatalog, pickPhotos } from '../src/outfit/outfit-photo-catalog.ts'
import { outfitColorValue } from '../src/outfit/outfitColors.ts'
import { getOutfitRecommendation, getWeatherOutingTip, outfitStyles, replaceOutfitRecommendation } from '../src/outfit/recommendation.ts'

test('uses the same actual temperature boundaries for outing tips and recommendation reasons', () => {
  const ranges = [
    [-1, /^영하의 날씨/, /영하에도/], [0, /^기온이 낮아/, /도톰한 겉옷/],
    [5, /^날씨가 쌀쌀해요/, /무스탕이나 울 재킷/], [9, /^날씨가 조금 서늘해요/, /울 재킷이나 점퍼/],
    [12, /^날씨가 선선해요/, /워크 재킷 또는 가디건/], [17, /^활동하기 좋은/, /줄무늬 티셔츠/],
    [20, /^날씨가 따뜻해요/, /데님이나 스커트/], [23, /^조금 더워요/, /조금 더운 날/],
    [28, /^너무 더워요/, /더운 날의 일상복/], [31, /^매우 더워요/, /겉옷 없이/],
  ]
  const reasonFor = (temperature) => getOutfitRecommendation({ temperature, feelsLike: 16 }).reason
  const tipFor = (temperature) => getWeatherOutingTip({ temperature, windSpeed: 2.49 })
  for (const [index, [temperature, tip, reason]] of ranges.entries()) {
    assert.match(tipFor(temperature), tip)
    assert.match(reasonFor(temperature), reason)
    if (index > 0) {
      const [previousTemperature] = ranges[index - 1]
      assert.equal(tipFor(temperature - 0.01), tipFor(previousTemperature))
      assert.equal(reasonFor(temperature - 0.01), reasonFor(previousTemperature))
    }
  }
  assert.equal(getWeatherOutingTip({ temperature: 12, windSpeed: 3 }),
    '선선한 날씨와 바람이 불어요. 긴팔 위에 바람막이나 가벼운 재킷을 걸쳐 볼까요?')
  // 화면에 "3 m/s"로 보이는 2.5 이상이면 바람 문구가 나옵니다.
  assert.equal(getWeatherOutingTip({ temperature: 12, windSpeed: 2.6 }), getWeatherOutingTip({ temperature: 12, windSpeed: 3 }))
  assert.equal(getWeatherOutingTip({ temperature: null, windSpeed: 7 }),
    '현재 기온을 확인할 수 없습니다. 외출 전에 날씨를 확인해 주세요.')
})

test('uses the selected style with actual temperature and continues to select photos by feels-like temperature', () => {
  const styles = Object.keys(outfitStyles)
  const reasons = styles.map((style) => getOutfitRecommendation({ temperature: 14, feelsLike: 16 }, { style }).reason)
  assert.equal(new Set(reasons).size, styles.length)
  for (const reason of reasons) {
    assert.ok(reason)
    assert.doesNotMatch(reason, /°C|체감온도/)
  }
  const cold = getOutfitRecommendation({ temperature: -1, feelsLike: 16 })
  const hot = getOutfitRecommendation({ temperature: 31, feelsLike: 16 })
  const missing = getOutfitRecommendation({ temperature: null, feelsLike: 16 })
  assert.notEqual(cold.reason, hot.reason)
  assert.equal(missing.reason, '')
  assert.deepEqual(hot.outfits, cold.outfits)
  assert.deepEqual(missing.outfits, cold.outfits)
  assert.equal(getOutfitRecommendation({ temperature: 8, feelsLike: 8 }, { style: null }).reason, '')
})

test('adds rain, wind and dust tips independently, including boundaries and missing values', () => {
  const tips = (weather) => getOutfitRecommendation(weather).tips.map(({ text }) => text)
  const folding = '접이식 우산 챙기기'
  const large = '장우산 챙기기'
  const heavy = '폭우 주의, 외출 자제하기'
  const caution = '바람 강함'
  const wind = '매우 강한 바람 주의'
  const mask = '공기가 안좋으니 마스크 착용'
  assert.deepEqual(tips({ rainfall: '0', windSpeed: 2.49 }), [])
  assert.deepEqual(tips({ rainfall: '0', windSpeed: 2.5 }), [caution])
  assert.deepEqual(tips({ rainfall: '1mm 미만', windSpeed: 0 }), [])
  assert.deepEqual(tips({ rainfall: '1mm', windSpeed: 3 }), [folding, caution])
  assert.deepEqual(tips({ rainfall: '1mm', windSpeed: 6.49 }), [folding, caution])
  assert.deepEqual(tips({ rainfall: '1mm', windSpeed: 6.5 }), [folding, wind])
  assert.deepEqual(tips({ rainfall: '2.9mm', windSpeed: 7 }), [folding, wind])
  assert.deepEqual(tips({ rainfall: '3mm 미만' }), [folding])
  assert.deepEqual(tips({ rainfall: '3mm', windSpeed: null }), [large])
  assert.deepEqual(tips({ rainfall: '29.9mm' }), [large])
  assert.deepEqual(tips({ rainfall: '30~50mm', windSpeed: 8, pm10Grade: '나쁨' }), [heavy, wind, mask])
  assert.deepEqual(tips({ rainfall: null, windSpeed: 8 }), [wind])
  assert.deepEqual(tips({ pm10Grade: '나쁨' }), [mask])
  assert.deepEqual(tips({ pm10Grade: '매우 나쁨' }), [mask])
  assert.deepEqual(tips({ pm10Grade: '보통' }), [])
  assert.deepEqual(tips({ pm10Grade: '좋음' }), [])
  assert.deepEqual(tips({ rainfall: null, windSpeed: null, pm10Grade: null }), [])
  assert.deepEqual(getOutfitRecommendation({ feelsLike: null }).outfits, [])
})

const styleForPhoto = {
  daily: 'daily', work: 'work', comfy: 'relaxed', date: 'date', formal: 'formal', active: 'sport',
}

const photographed = photoCatalog.filter(({ sheet, slot }) => sheet !== null && slot !== null)
const byId = new Map(photoCatalog.map((photo) => [photo.id, photo]))
const groupOf = (photo) => photo.variantOf ?? photo.id

test('registers the 227 base photos and 727 color variants with fixed garments and colors', () => {
  assert.equal(photoCatalog.length, 954)
  assert.equal(new Set(photoCatalog.map(({ id }) => id)).size, photoCatalog.length)
  assert.equal(photographed.filter(({ variantOf }) => variantOf === null).length, 227)
  assert.equal(photographed.filter(({ variantOf }) => variantOf !== null).length, 727)
  assert.equal(new Set(photographed.map(({ sheet, slot }) => sheet + '-' + slot)).size, 954)
  assert.equal(photographed.filter(({ gender }) => gender === 'men').length, 10)
  assert.equal(photographed.filter(({ gender }) => gender === 'women').length, 184)
  assert.equal(photographed.filter(({ gender }) => gender === 'unisex').length, 760)

  for (const photo of photoCatalog) {
    assert.equal(photo.sheet === null, photo.slot === null, photo.id)
    if (photo.variantOf) {
      const base = byId.get(photo.variantOf)
      assert.equal(base?.variantOf, null, photo.id)
      for (const kind of ['outer', 'top', 'bottom']) {
        assert.equal(photo[kind]?.name, base[kind]?.name)
      }
    }
  }
  for (const photo of photographed) {
    assert.ok(existsSync(new URL('../src/assets/outfit-' + photo.sheet + '.webp', import.meta.url)), photo.id)
    assert.ok(photo.slot >= 0 && photo.slot < 6)
    assert.notEqual(photo.outer?.color, photo.top.color, photo.id)
    const feelsLike = ((photo.tempMin ?? 0) + (photo.tempMax ?? 31)) / 2
    for (const gender of photo.gender === 'unisex' ? ['men', 'women'] : [photo.gender]) {
      const style = styleForPhoto[photo.primary]
      const initial = getOutfitRecommendation({ feelsLike }, { style, gender }).outfits
      const replaced = initial.find(({ id }) => groupOf(byId.get(id)) === groupOf(photo)) ?? initial[0]
      let matching = initial.find(({ id }) => id === photo.id)
      for (let round = 0; round < photographed.length && !matching; round += 1) {
        const next = replaceOutfitRecommendation(feelsLike, style, gender, initial, round, replaced?.id)
        if (next?.id === photo.id) matching = next
      }
      assert.ok(matching, `${photo.id} is reachable for ${gender}`)
      for (const kind of ['outer', 'top', 'bottom']) {
        const piece = photo[kind]
        assert.deepEqual(matching.pieces[kind], piece ? [piece.name, piece.color] : undefined)
        if (piece) assert.ok(outfitColorValue(piece.color), piece.color)
      }
      assert.ok(photo.shoes.includes(matching.pieces.shoes[0]))
      assert.equal(matching.pieces.shoes[1], photo.shoeColor)
      assert.ok(outfitColorValue(photo.shoeColor), photo.shoeColor)
    }
  }
})

test('ranks primary photos before secondary photos and falls back within five degrees', () => {
  const temperatures = [...new Set(photographed.flatMap(({ tempMin, tempMax }) =>
    [tempMin, tempMax].filter((value) => value !== null),
  ))].flatMap((value) => [value - .1, value, value + .1]).concat([-20, 40])
  for (const gender of ['men', 'women']) {
    for (const style of Object.keys(styleForPhoto)) {
      for (const temperature of temperatures) {
        const eligible = photographed.filter((photo) => photo.gender === 'unisex' || photo.gender === gender)
        const inRange = eligible.filter((photo) => (photo.tempMin ?? -Infinity) <= temperature && temperature < (photo.tempMax ?? Infinity))
        const primary = inRange.filter((photo) => photo.primary === style)
        const pool = primary.length ? primary : inRange.filter((photo) => photo.secondary.includes(style))
        const { photos, canRefresh } = pickPhotos(temperature, style, gender, { round: 5 })
        assert.equal(new Set(photos.map(groupOf)).size, photos.length)
        if (pool.length) {
          assert.equal(photos.length, Math.min(3, new Set(pool.map(groupOf)).size))
          assert.ok(photos.every((photo) => pool.includes(photo)))
          const preferred = new Set(pool.filter((photo) => photo.gender === gender).map(groupOf))
          const preferredCount = Math.min(photos.length, preferred.size)
          assert.deepEqual(photos.map((photo) => photo.gender), [
            ...Array(preferredCount).fill(gender),
            ...Array(photos.length - preferredCount).fill('unisex'),
          ])
          assert.equal(canRefresh, pool.length > photos.length)
        } else {
          const gaps = eligible.filter((photo) => photo.primary === style).map((photo) =>
            Math.max(0, (photo.tempMin ?? -Infinity) - temperature, temperature - (photo.tempMax ?? Infinity)),
          )
          const nearest = Math.min(...gaps)
          assert.equal(photos.length, nearest <= 5 ? 1 : 0)
          assert.equal(canRefresh, false)
          if (photos.length) {
            const [photo] = photos
            assert.equal(photo.primary, style)
            assert.equal(Math.max(0, (photo.tempMin ?? -Infinity) - temperature, temperature - (photo.tempMax ?? Infinity)), nearest)
          }
        }
      }
    }
  }
})

test('prefers women’s outfits when selected and keeps unisex photos available for refresh', () => {
  const genders = (temp, style, gender) => getOutfitRecommendation({ feelsLike: temp }, { style, gender })
    .outfits.map(({ id }) => byId.get(id).gender)
  assert.deepEqual(genders(17, 'daily', 'women'), ['women', 'women'])
  assert.deepEqual(genders(17, 'daily', 'men'), ['unisex', 'unisex'])
  assert.deepEqual(genders(12, 'daily', 'women'), ['women', 'unisex'])
  assert.deepEqual(genders(17, 'relaxed', 'women'), ['unisex', 'unisex'])

  const { outfits, canRefresh, canRotate } = getOutfitRecommendation({ feelsLike: 17 }, { style: 'formal', gender: 'men' })
  assert.equal(canRefresh, true)
  assert.equal(canRotate, false)
  const replacement = replaceOutfitRecommendation(17, 'formal', 'men', outfits, 0, outfits[0].id)
  assert.equal(byId.get(replacement?.id)?.gender, 'unisex')
})

test('refreshes only from spare photos and keeps the selected photo names fixed', () => {
  const weather = { feelsLike: 14 }
  const results = getOutfitRecommendation(weather, { style: 'formal', gender: 'men' })
  const { outfits, canRefresh } = results
  assert.equal(outfits.length, 2)
  assert.equal(canRefresh, true)
  const next = getOutfitRecommendation(weather, { style: 'formal', gender: 'men', round: 1 })
  assert.ok(next.outfits.some(({ id }) => !outfits.some((outfit) => outfit.id === id)))
  const replacement = replaceOutfitRecommendation(14, 'formal', 'men', outfits, 1)
  assert.ok(replacement)
  assert.ok(!outfits.some(({ id }) => id === replacement.id))
  const photo = byId.get(replacement.id)
  assert.deepEqual(replacement.pieces.top, [photo.top.name, photo.top.color])

  // With all families visible, only the replaced card's own color variant is allowed.
  const allDaily = pickPhotos(12, 'daily', 'men', { count: photographed.length }).photos
  assert.ok(allDaily.some(({ id }) => id === 'cool-1'))
  assert.equal(replaceOutfitRecommendation(12, 'daily', 'men', allDaily, 1), undefined)
  const variant = replaceOutfitRecommendation(12, 'daily', 'men', allDaily, 1, 'cool-1')
  assert.ok(variant)
  const variantPhoto = byId.get(variant.id)
  assert.equal(variantPhoto.variantOf, 'cool-1')
  assert.deepEqual(variant.pieces.top, [variantPhoto.top.name, variantPhoto.top.color])
})
