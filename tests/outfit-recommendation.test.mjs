import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { photoCatalog, pickPhotos } from '../src/outfit/outfit-photo-catalog.ts'
import { outfitColorValue } from '../src/outfit/outfitColors.ts'
import { getOutfitRecommendation, outfitStyles, replaceOutfitRecommendation } from '../src/outfit/recommendation.ts'

test('uses every temperature boundary and changes clothes when cold sensitivity changes', () => {
  const ranges = [
    [4.9, /패딩/], [5, /도톰한 겉옷/], [9, /트렌치코트/], [12, /셔츠나 티셔츠/],
    [17, /가볍게 겹쳐/], [20, /긴팔/], [23, /반팔/], [28, /민소매/],
  ]
  for (const [feelsLike, reason] of ranges) {
    assert.match(getOutfitRecommendation({ feelsLike }).reason, reason)
  }

  const weather = { feelsLike: 9 }
  assert.deepEqual(getOutfitRecommendation(weather, { sensitivity: 'less' }), getOutfitRecommendation({ feelsLike: 12 }))
  assert.deepEqual(getOutfitRecommendation(weather, { sensitivity: 'more' }), getOutfitRecommendation({ feelsLike: 6 }))
})

test('uses the existing style explanation and shows no temperature prefix', () => {
  const styles = Object.keys(outfitStyles)
  const reasons = styles.map((style) => getOutfitRecommendation({ feelsLike: 14.139724647897264 }, { style }).reason)
  assert.equal(new Set(reasons).size, styles.length)
  for (const reason of reasons) {
    assert.ok(reason)
    assert.doesNotMatch(reason, /[0-9°]|체감/)
  }
  assert.equal(getOutfitRecommendation({ feelsLike: 8 }, { style: null }).reason, '')
})

test('adds rain, wind and dust tips independently, including boundaries and missing values', () => {
  const tips = (weather) => getOutfitRecommendation(weather).tips.map(({ text }) => text)
  const folding = '접이식 우산 챙기기'
  const large = '대형 우산 챙기기'
  const heavy = '비가 매우 강하니 외출을 자제해 주세요.'
  const caution = '강풍주의'
  const wind = '바람이 매우 강함'
  const mask = '마스크 착용하기'
  assert.deepEqual(tips({ rainfall: '0', windSpeed: 3.9 }), [])
  assert.deepEqual(tips({ rainfall: '1mm 미만', windSpeed: 0 }), [])
  assert.deepEqual(tips({ rainfall: '1mm', windSpeed: 4 }), [folding, caution])
  assert.deepEqual(tips({ rainfall: '1mm', windSpeed: 7.9 }), [folding, caution])
  assert.deepEqual(tips({ rainfall: '2.9mm', windSpeed: 8 }), [folding, wind])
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

test('registers the 222 reviewed photos with fixed garments and colors', () => {
  assert.equal(photoCatalog.length, 222)
  assert.equal(new Set(photoCatalog.map(({ id }) => id)).size, photoCatalog.length)
  assert.equal(new Set(photoCatalog.map(({ sheet, slot }) => sheet + '-' + slot)).size, photoCatalog.length)
  assert.equal(photoCatalog.filter(({ gender }) => gender === 'women').length, 88)
  assert.equal(photoCatalog.filter(({ gender }) => gender === 'unisex').length, 44)

  for (const photo of photoCatalog) {
    assert.ok(existsSync(new URL('../src/assets/outfit-' + photo.sheet + '.webp', import.meta.url)), photo.id)
    assert.ok(photo.slot >= 0 && photo.slot < 6)
    assert.notEqual(photo.outer?.color, photo.top.color, photo.id)
    const feelsLike = ((photo.tempMin ?? 0) + (photo.tempMax ?? 31)) / 2
    for (const gender of photo.gender === 'unisex' ? ['men', 'women'] : [photo.gender]) {
      let matching
      for (let round = 0; round < photoCatalog.length && !matching; round += 1) {
        matching = getOutfitRecommendation({ feelsLike }, { style: styleForPhoto[photo.primary], gender, round }).outfits
          .find(({ id }) => id === photo.id)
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
  const temperatures = [...new Set(photoCatalog.flatMap(({ tempMin, tempMax }) =>
    [tempMin, tempMax].filter((value) => value !== null),
  ))].flatMap((value) => [value - .1, value, value + .1]).concat([-20, 40])
  for (const gender of ['men', 'women']) {
    for (const style of Object.keys(styleForPhoto)) {
      for (const temperature of temperatures) {
        const eligible = photoCatalog.filter((photo) => photo.gender === 'unisex' || photo.gender === gender)
        const inRange = eligible.filter((photo) => (photo.tempMin ?? -Infinity) <= temperature && temperature < (photo.tempMax ?? Infinity))
        const primary = inRange.filter((photo) => photo.primary === style)
        const pool = primary.length ? primary : inRange.filter((photo) => photo.secondary.includes(style))
        const { photos, canRefresh } = pickPhotos(temperature, style, gender)
        assert.equal(new Set(photos.map(({ id }) => id)).size, photos.length)
        if (pool.length) {
          assert.equal(photos.length, Math.min(3, pool.length))
          assert.ok(photos.every((photo) => pool.includes(photo)))
          assert.equal(canRefresh, pool.length > 3)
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

test('refreshes only from spare photos and keeps the selected photo names fixed', () => {
  const weather = { feelsLike: 14 }
  const results = getOutfitRecommendation(weather, { style: 'formal', gender: 'men' })
  const { outfits, canRefresh } = results
  assert.equal(outfits.length, 3)
  assert.equal(canRefresh, true)
  const next = getOutfitRecommendation(weather, { style: 'formal', gender: 'men', round: 1 })
  assert.ok(next.outfits.some(({ id }) => !outfits.some((outfit) => outfit.id === id)))
  const replacement = replaceOutfitRecommendation(14, 'formal', 'men', outfits, 1)
  assert.ok(replacement)
  assert.ok(!outfits.some(({ id }) => id === replacement.id))
  const photo = photoCatalog.find(({ id }) => id === replacement.id)
  assert.deepEqual(replacement.pieces.top, [photo.top.name, photo.top.color])

  const summerDate = getOutfitRecommendation({ feelsLike: 28 }, { style: 'date', gender: 'men' })
  assert.equal(summerDate.outfits.length, 3)
  assert.equal(summerDate.canRefresh, false)
  assert.equal(replaceOutfitRecommendation(28, 'date', 'men', summerDate.outfits, 1), undefined)
})
