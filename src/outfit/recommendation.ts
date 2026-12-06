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

type ColdSensitivity = 'less' | 'normal' | 'more'
export type RecommendedOutfit = {
  id: string
  styles: readonly OutfitStyle[]
  pieces: Pieces
  sheet: string
  slot: number
}

const limits = {
  foldingUmbrella: 1, largeUmbrella: 3, avoidOutdoors: 30, strongWind: 8,
}

const temperatureStrategies: Record<ColdSensitivity, (temperature: number) => number> = {
  less: (temperature) => temperature + 3,
  normal: (temperature) => temperature,
  more: (temperature) => temperature - 3,
}

type TemperatureGuide = {
  below: number
  reasons: Record<OutfitStyle, string>
}

const guides: readonly TemperatureGuide[] = [
  {
    below: 5,
    reasons: {
      daily: '추운 날에도 평소처럼 입기 쉽도록 니트와 긴바지에 패딩처럼 두꺼운 겉옷을 더했어요.',
      work: '추운 출퇴근길엔 도톰한 코트로 보온을 챙기고, 실내에선 셔츠나 니트로 단정하게 입을 수 있어요.',
      relaxed: '바깥 공기가 차가워서 포근한 이너와 보온이 되는 겉옷을 편하게 겹쳐 입는 조합을 골랐어요.',
      date: '야외에서 추위를 막아 줄 두꺼운 겉옷을 고르고, 실내에서도 어울리도록 상의와 바지 색을 맞췄어요.',
      formal: '격식 있는 자리에 가는 길에도 따뜻하도록 긴 코트와 도톰한 슬랙스로 단정하게 맞췄어요.',
      sport: '운동 전후에 몸이 식기 쉬운 날이라 따뜻한 겉옷과 보온 이너를 겹쳐 입게 골랐어요.',
    },
  },
  {
    below: 9,
    reasons: {
      daily: '쌀쌀한 날이라 평소 자주 입는 상의에 도톰한 겉옷과 긴바지를 더해 보온을 챙겼어요.',
      work: '쌀쌀한 출근길에는 따뜻한 겉옷을 걸치고, 사무실에선 단정한 상의와 긴바지 차림으로 입기 좋아요.',
      relaxed: '가벼운 외출에도 서늘할 수 있어서 포근한 상의에 편하게 걸칠 수 있는 겉옷을 골랐어요.',
      date: '쌀쌀한 야외에선 도톰한 겉옷으로 보온을 챙기고, 실내에선 상의의 색이나 질감이 포인트가 돼요.',
      formal: '쌀쌀한 이동길을 고려해 울 코트나 도톰한 재킷을 고르고, 슬랙스로 격식을 갖췄어요.',
      sport: '운동을 시작할 때 몸이 식기 쉬운 날이라 움직이기 좋은 긴팔에 바람을 막아 줄 겉옷을 더했어요.',
    },
  },
  {
    below: 12,
    reasons: {
      daily: '선선한 바깥에서 벗고 입기 쉽도록 긴팔과 긴바지에 재킷이나 트렌치코트를 골랐어요.',
      work: '출근길의 서늘함은 재킷으로 막고, 셔츠나 니트에 단정한 바지를 맞추면 실내에서도 입기 좋아요.',
      relaxed: '선선한 날 산책하기 좋도록 편한 긴팔과 바지에 가볍게 여닫을 수 있는 겉옷을 골랐어요.',
      date: '선선한 야외와 실내 약속에 모두 어울리도록 재킷을 걸치고 상의와 바지의 질감을 맞췄어요.',
      formal: '서늘한 날에도 격식 있는 차림을 갖추도록 재킷이나 코트에 단정한 긴바지를 골랐어요.',
      sport: '선선한 날 운동을 시작할 때는 가벼운 겉옷을 걸치고, 몸에 열이 나면 벗기 쉽게 골랐어요.',
    },
  },
  {
    below: 17,
    reasons: {
      daily: '선선한 날에는 셔츠나 티셔츠에 재킷을 걸치면 바깥과 실내를 오가며 조절하기 쉬워요.',
      work: '출근길에 걸치기 좋은 재킷을 고르고 셔츠나 니트를 더해 실내에서도 단정하게 입을 수 있어요.',
      relaxed: '산책하다 서늘해질 때 걸치기 좋은 겉옷에 움직임이 편한 바지를 골랐어요.',
      date: '겉옷을 벗기 쉬운 날이라 상의와 바지의 색을 맞춰 재킷을 벗고도 자연스럽게 어울리도록 골랐어요.',
      formal: '적당히 선선해서 단정한 재킷과 긴바지로 격식을 갖추면서 두께를 조절하기 좋아요.',
      sport: '운동 중에는 금방 열이 나는 날이라 기능성 상의 위에 벗기 편한 겉옷을 고랐어요.',
    },
  },
  {
    below: 20,
    reasons: {
      daily: '가볍게 겹쳐 입기 좋은 날이라 긴팔과 편한 긴바지를 고르고, 바깥에서 걸칠 겉옷을 더했어요.',
      work: '이동 중에는 가벼운 재킷을 걸치고, 사무실에서는 긴팔 상의와 단정한 바지로 입기 좋아요.',
      relaxed: '바깥에 잠깐 나가기 좋은 날이라 편한 긴팔과 여유 있는 바지로 움직임을 편하게 했어요.',
      date: '실내외를 오가는 약속에 맞춰 겹쳐 입기 쉬운 상의와 색이 어울리는 긴바지를 골랐어요.',
      formal: '가벼운 겉옷으로도 충분한 날이라 얇은 재킷과 슬랙스로 갖춰 입기 좋아요.',
      sport: '몸이 금방 더워질 수 있어 땀을 관리하기 좋은 상의와 가볍게 걸칠 겉옷을 골랐어요.',
    },
  },
  {
    below: 23,
    reasons: {
      daily: '포근한 날이라 가벼운 긴팔과 긴바지를 중심으로, 실내에서 서늘할 때도 입기 쉽게 골랐어요.',
      work: '포근한 날에 이동하기 편하도록 가벼운 셔츠와 슬랙스를 중심으로 단정하게 맞췄어요.',
      relaxed: '두껍게 입을 필요가 적어서 긴팔 상의와 여유 있는 바지만으로도 편하게 나가기 좋아요.',
      date: '포근한 날의 약속에 맞춰 오래 입어도 편하고 색 조합이 자연스러운 코디를 골랐어요.',
      formal: '포근한 날에도 격식을 살리도록 가벼운 소재와 단정한 실루엣의 코디를 골랐어요.',
      sport: '운동하면 열이 오르기 쉬워 땀을 흡수하고 말리기 좋은 상의와 가벼운 하의를 골랐어요.',
    },
  },
  {
    below: 28,
    reasons: {
      daily: '따뜻한 날 편하게 입도록 반팔이나 얇은 셔츠에 가벼운 바지를 골랐어요.',
      work: '출근길에 더위를 덜 느끼도록 통기성 좋은 상의와 가벼운 슬랙스로 단정하게 맞췄어요.',
      relaxed: '따뜻한 날 오래 걸어도 편하도록 얇은 상의와 가벼운 바지를 골랐어요.',
      date: '따뜻한 날의 약속에 맞춰 시원하게 입을 수 있는 옷과 잘 어울리는 색을 골랐어요.',
      formal: '따뜻한 날에도 격식 있는 자리에 편하게 입을 수 있도록 소재가 가벼운 코디를 골랐어요.',
      sport: '운동할 때 열과 땀이 많아지기 쉬워 통기성 좋은 반팔과 가벼운 운동 하의를 골랐어요.',
    },
  },
  {
    below: Infinity,
    reasons: {
      daily: '더운 날 공기가 잘 통하도록 민소매나 반팔에 반바지 또는 얇은 긴바지를 골랐어요.',
      work: '더운 출퇴근길에도 시원하고 단정하게 입도록 린넨처럼 가벼운 상의와 여름 슬랙스를 골랐어요.',
      relaxed: '더운 날 편하게 다닐 수 있도록 바람이 잘 통하는 상의와 가볍고 여유 있는 바지를 골랐어요.',
      date: '더운 날 오래 걸어도 답답하지 않도록 통기성 좋은 옷으로 색을 맞췄어요.',
      formal: '더운 날 격식 있는 자리에도 편하게 입도록 통기성 좋은 소재의 코디를 골랐어요.',
      sport: '땀이 많이 날 수 있는 날이라 빨리 마르는 상의와 열을 내보내기 좋은 쇼츠를 골랐어요.',
    },
  },
]

type RecommendationWeather = {
  feelsLike?: number | null
  windSpeed?: number | null
  pm10Grade?: DustReading['grade']
  rainfall?: string | number | null
}

type RecommendationSettings = { sensitivity: ColdSensitivity; style: OutfitStyle | null; gender: Gender; round: number }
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

function baseOutfits({ feelsLike }: RecommendationWeather, { sensitivity, style, gender, round }: RecommendationSettings): Recommendation {
  if (feelsLike == null || !Number.isFinite(feelsLike) || style === null) {
    return { outfits: [], reason: '', tips: [], canRefresh: false, canRotate: false }
  }

  const adjusted = temperatureStrategies[sensitivity](feelsLike)
  const { photos, canRefresh, canRotate } = pickPhotos(adjusted, catalogStyles[style], gender, { count: 2, round })
  const guide = guides.find(({ below }) => adjusted < below)
  return {
    outfits: photos.map((photo, index) => buildOutfit(photo, style, round + index)),
    reason: photos.length ? guide?.reasons[style] ?? '' : '',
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

    if (reaches(limits.avoidOutdoors)) recommendation.tips.push({ kind: 'rain', text: '비가 매우 강하니 외출을 자제해 주세요.' })
    else if (reaches(limits.largeUmbrella)) recommendation.tips.push({ kind: 'rain', text: '대형 우산 챙기기' })
    else if (reaches(limits.foldingUmbrella)) recommendation.tips.push({ kind: 'rain', text: '접이식 우산 챙기기' })
    return recommendation
  }
}

function withWindTip(next: Recommender): Recommender {
  return (weather, settings) => {
    const recommendation = next(weather, settings)
    const { windSpeed } = weather
    if (windSpeed == null || !Number.isFinite(windSpeed) || windSpeed < 4) return recommendation
    const text = windSpeed >= limits.strongWind ? '바람이 매우 강함' : '강풍주의'
    recommendation.tips.push({ kind: 'wind', text })
    return recommendation
  }
}

function withDustTip(next: Recommender): Recommender {
  return (weather, settings) => {
    const recommendation = next(weather, settings)
    const { pm10Grade } = weather
    if (pm10Grade === '나쁨' || pm10Grade === '매우 나쁨') {
      recommendation.tips.push({ kind: 'dust', text: '마스크 착용하기' })
    }
    return recommendation
  }
}

const recommend = withDustTip(withWindTip(withRainTip(baseOutfits)))

export function getOutfitRecommendation(
  weather: RecommendationWeather,
  { sensitivity = 'normal', style = 'daily', gender = 'men', round = 0 }: Partial<RecommendationSettings> = {},
): Recommendation {
  return recommend(weather, { sensitivity, style, gender, round })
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
