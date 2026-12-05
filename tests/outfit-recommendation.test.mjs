import assert from 'node:assert/strict'
import test from 'node:test'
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
  const sensitivityOptions = ['less', 'normal', 'more']
  const selections = sensitivityOptions.map((sensitivity) => getOutfitRecommendation(weather, { sensitivity }).outfits[0].id)
  assert.equal(new Set(selections).size, 3)
  assert.ok(getOutfitRecommendation({ feelsLike: 28 }).outfits.every(({ pieces }) => !pieces.outer))
})

test('explains the selected style and temperature band without displaying the temperature number', () => {
  const styles = Object.keys(outfitStyles)
  const samples = [0, 8.139724647897264, 9, 14, 18, 21, 26, 30]
  const reasons = samples.map((feelsLike) => styles.map((style) => getOutfitRecommendation({ feelsLike }, { style }).reason))
  for (const sameTemperature of reasons) {
    assert.equal(new Set(sameTemperature).size, styles.length)
    for (const reason of sameTemperature) {
      assert.ok(reason)
      assert.doesNotMatch(reason, /[0-9°]|체감/)
    }
  }
  for (const index of styles.keys()) {
    assert.equal(new Set(reasons.map((row) => row[index])).size, samples.length)
  }
  assert.equal(getOutfitRecommendation({ feelsLike: 8.6 }).reason, getOutfitRecommendation({ feelsLike: 8.1 }).reason)
  assert.notEqual(getOutfitRecommendation({ feelsLike: 8.6 }).reason, getOutfitRecommendation({ feelsLike: 9 }).reason)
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
  assert.equal(getOutfitRecommendation({ feelsLike: 0 }).outfits.length, 3)
})

test('rotates three different outfits per style while keeping the supplied top and bottom palettes', () => {
  const approved = new Set([
    '회색/검정', '아이보리/베이지', '검정/브라운', '버건디/진청', '카키/검정', '흰색/차콜',
    '회색/흑청', '베이지/진청', '하늘색/브라운', '네이비/크림', '네이비/카키', '하늘색/베이지',
    '검정/인디고', '회색/크림', '네이비/아이보리', '흰색/검정',
    '회색/중청', '아이보리/중청', '아이보리/브라운', '버건디/중청', '오렌지/크림',
    '빨강/네이비', '하늘색/카키', '민트/진청', '라벤더/중청', '블루/흑청',
  ])
  const unique = new Set()
  for (const feelsLike of [0, 7, 10, 14, 18, 21, 26, 30]) {
    for (const style of Object.keys(outfitStyles)) {
      let previous = []
      for (let round = 0; round < 48; round += 1) {
        const { outfits } = getOutfitRecommendation({ feelsLike }, { style, round })
        const current = outfits.map(({ pieces }) => JSON.stringify(pieces))
        assert.equal(new Set(current).size, 3)
        assert.ok(current.every((outfit) => !previous.includes(outfit)))
        previous = current
        for (const { pieces, styles } of outfits) {
          assert.ok(styles.includes(style))
          assert.ok(approved.has(`${pieces.top[1]}/${pieces.bottom[1]}`))
          for (const [name] of Object.values(pieces)) assert.ok(name.length <= 8, name)
        }
        for (const outfit of current) unique.add(outfit)
      }
    }
  }
  assert.ok(unique.size > 1000, `Observed ${unique.size} different outfits`)
})

test('replaces a selected card with a new photo and a compatible outfit without repeating another card', () => {
  const photo = ({ sheet, slot }) => `${sheet}-${slot}`
  for (const feelsLike of [0, 7, 10, 14, 18, 21, 26, 30]) {
    for (const style of Object.keys(outfitStyles)) {
      const { outfits } = getOutfitRecommendation({ feelsLike }, { style })
      for (let round = 0; round < 24; round += 1) {
        const index = round % outfits.length
        const replacement = replaceOutfitRecommendation(feelsLike, style, outfits, index, round)
        assert.ok(replacement.styles.includes(style))
        assert.notEqual(photo(replacement), photo(outfits[index]))
        assert.ok(outfits.every(({ pieces }) => JSON.stringify(pieces) !== JSON.stringify(replacement.pieces)))
        if (feelsLike >= 23) assert.equal(replacement.pieces.outer, undefined)
        outfits[index] = replacement
      }
    }
  }
})

test('applies photo references in their temperature bands and style categories', () => {
  const photos = (feelsLike, style) => Array.from({ length: 60 }, (_, round) =>
    getOutfitRecommendation({ feelsLike }, { style, round }).outfits).flat()

  assert.ok(photos(10, 'date').some(({ pieces }) => pieces.outer?.[0] === '스웨이드 재킷' && pieces.bottom[1] === '중청'))
  assert.ok(photos(20, 'relaxed').some(({ pieces }) => pieces.top[0] === '체크 셔츠' && pieces.bottom[0] === '벌룬 팬츠'))
  assert.ok(photos(14, 'date').some(({ pieces }) => pieces.top[1] === '라벤더' && pieces.bottom[1] === '중청'))
  assert.ok(photos(29, 'date').every(({ pieces, sheet }) => !pieces.outer && !['reference', 'color'].includes(sheet)))
})
