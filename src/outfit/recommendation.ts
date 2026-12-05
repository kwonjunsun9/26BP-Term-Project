import type { DustReading } from '../weather'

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

type Season = 'cold' | 'cool' | 'mild' | 'warm'
type ReferenceSheet = 'reference' | 'color' | 'style'
type OutfitSheet = Season | ReferenceSheet
type ColdSensitivity = 'less' | 'normal' | 'more'
export type RecommendedOutfit = {
  id: string
  styles: readonly OutfitStyle[]
  pieces: Pieces
  sheet: OutfitSheet
  slot: number
}

const limits = {
  foldingUmbrella: 1, largeUmbrella: 3, avoidOutdoors: 30, strongWind: 8,
}

type Colorway = readonly [string | null, string, string, string]

const colorways: Record<Season, readonly Colorway[]> = {
  cold: [
    ['검정', '회색', '검정', '흰색'],
    ['네이비', '아이보리', '베이지', '흰색'],
    ['베이지', '검정', '브라운', '검정'],
    ['브라운', '버건디', '진청', '흰색'],
    ['올리브', '카키', '검정', '흰색'],
    ['차콜', '흰색', '차콜', '검정'],
  ],
  cool: [
    ['차콜', '회색', '흑청', '흰색'],
    ['올리브', '베이지', '진청', '흰색'],
    ['회색', '하늘색', '브라운', '검정'],
    ['딥그린', '네이비', '크림', '흰색'],
    ['네이비', '회색', '검정', '흰색'],
    ['차콜', '흰색', '차콜', '검정'],
  ],
  mild: [
    ['베이지', '버건디', '진청', '흰색'],
    ['회색', '네이비', '카키', '흰색'],
    ['네이비', '하늘색', '베이지', '브라운'],
    ['오트밀', '흰색', '차콜', '흰색'],
    ['딥그린', '회색', '검정', '흰색'],
    ['네이비', '아이보리', '베이지', '검정'],
  ],
  warm: [
    [null, '검정', '인디고', '흰색'],
    [null, '회색', '크림', '흰색'],
    [null, '하늘색', '브라운', '브라운'],
    [null, '네이비', '아이보리', '흰색'],
    [null, '흰색', '검정', '흰색'],
    [null, '흰색', '차콜', '검정'],
  ],
}

const catalogStyles: readonly (readonly OutfitStyle[])[] = [
  ['daily', 'date'], ['daily', 'relaxed'], ['daily', 'work', 'date'],
  ['relaxed'], ['sport'], ['work', 'formal'],
]

const temperatureStrategies: Record<ColdSensitivity, (temperature: number) => number> = {
  less: (temperature) => temperature + 3,
  normal: (temperature) => temperature,
  more: (temperature) => temperature - 3,
}

type Layers = readonly [outer: readonly string[], top: readonly string[], bottom: readonly string[]]
type Palette = {
  colors: Colorway
  styles: readonly OutfitStyle[]
  layers: Layers
  shoes: readonly string[]
  sheet: OutfitSheet
  slot: number
}

type Reference = Omit<Palette, 'sheet' | 'slot' | 'shoes'> & {
  range: readonly [min: number, below: number]
  shoes?: readonly string[]
}

const references: Record<ReferenceSheet, readonly Reference[]> = {
  reference: [
    { range: [5, 17], colors: ['차콜', '회색', '중청', '검정'], styles: ['daily', 'date'],
      layers: [['울 재킷', '숏 울 코트'], ['브이넥 니트', '울 니트'], ['스트레이트 데님', '기모 데님', '와이드 데님']] },
    { range: [9, 17], colors: ['브라운', '아이보리', '중청', '검정'], styles: ['daily', 'date'],
      layers: [['스웨이드 재킷', '스웨이드 점퍼'], ['헨리넥 긴팔', '긴팔 티셔츠', '얇은 니트'], ['스트레이트 데님', '와이드 데님']] },
    { range: [12, 23], colors: ['네이비', '네이비', '카키', '브라운'], styles: ['daily', 'relaxed'],
      layers: [['워크 재킷', '코튼 재킷', '야상 재킷'], ['크루넥 니트', '카라 니트', '긴팔 티셔츠'], ['카고 팬츠', '치노 팬츠', '와이드 팬츠']],
      shoes: ['로퍼', '스웨이드 슈즈', '가죽 운동화'] },
    { range: [5, 17], colors: ['아이보리', '아이보리', '브라운', '검정'], styles: ['work', 'date', 'formal'],
      layers: [['울 코트', '발마칸 코트', '울 재킷'], ['브이넥 니트', '메리노 니트', '울 니트'], ['울 슬랙스', '와이드 슬랙스', '코듀로이 팬츠']],
      shoes: ['더비 슈즈', '로퍼', '첼시 부츠'] },
    { range: [5, 20], colors: ['차콜', '버건디', '중청', '검정'], styles: ['daily', 'date'],
      layers: [['울 재킷', '숏 울 코트'], ['니트 폴로', '골지 니트', '카라 니트'], ['스트레이트 데님', '와이드 데님', '두꺼운 데님']] },
    { range: [17, 23], colors: [null, '회색', '검정', '브라운'], styles: ['daily', 'relaxed'],
      layers: [[], ['체크 셔츠', '긴팔 셔츠', '코튼 셔츠'], ['벌룬 팬츠', '와이드 팬츠', '코튼 팬츠']],
      shoes: ['더비 슈즈', '워커', '스웨이드 슈즈'] },
  ],
  color: [
    { range: [12, 20], colors: ['카키', '오렌지', '크림', '흰색'], styles: ['daily', 'relaxed'],
      layers: [['코튼 재킷', '야상 재킷'], ['골지 니트', '맨투맨', '크루넥 니트'], ['치노 팬츠', '코튼 팬츠']] },
    { range: [9, 17], colors: ['회색', '빨강', '네이비', '검정'], styles: ['date', 'work'],
      layers: [['울 재킷', '블레이저'], ['크루넥 니트', '브이넥 니트'], ['코튼 슬랙스', '와이드 슬랙스']],
      shoes: ['더비 슈즈', '로퍼', '첼시 부츠'] },
    { range: [12, 17], colors: ['브라운', '하늘색', '카키', '브라운'], styles: ['daily', 'work', 'date'],
      layers: [['스웨이드 재킷', '스웨이드 점퍼'], ['옥스퍼드 셔츠', '코튼 셔츠'], ['치노 팬츠', '코튼 팬츠']],
      shoes: ['로퍼', '스웨이드 슈즈', '더비 슈즈'] },
    { range: [12, 20], colors: ['버건디', '민트', '진청', '흰색'], styles: ['daily', 'relaxed'],
      layers: [['코튼 재킷', '블루종'], ['크루넥 니트', '긴팔 티셔츠'], ['스트레이트 데님', '와이드 데님']] },
    { range: [9, 17], colors: ['차콜', '라벤더', '중청', '검정'], styles: ['daily', 'date'],
      layers: [['울 재킷', '숏 울 코트'], ['크루넥 니트', '울 니트', '골지 니트'], ['스트레이트 데님', '와이드 데님']] },
    { range: [12, 20], colors: ['크림', '블루', '흑청', '흰색'], styles: ['daily', 'relaxed', 'date'],
      layers: [['워크 재킷', '코튼 재킷'], ['크루넥 니트', '얇은 니트', '긴팔 티셔츠'], ['스트레이트 데님', '와이드 데님']] },
  ],
  style: [
    { range: [-Infinity, 9], colors: ['네이비', '회색', '검정', '흰색'], styles: ['sport'],
      layers: [['러닝 패딩', '경량 패딩'], ['기모 집업', '기능성 긴팔'], ['방풍 팬츠', '기모 조거']],
      shoes: ['러닝화', '트레이닝화', '쿠션 운동화'] },
    { range: [9, 23], colors: ['올리브', '검정', '인디고', '흰색'], styles: ['sport'],
      layers: [['러닝 바람막이', '방풍 재킷'], ['기능성 긴팔', '러닝 집업'], ['러닝 팬츠', '러닝 조거']],
      shoes: ['러닝화', '트레이닝화', '쿠션 운동화'] },
    { range: [23, Infinity], colors: [null, '회색', '크림', '흰색'], styles: ['sport'],
      layers: [[], ['기능성 반팔', '러닝 티셔츠', '메쉬 티셔츠'], ['러닝 쇼츠', '경량 반바지']],
      shoes: ['러닝화', '트레이닝화', '쿠션 운동화'] },
    { range: [-Infinity, 9], colors: ['네이비', '아이보리', '베이지', '검정'], styles: ['work', 'formal', 'date'],
      layers: [['롱 울 코트', '울 오버코트'], ['메리노 니트', '울 터틀넥'], ['울 슬랙스', '기모 슬랙스']],
      shoes: ['더비 슈즈', '첼시 부츠', '가죽 부츠'] },
    { range: [9, 23], colors: ['차콜', '흰색', '차콜', '검정'], styles: ['work', 'formal'],
      layers: [['싱글 재킷', '트윌 재킷'], ['옥스퍼드 셔츠', '드레스 셔츠'], ['코튼 슬랙스', '울 슬랙스']],
      shoes: ['스웨이드 로퍼', '태슬 로퍼', '비트 로퍼'] },
    { range: [23, Infinity], colors: [null, '하늘색', '브라운', '브라운'], styles: ['work', 'formal', 'date'],
      layers: [[], ['반팔 셔츠', '린넨 셔츠', '린넨 폴로'], ['린넨 슬랙스', '여름 슬랙스']],
      shoes: ['스웨이드 로퍼', '태슬 로퍼', '비트 로퍼'] },
  ],
}

type TemperatureGuide = {
  below: number
  sheet: Season
  reasons: Record<OutfitStyle, string>
  casual: Layers
  dressy: Layers
  active: Layers
}

const guides: readonly TemperatureGuide[] = [
  {
    below: 5, sheet: 'cold',
    reasons: {
      daily: '추운 날에도 평소처럼 입기 쉽도록 니트와 긴바지에 패딩처럼 두꺼운 겉옷을 더했어요.',
      work: '추운 출퇴근길엔 도톰한 코트로 보온을 챙기고, 실내에선 셔츠나 니트로 단정하게 입을 수 있어요.',
      relaxed: '바깥 공기가 차가워서 포근한 이너와 보온이 되는 겉옷을 편하게 겹쳐 입는 조합을 골랐어요.',
      date: '야외에서 추위를 막아 줄 두꺼운 겉옷을 고르고, 실내에서도 어울리도록 상의와 바지 색을 맞췄어요.',
      formal: '격식 있는 자리에 가는 길에도 따뜻하도록 긴 코트와 도톰한 슬랙스로 단정하게 맞췄어요.',
      sport: '운동 전후에 몸이 식기 쉬운 날이라 따뜻한 겉옷과 보온 이너를 겹쳐 입게 골랐어요.',
    },
    casual: [['다운 파카', '패딩 재킷', '두꺼운 코트'], ['울 니트', '기모 후드', '플리스'], ['기모 데님', '기모 팬츠', '코듀로이 팬츠']],
    dressy: [['롱 울 코트', '두꺼운 코트', '울 오버코트'], ['울 터틀넥', '울 니트', '기모 셔츠'], ['울 슬랙스', '기모 슬랙스', '울 수트 팬츠']],
    active: [['러닝 패딩', '방풍 패딩', '경량 패딩'], ['기모 집업', '기모 긴팔', '기능성 이너'], ['기모 타이츠', '방풍 팬츠', '기모 조거']],
  },
  {
    below: 9, sheet: 'cool',
    reasons: {
      daily: '쌀쌀한 날이라 평소 자주 입는 상의에 도톰한 겉옷과 긴바지를 더해 보온을 챙겼어요.',
      work: '쌀쌀한 출근길에는 따뜻한 겉옷을 걸치고, 사무실에선 단정한 상의와 긴바지 차림으로 입기 좋아요.',
      relaxed: '가벼운 외출에도 서늘할 수 있어서 포근한 상의에 편하게 걸칠 수 있는 겉옷을 골랐어요.',
      date: '쌀쌀한 야외에선 도톰한 겉옷으로 보온을 챙기고, 실내에선 상의의 색이나 질감이 포인트가 돼요.',
      formal: '쌀쌀한 이동길을 고려해 울 코트나 도톰한 재킷을 고르고, 슬랙스로 격식을 갖췄어요.',
      sport: '운동을 시작할 때 몸이 식기 쉬운 날이라 움직이기 좋은 긴팔에 바람을 막아 줄 겉옷을 더했어요.',
    },
    casual: [['울 재킷', '가죽 재킷', '퀼팅 재킷'], ['크루넥 니트', '기모 후드', '울 니트'], ['두꺼운 데님', '기모 데님', '코듀로이 팬츠']],
    dressy: [['울 코트', '울 재킷', '가죽 재킷'], ['옥스퍼드 셔츠', '램스울 니트', '터틀넥'], ['울 슬랙스', '기모 슬랙스', '두꺼운 슬랙스']],
    active: [['러닝 바람막이', '기모 소프트쉘', '방풍 재킷'], ['기능성 긴팔', '기모 집업', '러닝 이너'], ['기모 타이츠', '러닝 팬츠', '기모 조거']],
  },
  {
    below: 12, sheet: 'cool',
    reasons: {
      daily: '선선한 바깥에서 벗고 입기 쉽도록 긴팔과 긴바지에 재킷이나 트렌치코트를 골랐어요.',
      work: '출근길의 서늘함은 재킷으로 막고, 셔츠나 니트에 단정한 바지를 맞추면 실내에서도 입기 좋아요.',
      relaxed: '선선한 날 산책하기 좋도록 편한 긴팔과 바지에 가볍게 여닫을 수 있는 겉옷을 골랐어요.',
      date: '선선한 야외와 실내 약속에 모두 어울리도록 재킷을 걸치고 상의와 바지의 질감을 맞췄어요.',
      formal: '서늘한 날에도 격식 있는 차림을 갖추도록 재킷이나 코트에 단정한 긴바지를 골랐어요.',
      sport: '선선한 날 운동을 시작할 때는 가벼운 겉옷을 걸치고, 몸에 열이 나면 벗기 쉽게 골랐어요.',
    },
    casual: [['코튼 재킷', '퀼팅 점퍼', '트렌치코트'], ['크루넥 니트', '후드티', '긴팔 니트'], ['스트레이트 데님', '코튼 팬츠', '기모 면바지']],
    dressy: [['트렌치코트', '울 재킷', '블레이저'], ['옥스퍼드 셔츠', '긴팔 니트', '드레스 셔츠'], ['코튼 슬랙스', '기모 슬랙스', '테이퍼드 팬츠']],
    active: [['러닝 바람막이', '러닝 점퍼', '경량 베스트'], ['기능성 긴팔', '러닝 집업', '러닝 맨투맨'], ['러닝 팬츠', '러닝 타이츠', '러닝 조거']],
  },
  {
    below: 17, sheet: 'mild',
    reasons: {
      daily: '선선한 날에는 셔츠나 티셔츠에 재킷을 걸치면 바깥과 실내를 오가며 조절하기 쉬워요.',
      work: '출근길에 걸치기 좋은 재킷을 고르고 셔츠나 니트를 더해 실내에서도 단정하게 입을 수 있어요.',
      relaxed: '산책하다 서늘해질 때 걸치기 좋은 겉옷에 움직임이 편한 바지를 골랐어요.',
      date: '겉옷을 벗기 쉬운 날이라 상의와 바지의 색을 맞춰 재킷을 벗고도 자연스럽게 어울리도록 골랐어요.',
      formal: '적당히 선선해서 단정한 재킷과 긴바지로 격식을 갖추면서 두께를 조절하기 좋아요.',
      sport: '운동 중에는 금방 열이 나는 날이라 기능성 상의 위에 벗기 편한 겉옷을 고랐어요.',
    },
    casual: [['코튼 재킷', '카디건', '야상 재킷'], ['긴팔 셔츠', '기모 후드', '긴팔 티셔츠'], ['스트레이트 데님', '치노 팬츠', '코튼 팬츠']],
    dressy: [['블레이저', '울 카디건', '코튼 재킷'], ['옥스퍼드 셔츠', '코튼 셔츠', '긴팔 니트'], ['슬랙스', '코튼 슬랙스', '치노 팬츠']],
    active: [['러닝 재킷', '러닝 베스트', '러닝 바람막이'], ['기능성 긴팔', '러닝 집업', '기능성 반팔'], ['러닝 팬츠', '러닝 조거', '러닝 타이츠']],
  },
  {
    below: 20, sheet: 'mild',
    reasons: {
      daily: '가볍게 겹쳐 입기 좋은 날이라 긴팔과 편한 긴바지를 고르고, 바깥에서 걸칠 겉옷을 더했어요.',
      work: '이동 중에는 가벼운 재킷을 걸치고, 사무실에서는 긴팔 상의와 단정한 바지로 입기 좋아요.',
      relaxed: '바깥에 잠깐 나가기 좋은 날이라 편한 긴팔과 여유 있는 바지로 움직임을 편하게 했어요.',
      date: '실내외를 오가는 약속에 맞춰 겹쳐 입기 쉬운 상의와 색이 어울리는 긴바지를 골랐어요.',
      formal: '가벼운 겉옷으로도 충분한 날이라 얇은 재킷과 슬랙스로 갖춰 입기 좋아요.',
      sport: '몸이 금방 더워질 수 있어 땀을 관리하기 좋은 상의와 가볍게 걸칠 겉옷을 골랐어요.',
    },
    casual: [['얇은 재킷', '바람막이', '얇은 카디건'], ['맨투맨', '후드티', '가벼운 니트'], ['코튼 팬츠', '긴 데님', '치노 팬츠']],
    dressy: [['얇은 재킷', '가벼운 블레이저', '얇은 카디건'], ['긴팔 셔츠', '얇은 니트', '옥스퍼드 셔츠'], ['코튼 슬랙스', '치노 팬츠', '와이드 슬랙스']],
    active: [['얇은 바람막이', '러닝 베스트', '러닝 재킷'], ['기능성 긴팔', '러닝 맨투맨', '기능성 반팔'], ['러닝 팬츠', '러닝 조거', '러닝 타이츠']],
  },
  {
    below: 23, sheet: 'mild',
    reasons: {
      daily: '포근한 날이라 가벼운 긴팔과 긴바지를 중심으로, 실내에서 서늘할 때도 입기 쉽게 골랐어요.',
      work: '포근한 날에 이동하기 편하도록 가벼운 셔츠와 슬랙스를 중심으로 단정하게 맞췄어요.',
      relaxed: '두껍게 입을 필요가 적어서 긴팔 상의와 여유 있는 바지만으로도 편하게 나가기 좋아요.',
      date: '포근한 날의 약속에 맞춰 가벼운 상의에 정돈된 바지를 더해 오래 입어도 편하게 골랐어요.',
      formal: '포근한 날에도 격식을 살리도록 가벼운 셔츠나 재킷에 얇은 슬랙스를 골랐어요.',
      sport: '운동하면 열이 오르기 쉬워 땀을 흡수하고 말리기 좋은 상의와 가벼운 하의를 골랐어요.',
    },
    casual: [['얇은 카디건', '코튼 카디건', '린넨 카디건'], ['긴팔 티셔츠', '코튼 셔츠', '얇은 셔츠'], ['면바지', '스트레이트 데님', '코튼 팬츠']],
    dressy: [['얇은 카디건', '린넨 카디건', '여름 블레이저'], ['얇은 셔츠', '블라우스', '긴팔 셔츠'], ['가벼운 슬랙스', '린넨 슬랙스', '코튼 슬랙스']],
    active: [['러닝 베스트', '얇은 바람막이'], ['기능성 긴팔', '기능성 반팔', '러닝 티셔츠'], ['러닝 팬츠', '러닝 쇼츠', '러닝 조거']],
  },
  {
    below: 28, sheet: 'warm',
    reasons: {
      daily: '따뜻한 날 편하게 입도록 반팔이나 얇은 셔츠에 가벼운 바지를 골랐어요.',
      work: '출근길에 더위를 덜 느끼도록 통기성 좋은 상의와 가벼운 슬랙스로 단정하게 맞췄어요.',
      relaxed: '따뜻한 날 오래 걸어도 편하도록 얇은 상의와 가벼운 바지를 골랐어요.',
      date: '따뜻한 날의 약속에 맞춰 반팔이나 얇은 셔츠를 시원하게 입고 색 조합으로 포인트를 줬어요.',
      formal: '따뜻한 날 격식 있는 자리에도 편하도록 얇은 셔츠와 가벼운 슬랙스를 골랐어요.',
      sport: '운동할 때 열과 땀이 많아지기 쉬워 통기성 좋은 반팔과 가벼운 운동 하의를 골랐어요.',
    },
    casual: [[], ['반팔 티셔츠', '코튼 반팔', '얇은 셔츠', '헨리넥 반팔'], ['면바지', '코튼 쇼츠', '린넨 팬츠', '버뮤다 팬츠']],
    dressy: [[], ['린넨 셔츠', '반팔 니트', '반팔 셔츠'], ['린넨 슬랙스', '코튼 슬랙스', '여름 슬랙스']],
    active: [[], ['기능성 반팔', '러닝 티셔츠', '메쉬 티셔츠'], ['러닝 쇼츠', '러닝 반바지', '경량 조거']],
  },
  {
    below: Infinity, sheet: 'warm',
    reasons: {
      daily: '더운 날 공기가 잘 통하도록 민소매나 반팔에 반바지 또는 얇은 긴바지를 골랐어요.',
      work: '더운 출퇴근길에도 시원하고 단정하게 입도록 린넨처럼 가벼운 상의와 여름 슬랙스를 골랐어요.',
      relaxed: '더운 날 편하게 다닐 수 있도록 바람이 잘 통하는 상의와 가볍고 여유 있는 바지를 골랐어요.',
      date: '더운 날 오래 걸어도 답답하지 않도록 통기성 좋은 상의와 가벼운 바지로 색을 맞췄어요.',
      formal: '더운 날에도 격식을 지키기 편하도록 얇은 셔츠와 통기성 좋은 긴바지를 골랐어요.',
      sport: '땀이 많이 날 수 있는 날이라 빨리 마르는 상의와 열을 내보내기 좋은 쇼츠를 골랐어요.',
    },
    casual: [[], ['민소매', '린넨 반팔', '코튼 반팔'], ['린넨 쇼츠', '코튼 쇼츠', '린넨 팬츠']],
    dressy: [[], ['린넨 셔츠', '반팔 셔츠', '린넨 폴로'], ['린넨 슬랙스', '여름 슬랙스', '린넨 팬츠']],
    active: [[], ['러닝 싱글렛', '메쉬 반팔', '기능성 반팔'], ['러닝 쇼츠', '경량 반바지', '메쉬 쇼츠']],
  },
]

type RecommendationWeather = {
  feelsLike?: number | null
  windSpeed?: number | null
  pm10Grade?: DustReading['grade']
  rainfall?: string | number | null
}

type RecommendationSettings = { sensitivity: ColdSensitivity; style: OutfitStyle | null; round: number }
export type OutingTip = { kind: 'rain' | 'wind' | 'dust'; text: string }
type Recommendation = { outfits: RecommendedOutfit[]; reason: string; tips: OutingTip[] }
type Recommender = (weather: RecommendationWeather, settings: RecommendationSettings) => Recommendation

const casualShoes = ['스니커즈', '코트 스니커즈', '가죽 운동화']

function standardPalette(guide: TemperatureGuide, colors: Colorway, slot: number): Palette {
  const active = slot === 4
  const dressy = slot === 2 || slot === 5
  const layers = active ? guide.active : dressy ? guide.dressy : guide.casual
  const shoes = active ? ['러닝화', '트레이닝화', '쿠션 운동화']
    : dressy ? (guide.sheet === 'cold' ? ['첼시 부츠', '더비 슈즈', '가죽 부츠'] : ['로퍼', '더비 슈즈', '페니 로퍼'])
    : guide.sheet === 'cold' ? ['방한 운동화', '가죽 운동화', '방한 부츠'] : casualShoes
  return { colors, styles: catalogStyles[slot], layers, shoes, sheet: guide.sheet, slot }
}

function buildOutfit({ colors, styles, layers, shoes, sheet, slot }: Palette, band: number, position: number): RecommendedOutfit {
  const [outerwear, tops, bottoms] = layers
  const options = [colors[0] ? outerwear : [], tops, bottoms, shoes]
  const count = options.reduce((total, items) => total * Math.max(items.length, 1), 1)
  const variant = (position * 17) % count
  let remaining = variant
  const pieces: Pieces = {}
  for (const [index, kind] of pieceKinds.entries()) {
    const choices = options[index]
    const color = colors[index]
    if (!choices.length || color === null) continue
    pieces[kind] = [choices[remaining % choices.length], color]
    remaining = Math.floor(remaining / choices.length)
  }
  return { id: `${band}-${sheet}-${slot}-${variant}`, styles, pieces, sheet, slot }
}

function getPalettes(guide: TemperatureGuide, adjusted: number, style: OutfitStyle) {
  const palettes = colorways[guide.sheet].map((colors, slot) => standardPalette(guide, colors, slot))
  for (const sheet of ['reference', 'color', 'style'] as const) {
    references[sheet].forEach(({ range: [min, below], shoes = casualShoes, ...reference }, slot) => {
      if (adjusted >= min && adjusted < below) palettes.push({ ...reference, shoes, sheet, slot })
    })
  }
  return palettes.filter(({ styles }) => styles.includes(style))
}

function baseOutfits({ feelsLike }: RecommendationWeather, { sensitivity, style, round }: RecommendationSettings): Recommendation {
  if (feelsLike == null || !Number.isFinite(feelsLike) || style === null) return { outfits: [], reason: '', tips: [] }

  const adjusted = temperatureStrategies[sensitivity](feelsLike)
  const band = guides.findIndex((guide) => adjusted < guide.below)
  const guide = guides[band]
  const choices = getPalettes(guide, adjusted, style)
  const perPalette = Math.ceil(3 / choices.length)
  const outfits = Array.from({ length: 3 }, (_, index) => {
    const palette = choices[(round * 3 + index) % choices.length]
    return buildOutfit(palette, band, round * perPalette + Math.floor(index / choices.length) + palette.slot)
  })
  return { outfits, reason: guide.reasons[style], tips: [] }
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
  { sensitivity = 'normal', style = 'daily', round = 0 }: Partial<RecommendationSettings> = {},
): Recommendation {
  return recommend(weather, { sensitivity, style, round })
}

export function replaceOutfitRecommendation(
  feelsLike: number,
  style: OutfitStyle,
  outfits: readonly RecommendedOutfit[],
  index: number,
  round: number,
) {
  const band = guides.findIndex((guide) => feelsLike < guide.below)
  const palettes = getPalettes(guides[band], feelsLike, style)
  const current = outfits[index]
  const samePhoto = (palette: Palette, outfit: RecommendedOutfit) => palette.sheet === outfit.sheet && palette.slot === outfit.slot
  const currentPalette = palettes.findIndex((palette) => samePhoto(palette, current))
  const nextPalettes = [...palettes.slice(currentPalette + 1), ...palettes.slice(0, currentPalette)]
  const chosen = nextPalettes.find((palette) => outfits.every((outfit) => !samePhoto(palette, outfit)))
    ?? nextPalettes[0] ?? palettes[currentPalette]

  let replacement = buildOutfit(chosen, band, round)
  while (outfits.some(({ pieces }) => JSON.stringify(pieces) === JSON.stringify(replacement.pieces))) {
    round += 1
    replacement = buildOutfit(chosen, band, round)
  }
  return replacement
}
