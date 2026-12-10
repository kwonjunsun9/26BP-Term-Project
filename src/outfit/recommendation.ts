import type { DustReading } from '../weather'
import { pickPhotos } from './outfit-photo-catalog.ts'
import type { Gender, ReadyPhoto, StyleKey } from './outfit-photo-catalog.ts'

export const outfitStyles = {
  daily: '데일리룩',
  work: '출근룩',
  relaxed: '편한룩',
  date: '데이트룩',
  formal: '포멀룩',
  sport: '운동룩',
} as const

export type OutfitStyle = keyof typeof outfitStyles
export type OutfitTab = OutfitStyle | 'favorites'

export const pieceLabels = { outer: '아우터', top: '상의', bottom: '하의', shoes: '신발' } as const
export type PieceKind = keyof typeof pieceLabels
export const pieceKinds = Object.keys(pieceLabels) as PieceKind[]
export type Piece = readonly [name: string, color: string]
export type Pieces = Partial<Record<PieceKind, Piece>>

export type RecommendedOutfit = {
  id: string
  styles: readonly OutfitStyle[]
  pieces: Pieces
  sheet: string
  slot: number
}

const limits = {
  foldingUmbrella: 1, largeUmbrella: 3, avoidOutdoors: 30, wind: 3, strongWind: 7,
}

type TemperatureGuide = {
  below: number
  outingTips: readonly [calm: string, windy: string]
  reasons: Record<OutfitStyle, string>
}

const guides: readonly TemperatureGuide[] = [
  {
    below: 0,
    outingTips: [
      '영하의 날씨라 많이 추워요. 두꺼운 외투와 목도리를 챙겨가세요.',
      '영하의 날씨에 바람까지 불어 더 춥게 느껴져요. 두꺼운 외투랑 목도리,핫팩까지 챙기세요.',
    ],
    reasons: {
      daily: '니트와 데님에 패딩이나 코트를 더해, 영하에도 평소처럼 입기 좋은 차림을 골랐어요.',
      work: '출근길에 걸칠 코트나 패딩을 고르고, 안에는 셔츠나 터틀넥에 슬랙스를 맞췄어요.',
      relaxed: '패딩 안에 후드티나 맨투맨을 입고, 조거 팬츠나 운동복 바지로 편하게 맞췄어요.',
      date: '코트나 무스탕에 니트와 데님을 맞추거나, 스커트나 니트 원피스를 골랐어요. 실내에서도 약속에 어울리는 차림이에요.',
      formal: '코트 안에 수트나 블라우스와 슬랙스를 맞췄어요. 단정한 니트 원피스도 격식 있는 자리에 잘 어울려요.',
      sport: '야외에는 패딩이나 플리스를 더하고, 실내에는 운동 상의와 레깅스처럼 움직임이 편한 조합이 어울려요.',
    },
  },
  {
    below: 5,
    outingTips: [
      '기온이 낮아 추워요. 패딩이나 두꺼운 코트를 입으세요.',
      '기온이 낮고 바람도 불어 더 추워요. 도톰한 니트와 패딩으로 찬 바람에 대비하세요.',
    ],
    reasons: {
      daily: '니트와 데님에 패딩이나 무스탕처럼 도톰한 겉옷을 맞췄어요. 추운 날 평소 차림에 따뜻함을 더하기 좋아요.',
      work: '니트나 블라우스에 슬랙스를 맞추고, 추운 출근길에 걸칠 코트나 패딩을 골랐어요.',
      relaxed: '후드티나 맨투맨에 조거 팬츠나 여유 있는 바지를 맞췄어요. 바깥에 나갈 땐 패딩을 걸치기 좋아요.',
      date: '니트와 데님, 스커트나 니트 원피스처럼 코트를 벗어도 자연스러운 차림을 골랐어요.',
      formal: '코트를 걸치기 좋은 수트와 단정한 원피스 차림을 골라, 추운 날에도 격식을 갖추기 좋아요.',
      sport: '야외에서는 플리스나 패딩을 더하고, 실내에서는 레깅스나 조거 팬츠 차림으로 움직이기 좋아요.',
    },
  },
  {
    below: 9,
    outingTips: [
      '날씨가 쌀쌀해요. 슬슬 패딩을 꺼내야 할지도 몰라요.',
      '쌀쌀하고 바람이 조금 불어요. 바람을 막아줄 외투를 입고 가세요.',
    ],
    reasons: {
      daily: '니트와 데님에 무스탕이나 울 재킷을 맞춰 쌀쌀한 날 평소 차림에 보온을 더했어요.',
      work: '코트 속에 셔츠나 니트를 입고 슬랙스를 맞췄어요. 출근길과 사무실에서 모두 단정해요.',
      relaxed: '후드티나 맨투맨에 편한 바지를 맞춰, 쌀쌀할 때 플리스나 패딩을 걸치기 좋아요.',
      date: '코트나 울 재킷에 니트와 데님을 맞추고, 원피스나 스커트로 차려입은 조합도 골랐어요.',
      formal: '롱코트에 수트를 맞추거나 단정한 니트 원피스를 골라 쌀쌀한 날의 격식 있는 자리에 어울려요.',
      sport: '조거 팬츠나 레깅스처럼 움직이기 편한 하의를 골랐어요. 야외에서는 바람막이나 경량 패딩을 더해 보세요.',
    },
  },
  {
    below: 12,
    outingTips: [
      '날씨가 조금 서늘해요. 가볍게 입고 벗을 자켓을 챙겨가세요.',
      '서늘하고 바람도 불어요. 바람을 막아 줄 재킷을 챙기세요.',
    ],
    reasons: {
      daily: '니트와 데님에 울 재킷이나 점퍼를 맞춰 서늘한 날에도 편하게 외출할 수 있어요.',
      work: '코트나 블레이저 안에 셔츠나 니트를 입고 슬랙스나 단정한 스커트로 맞췄어요.',
      relaxed: '후드티나 맨투맨에 편한 바지를 맞췄어요. 서늘할 때 플리스나 퀼팅 재킷을 걸치기 좋아요.',
      date: '재킷이나 코트에 니트와 데님을 맞추거나, 블라우스와 스커트를 골라 서늘한 날의 약속에 어울려요.',
      formal: '수트나 블레이저로 단정함을 살리고, 코트를 더하기 좋은 원피스도 골랐어요.',
      sport: '레깅스나 트레이닝 팬츠로 움직임을 편하게 하고, 바깥에서는 바람막이를 겹쳐 입기 좋아요.',
    },
  },
  {
    below: 17,
    outingTips: [
      '날씨가 선선해요. 얇은 긴팔과 함께 겉옷을 가볍게 걸쳐 보세요.',
      '선선한 날씨와 바람이 불어요. 긴팔 위에 바람막이나 가벼운 재킷을 걸쳐 볼까요?',
    ],
    reasons: {
      daily: '니트나 티셔츠에 워크 재킷 또는 가디건을 걸치면 선선한 바깥과 실내를 오가기 편해요.',
      work: '셔츠에 치노 팬츠나 슬랙스를 맞추고, 출근길에 걸칠 블레이저나 트렌치코트를 골랐어요.',
      relaxed: '맨투맨이나 티셔츠에 편한 바지를 맞췄어요. 산책할 때 바람막이나 집업을 걸치기 좋아요.',
      date: '울 재킷이나 가디건 안에 니트나 블라우스를 맞춰, 실내에서 겉옷을 벗어도 자연스럽게 어울려요.',
      formal: '수트나 블레이저에 셔츠·니트·블라우스를 맞춰 선선한 날에도 단정하게 입기 좋아요.',
      sport: '운동량에 맞춰 반팔이나 긴팔 상의를 고르고, 밖에서는 바람막이를 걸쳐 체온을 조절하기 좋아요.',
    },
  },
  {
    below: 20,
    outingTips: [
      '활동하기 좋은 포근한 날씨예요. 이런 날씨에 피크닉 어때요?',
      '포근한 날씨지만 바람이 조금 불어요. 얇은 겉옷 하나 있으면 좋을거 같아요.',
    ],
    reasons: {
      daily: '줄무늬 티셔츠나 니트에 데님을 맞췄어요. 서늘하면 워크 재킷이나 가디건을 걸쳐 보세요.',
      work: '셔츠나 블라우스에 슬랙스, 치노 팬츠 또는 스커트를 맞춰 편하게 이동하고 단정하게 입기 좋아요.',
      relaxed: '티셔츠나 맨투맨에 움직임이 편한 바지를 맞췄어요. 서늘하면 집업을 더하기 좋아요.',
      date: '니트에 재킷을 걸치거나, 블라우스나 원피스에 가디건을 더해 약속에 어울리는 코디를 골랐어요.',
      formal: '수트나 블레이저에 셔츠·니트·블라우스를 맞춰 약속이나 모임에 단정하게 입기 좋아요.',
      sport: '민소매부터 운동용 긴팔까지 활동에 맞춰 입기 좋은 상의를 골랐어요. 하의는 움직이기 편한 바지나 쇼츠를 맞췄어요.',
    },
  },
  {
    below: 23,
    outingTips: [
      '날씨가 따뜻해요. 더위를 많이 타면 반팔을 입어도 좋을거 같아요.',
      '따뜻하지만 바람이 불면 조금 서늘할 수 있어요. 얇은 긴팔이나 셔츠 한 장이면 충분해요.',
    ],
    reasons: {
      daily: '티셔츠나 셔츠에 데님이나 스커트를 맞췄어요. 실내가 서늘하면 가디건을 더하기 좋아요.',
      work: '셔츠나 반팔 니트에 슬랙스 또는 스커트를 맞춰, 포근한 날에도 단정하게 입기 좋아요.',
      relaxed: '맨투맨이나 티셔츠에 트레이닝 팬츠나 여유 있는 바지를 맞춰 포근한 날 가볍게 나가기 좋아요.',
      date: '가디건을 걸치기 좋은 원피스와 셔츠에 슬랙스를 맞춘 차림처럼 포근한 날의 약속에 어울리는 코디를 골랐어요.',
      formal: '셔츠와 수트, 블라우스와 단정한 하의처럼 격식 있는 차림을 골랐어요.',
      sport: '반팔이나 민소매를 러닝 쇼츠 또는 조거 팬츠와 맞춰 운동할 때 움직이기 편해요.',
    },
  },
  {
    below: 28,
    outingTips: [
      '조금 더워요. 우리나라는 사계절이 없는걸까요?',
      '조금 덥지만 바람이 불어 한결 나아요. 반팔에 얇은 셔츠를 걸쳐도 좋아요.',
    ],
    reasons: {
      daily: '반팔 티셔츠나 셔츠에 데님 또는 가벼운 바지를 맞춰 조금 더운 날 편하게 입기 좋아요.',
      work: '셔츠나 반팔 블라우스, 폴로 니트에 슬랙스나 스커트를 맞춰 출근 차림을 단정하게 골랐어요.',
      relaxed: '반팔 티셔츠에 편한 바지나 트레이닝 쇼츠를 맞춰, 조금 더운 날 걷기 좋은 조합을 골랐어요.',
      date: '셔츠에 여유 있는 바지를 맞추거나 원피스와 스커트 차림을 골라, 조금 더운 날의 약속에 어울려요.',
      formal: '수트나 블라우스와 슬랙스, 또는 단정한 원피스로 자리의 격식에 맞춰 입기 좋아요.',
      sport: '민소매나 반팔, 운동용 긴팔을 활동에 맞춰 골라 입기 좋아요. 쇼츠나 레깅스로 움직임을 편하게 했어요.',
    },
  },
  {
    below: 31,
    outingTips: [
      '너무 더워요. 반팔, 반바지, 에어컨 없이는 살 수 없을거같아요.',
      '바람이 불어 조금 낫지만 여전히 더워요. 얇은 반팔과 가벼운 하의를 입으세요.',
    ],
    reasons: {
      daily: '반팔 티셔츠나 셔츠에 반바지, 7부 팬츠 또는 데님을 맞춰 더운 날의 일상복을 골랐어요.',
      work: '셔츠나 반팔 블라우스에 슬랙스 또는 스커트를 맞춰, 더운 출근길에도 단정하게 입기 좋아요.',
      relaxed: '반팔 티셔츠에 쇼츠나 여유 있는 긴바지를 맞춰 더운 날 편하게 돌아다니기 좋아요.',
      date: '반팔 셔츠나 니트에 여유 있는 바지를 맞추거나, 원피스와 스커트로 가볍게 차려입기 좋아요.',
      formal: '수트부터 반팔 블라우스와 슬랙스, 단정한 원피스까지 자리의 격식에 맞춰 골랐어요.',
      sport: '민소매나 운동용 상의에 러닝 쇼츠나 레깅스를 맞춰, 더운 날에도 움직이기 편한 조합을 골랐어요.',
    },
  },
  {
    below: Infinity,
    outingTips: [
      '매우 더워요. 한낮 외출은 피하고 물을 자주 마시세요.',
      '매우 더워요. 바람이 불어도 더위가 쉽게 가시지 않으니 한낮 외출은 피하세요.',
    ],
    reasons: {
      daily: '겉옷 없이 반팔이나 민소매에 반바지, 7부 팬츠 또는 데님을 맞춰 입기 좋아요.',
      work: '셔츠나 반팔 블라우스에 슬랙스 또는 미디 스커트를 맞춰 무더운 날에도 단정한 출근 차림을 골랐어요.',
      relaxed: '반팔 티셔츠에 쇼츠나 여유 있는 운동 바지를 맞춰, 무더운 날 가볍게 나가기 좋아요.',
      date: '반팔 셔츠에 여유 있는 바지를 맞추거나 원피스와 스커트 차림을 골라, 무더운 날의 약속에 어울려요.',
      formal: '무더운 날 격식 있는 자리에도 맞춰 입을 수 있도록 수트, 반팔 블라우스와 슬랙스, 단정한 원피스를 골랐어요.',
      sport: '민소매나 운동용 상의를 쇼츠·조거 팬츠·레깅스에 맞췄어요. 한낮에는 실내에서 운동하기 좋아요.',
    },
  },
]

function temperatureGuide(temperature: number | null | undefined) {
  if (temperature == null || !Number.isFinite(temperature)) return
  return guides.find(({ below }) => temperature < below)
}

/** 화면에는 풍속을 반올림해서 보여 주므로, 바람 판단도 같은 숫자로 합니다(2.6 → "3 m/s"면 바람 팁). */
function shownWindSpeed(windSpeed: number | null | undefined) {
  return windSpeed != null && Number.isFinite(windSpeed) ? Math.round(windSpeed) : null
}

export function getWeatherOutingTip({ temperature, windSpeed }: Pick<RecommendationWeather, 'temperature' | 'windSpeed'>) {
  const speed = shownWindSpeed(windSpeed)
  const windy = speed != null && speed >= limits.wind
  return temperatureGuide(temperature)?.outingTips[windy ? 1 : 0] ?? '현재 기온을 확인할 수 없습니다. 외출 전에 날씨를 확인해 주세요.'
}

type RecommendationWeather = {
  temperature?: number | null
  feelsLike?: number | null
  windSpeed?: number | null
  pm10Grade?: DustReading['grade']
  rainfall?: string | number | null
}

type RecommendationSettings = { style: OutfitStyle | null; gender: Gender; round: number }
export type OutingTip = { kind: 'rain' | 'wind' | 'dust'; text: string }
type Recommendation = { outfits: RecommendedOutfit[]; reason: string; tips: OutingTip[]; canRefresh: boolean; canRotate: boolean }
type Recommender = (weather: RecommendationWeather, settings: RecommendationSettings) => Recommendation

const catalogStyles: Record<OutfitStyle, StyleKey> = {
  daily: 'daily', work: 'work', relaxed: 'comfy', date: 'date', formal: 'formal', sport: 'active',
}

function buildOutfit(photo: ReadyPhoto, style: OutfitStyle, round: number): RecommendedOutfit {
  const pieces: Pieces = { top: [photo.top.name, photo.top.color] }
  if (photo.outer) pieces.outer = [photo.outer.name, photo.outer.color]
  if (photo.bottom) pieces.bottom = [photo.bottom.name, photo.bottom.color]
  if (photo.shoes.length) pieces.shoes = [photo.shoes[round % photo.shoes.length], photo.shoeColor]
  return { id: photo.id, styles: [style], pieces, sheet: photo.sheet, slot: photo.slot }
}

function baseOutfits({ temperature, feelsLike }: RecommendationWeather, { style, gender, round }: RecommendationSettings): Recommendation {
  if (feelsLike == null || !Number.isFinite(feelsLike) || style === null) {
    return { outfits: [], reason: '', tips: [], canRefresh: false, canRotate: false }
  }

  const { photos, canRefresh, canRotate } = pickPhotos(feelsLike, catalogStyles[style], gender, { count: 2, round })
  return {
    outfits: photos.map((photo, index) => buildOutfit(photo, style, round + index)),
    reason: photos.length ? temperatureGuide(temperature)?.reasons[style] ?? '' : '',
    tips: [],
    canRefresh,
    canRotate,
  }
}

function withRainTip(next: Recommender): Recommender {
  return (weather, settings) => {
    const recommendation = next(weather, settings)
    const rain = String(weather.rainfall ?? '').trim().match(/^(\d+(?:\.\d+)?)(?:\s*~\s*(\d+(?:\.\d+)?))?(?:\s*mm)?(?:\s*(미만|이상))?$/)
    if (!rain) return recommendation
    const [, lower, upper, qualifier] = rain
    const amount = Number(upper ?? lower)
    const reaches = (threshold: number) => amount > threshold || (amount === threshold && qualifier !== '미만')

    if (reaches(limits.avoidOutdoors)) recommendation.tips.push({ kind: 'rain', text: '폭우 주의, 외출 자제하기' })
    else if (reaches(limits.largeUmbrella)) recommendation.tips.push({ kind: 'rain', text: '장우산 챙기기' })
    else if (reaches(limits.foldingUmbrella)) recommendation.tips.push({ kind: 'rain', text: '접이식 우산 챙기기' })
    return recommendation
  }
}

function withWindTip(next: Recommender): Recommender {
  return (weather, settings) => {
    const recommendation = next(weather, settings)
    const windSpeed = shownWindSpeed(weather.windSpeed)
    if (windSpeed == null || windSpeed < limits.wind) return recommendation
    const text = windSpeed >= limits.strongWind ? '매우 강한 바람 주의' : '바람 강함'
    recommendation.tips.push({ kind: 'wind', text })
    return recommendation
  }
}

function withDustTip(next: Recommender): Recommender {
  return (weather, settings) => {
    const recommendation = next(weather, settings)
    const { pm10Grade } = weather
    if (pm10Grade === '나쁨' || pm10Grade === '매우 나쁨') {
      recommendation.tips.push({ kind: 'dust', text: '공기가 안좋으니 마스크 착용' })
    }
    return recommendation
  }
}

const recommend = withDustTip(withWindTip(withRainTip(baseOutfits)))

export function getOutfitRecommendation(
  weather: RecommendationWeather,
  { style = 'daily', gender = 'men', round = 0 }: Partial<RecommendationSettings> = {},
): Recommendation {
  return recommend(weather, { style, gender, round })
}

export function replaceOutfitRecommendation(
  feelsLike: number,
  style: OutfitStyle,
  gender: Gender,
  outfits: readonly RecommendedOutfit[],
  round: number,
  replaceId?: string,
) {
  const { photos: [photo] } = pickPhotos(feelsLike, catalogStyles[style], gender, {
    count: 1,
    exclude: outfits.map(({ id }) => id),
    replaceId,
    round,
  })
  return photo ? buildOutfit(photo, style, round) : undefined
}
