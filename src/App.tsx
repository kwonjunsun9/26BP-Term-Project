import { useEffect, useRef, useState } from 'react'
import {
  BookOpen, ChevronDown, CloudRain, Footprints, Layers, LocateFixed,
  LockKeyhole, MapPin, Newspaper, Shirt, Sun,
} from 'lucide-react'
import { regions, sampleNews, sampleWeather } from './sampleData'

const pages = [
  { id: 'outfit', label: '옷차림', Icon: Shirt },
  { id: 'news', label: '오늘의 뉴스', Icon: Newspaper },
  { id: 'records', label: '내 기록', Icon: BookOpen },
] as const

const outfitItems = [
  { label: '아우터', name: '가벼운 재킷', detail: '아침저녁에는 기온이 내려가니 겉옷을 챙겨요.', Icon: Layers },
  { label: '상의', name: '긴팔 니트', detail: '걸을 때 덥다면 재킷을 벗어 체온을 조절해요.', Icon: Shirt },
  { label: '신발', name: '편한 운동화', detail: '비 소식이 적어 평소 신는 운동화가 어울려요.', Icon: Footprints },
]

function readPage() {
  return pages.find(({ id }) => window.location.hash === `#${id}`)?.id ?? 'outfit'
}

type WeatherLocation =
  | { kind: 'region'; region: string }
  | { kind: 'current'; latitude: number; longitude: number }

export default function App() {
  const [page, setPage] = useState(readPage)
  const [location, setLocation] = useState<WeatherLocation | null>(null)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState(false)
  const locationRequest = useRef(0)
  const regionSelect = useRef<HTMLSelectElement>(null)
  const main = useRef<HTMLElement>(null)
  const previousPage = useRef(page)

  useEffect(() => {
    function handleHashChange() {
      setPage(readPage())
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  useEffect(() => {
    if (previousPage.current === page) return
    previousPage.current = page
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [page])

  function requestCurrentLocation() {
    const request = ++locationRequest.current
    setLocating(true)
    setLocationError(false)

    function showRegionFallback() {
      if (request !== locationRequest.current) return
      setLocating(false)
      setLocationError(true)
      regionSelect.current?.focus({ preventScroll: true })
    }

    if (!navigator.geolocation) {
      showRegionFallback()
      return
    }

    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== locationRequest.current) return
      setLocation({ kind: 'current', latitude: coords.latitude, longitude: coords.longitude })
      setLocating(false)
    }, showRegionFallback, { timeout: 8000, maximumAge: 60000 })
  }

  function chooseRegion(region: string) {
    locationRequest.current += 1
    setLocation({ kind: 'region', region })
    setLocating(false)
    setLocationError(false)
  }

  const locationName = location?.kind === 'current' ? '현재 위치' : location?.region ?? sampleWeather.region

  return (
    <>
      <header className="app-header">
        <div className="header-inner container">
          <a className="brand" href="#outfit">
            <span className="brand-icon"><Sun size={21} aria-hidden="true" /></span>
            오늘뭐입지?
          </a>
          <nav className="navigation" aria-label="주 메뉴">
            {pages.map(({ id, label, Icon }) => (
              <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>
                <Icon size={20} aria-hidden="true" />
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="container page" ref={main} tabIndex={-1} aria-labelledby="page-title">
        {page === 'outfit' && (
          <>
            <div className="page-heading">
              <h1 id="page-title">오늘의 옷차림</h1>
              <span className="sample-label">예시 데이터</span>
            </div>

            <div className="location-controls">
              <button className="locate-button" type="button" onClick={requestCurrentLocation} disabled={locating}>
                <LocateFixed size={17} aria-hidden="true" />
                {locating ? '위치 확인 중…' : '현재 위치 사용'}
              </button>
              <div className="region-select">
                <select
                  ref={regionSelect}
                  aria-label="지역 선택"
                  aria-describedby={locationError ? 'location-status' : undefined}
                  value={location?.kind === 'region' ? location.region : ''}
                  onChange={(event) => chooseRegion(event.target.value)}
                >
                  <option value="" disabled>지역 선택</option>
                  {regions.map((region) => <option key={region}>{region}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </div>
            </div>
            <div id="location-status" className="location-status" role="status">
              {locationError && '현재 위치를 확인할 수 없어요. 지역을 선택해 주세요.'}
              {!locationError && location?.kind === 'current' && '현재 위치를 확인했어요.'}
            </div>

            <section className="weather-card" aria-label="오늘 날씨">
              <p className="weather-location"><MapPin size={17} aria-hidden="true" />{locationName}</p>
              <div className="weather-reading">
                <strong>{sampleWeather.temperature}<span>°</span></strong>
                <span className="weather-condition"><Sun size={19} aria-hidden="true" />{sampleWeather.condition}</span>
              </div>
              <div className="weather-details">
                <span>최고 {sampleWeather.high}° · 최저 {sampleWeather.low}°</span>
                <span><CloudRain size={17} aria-hidden="true" />강수 확률 {sampleWeather.rainChance}%</span>
              </div>
            </section>

            <section className="outfit-section" aria-labelledby="outfit-title">
              <div className="section-heading">
                <h2 id="outfit-title">오늘의 추천 조합</h2>
                <p>쌀쌀한 아침엔 겉옷을 걸치고, 한낮엔 가볍게 입어 보세요.</p>
              </div>
              <ul className="outfit-list">
                {outfitItems.map(({ label, name, detail, Icon }) => (
                  <li className="outfit-item" key={label}>
                    <span className="item-icon"><Icon size={24} aria-hidden="true" /></span>
                    <div>
                      <p className="item-category">{label}</p>
                      <h3>{name}</h3>
                      <p className="item-detail">{detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {page === 'news' && (
          <>
            <div className="page-heading">
              <h1 id="page-title">오늘의 뉴스</h1>
              <span className="sample-label">예시 기사</span>
            </div>
            <ul className="news-list">
              {sampleNews.map(({ category, title, summary }) => (
                <li key={title}>
                  <article>
                    <p className="item-category">{category}</p>
                    <h2>{title}</h2>
                    <p className="item-detail">{summary}</p>
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}

        {page === 'records' && (
          <>
            <div className="page-heading"><h1 id="page-title">내 기록</h1></div>
            <section className="records-panel" aria-labelledby="records-title">
              <span className="item-icon"><LockKeyhole size={24} aria-hidden="true" /></span>
              <h2 id="records-title">로그인이 필요해요</h2>
              <p>내 옷차림을 저장하고 다시 보려면 로그인해 주세요.</p>
              <p className="records-note">로그인과 기록 기능은 연결 예정입니다.</p>
            </section>
          </>
        )}
      </main>
    </>
  )
}
