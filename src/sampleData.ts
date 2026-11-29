export type WeatherSky = 'sunny' | 'clearNight' | 'partlyCloudy' | 'cloudy' | 'rain' | 'snow'

const sampleWindSpeed = 1.8

export const sampleWeather = {
  region: '서울',
  sky: 'sunny' as WeatherSky,
  temperature: 12,
  high: 15,
  low: 6,
  rainChance: 10,
  windSpeed: sampleWindSpeed,
  details: [
    { label: '체감 온도', value: '11°' },
    { label: '바람', value: `남동 ${sampleWindSpeed} m/s` },
    { label: '습도', value: '59%' },
    { label: '자외선 지수', value: '2 낮음' },
  ],
  airQuality: [
    { label: '미세먼지', grade: '좋음', concentration: 15 },
    { label: '초미세먼지', grade: '좋음', concentration: 8 },
  ],
}

export const sampleSunEvents = [
  { label: '일출', time: '07:20' },
  { label: '일몰', time: '17:18' },
] as const

export const sampleHourlyWeather = [
  { hour: 0, sky: 'clearNight', temperature: 7, rainChance: 0, rainfall: 0, humidity: 71, wind: 1.2, windDirection: '북서' },
  { hour: 1, sky: 'clearNight', temperature: 7, rainChance: 0, rainfall: 0, humidity: 72, wind: 1.1, windDirection: '북서' },
  { hour: 2, sky: 'clearNight', temperature: 6, rainChance: 0, rainfall: 0, humidity: 73, wind: 1.1, windDirection: '북' },
  { hour: 3, sky: 'clearNight', temperature: 6, rainChance: 0, rainfall: 0, humidity: 74, wind: 1.0, windDirection: '북' },
  { hour: 4, sky: 'clearNight', temperature: 6, rainChance: 0, rainfall: 0, humidity: 75, wind: 1.1, windDirection: '북동' },
  { hour: 5, sky: 'clearNight', temperature: 6, rainChance: 0, rainfall: 0, humidity: 75, wind: 1.1, windDirection: '북동' },
  { hour: 6, sky: 'clearNight', temperature: 6, rainChance: 0, rainfall: 0, humidity: 76, wind: 1.2, windDirection: '북동' },
  { hour: 7, sky: 'clearNight', temperature: 6, rainChance: 0, rainfall: 0, humidity: 75, wind: 1.3, windDirection: '동' },
  { hour: 8, sky: 'sunny', temperature: 8, rainChance: 0, rainfall: 0, humidity: 70, wind: 1.4, windDirection: '동' },
  { hour: 9, sky: 'sunny', temperature: 9, rainChance: 0, rainfall: 0, humidity: 65, wind: 1.5, windDirection: '남동' },
  { hour: 10, sky: 'sunny', temperature: 10, rainChance: 0, rainfall: 0, humidity: 63, wind: 1.6, windDirection: '남동' },
  { hour: 11, sky: 'sunny', temperature: 11, rainChance: 10, rainfall: 0, humidity: 61, wind: 1.7, windDirection: '남동' },
  { hour: 12, sky: 'sunny', temperature: 12, rainChance: 10, rainfall: 0, humidity: 59, wind: 1.8, windDirection: '남동' },
  { hour: 13, sky: 'sunny', temperature: 13, rainChance: 10, rainfall: 0, humidity: 56, wind: 2.0, windDirection: '남' },
  { hour: 14, sky: 'partlyCloudy', temperature: 14, rainChance: 20, rainfall: 0, humidity: 54, wind: 2.2, windDirection: '남' },
  { hour: 15, sky: 'partlyCloudy', temperature: 15, rainChance: 20, rainfall: 0, humidity: 52, wind: 2.3, windDirection: '남서' },
  { hour: 16, sky: 'partlyCloudy', temperature: 14, rainChance: 20, rainfall: 0, humidity: 54, wind: 2.2, windDirection: '남서' },
  { hour: 17, sky: 'partlyCloudy', temperature: 13, rainChance: 10, rainfall: 0, humidity: 56, wind: 2.0, windDirection: '서' },
  { hour: 18, sky: 'clearNight', temperature: 12, rainChance: 10, rainfall: 0, humidity: 58, wind: 1.9, windDirection: '서' },
  { hour: 19, sky: 'clearNight', temperature: 11, rainChance: 10, rainfall: 0, humidity: 61, wind: 1.8, windDirection: '북서' },
  { hour: 20, sky: 'clearNight', temperature: 10, rainChance: 0, rainfall: 0, humidity: 64, wind: 1.6, windDirection: '북서' },
  { hour: 21, sky: 'clearNight', temperature: 9, rainChance: 0, rainfall: 0, humidity: 66, wind: 1.5, windDirection: '북' },
  { hour: 22, sky: 'clearNight', temperature: 8, rainChance: 0, rainfall: 0, humidity: 68, wind: 1.4, windDirection: '북' },
  { hour: 23, sky: 'clearNight', temperature: 7, rainChance: 0, rainfall: 0, humidity: 70, wind: 1.2, windDirection: '북서' },
] as const

export const sampleWeeklyWeather = [
  {
    low: sampleWeather.low, high: sampleWeather.high,
    morning: { sky: 'sunny', rainChance: 10 }, afternoon: { sky: 'partlyCloudy', rainChance: 20 },
  },
  {
    low: 4, high: 16,
    morning: { sky: 'sunny', rainChance: 0 }, afternoon: { sky: 'sunny', rainChance: 0 },
  },
  {
    low: 7, high: 15,
    morning: { sky: 'partlyCloudy', rainChance: 20 }, afternoon: { sky: 'sunny', rainChance: 0 },
  },
  {
    low: 5, high: 16,
    morning: { sky: 'sunny', rainChance: 0 }, afternoon: { sky: 'partlyCloudy', rainChance: 20 },
  },
  {
    low: 9, high: 16,
    morning: { sky: 'partlyCloudy', rainChance: 20 }, afternoon: { sky: 'sunny', rainChance: 10 },
  },
  {
    low: 8, high: 17,
    morning: { sky: 'sunny', rainChance: 10 }, afternoon: { sky: 'partlyCloudy', rainChance: 30 },
  },
  {
    low: 10, high: 16,
    morning: { sky: 'partlyCloudy', rainChance: 30 }, afternoon: { sky: 'rain', rainChance: 60 },
  },
  {
    low: 9, high: 14,
    morning: { sky: 'rain', rainChance: 60 }, afternoon: { sky: 'rain', rainChance: 60 },
  },
] as const

export const regions = ['서울', '인천', '수원', '대전', '전주', '광주', '대구', '울산', '부산', '제주']

export const sampleOutfits = [
  {
    title: '데일리 캐주얼',
    pieces: [
      { category: '아우터', name: '코튼 재킷', color: '베이지', swatch: '#dfc6a2' },
      { category: '상의', name: '긴팔 니트', color: '버건디', swatch: '#821c33' },
      { category: '하의', name: '스트레이트 데님', color: '진청', swatch: '#223e69' },
      { category: '신발', name: '스니커즈', color: '흰색', swatch: '#ffffff' },
    ],
  },
  {
    title: '단정한 출근룩',
    pieces: [
      { category: '아우터', name: '울 재킷', color: '차콜', swatch: '#44454c' },
      { category: '상의', name: '라운드 니트', color: '네이비', swatch: '#1a2b4c' },
      { category: '하의', name: '슬랙스', color: '크림', swatch: '#fff1ce' },
      { category: '신발', name: '로퍼', color: '검정', swatch: '#18191c' },
    ],
  },
  {
    title: '편한 주말룩',
    pieces: [
      { category: '아우터', name: '바람막이', color: '연회색', swatch: '#dadddf' },
      { category: '상의', name: '맨투맨', color: '카키', swatch: '#74794e' },
      { category: '하의', name: '코튼 팬츠', color: '블랙', swatch: '#18191c' },
      { category: '신발', name: '러닝화', color: '회색', swatch: '#858891' },
    ],
  },
]

export const sampleNews = [
  {
    category: '생활',
    title: '겨울옷 꺼내기 전, 옷장 점검하기',
    summary: '가을옷을 보관하고 니트와 코트를 꺼낼 때 확인할 세탁과 보관 요령을 살펴봅니다.',
  },
  {
    category: '문화',
    title: '주말에 가볍게 둘러보기 좋은 전시',
    summary: '날씨가 쌀쌀해질 때 실내에서 즐길 수 있는 전시와 문화 공간을 소개합니다.',
  },
  {
    category: '환경',
    title: '외출 전 확인하는 미세먼지 예보',
    summary: '대기질 예보에서 자주 보이는 지표의 뜻과 외출 준비에 활용하는 방법을 알아봅니다.',
  },
]
