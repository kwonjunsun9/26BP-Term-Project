import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BookOpen, ChevronDown, CloudSun, LocateFixed,
  LockKeyhole, Newspaper, Shirt,
} from 'lucide-react'
import { findAdministrativeDistrict } from './administrativeDistrict'
import wonWordmark from './assets/won-wordmark.webp'
import LoginMenu from './LoginMenu'
import { sampleNews, sampleOutfits } from './sampleData'
import WeatherPanel from './WeatherPanel'
import { isWeatherRegion, toWeatherPosition, weatherRegions } from './weather'
import type { TouchEvent } from 'react'
import type { WeatherPosition, WeatherRegion } from './weather'

const pages = [
  { id: 'weather', label: 'Weather', Icon: CloudSun },
  { id: 'outfit', label: 'Outfit', Icon: Shirt },
  { id: 'news', label: 'News', Icon: Newspaper },
] as const

type Page = (typeof pages)[number]['id']
type SwipeDirection = 'next' | 'previous'

function readRoute() {
  const hash = window.location.hash
  if (hash === '#records') return 'records'
  return pages.find(({ id }) => hash === `#${id}`)?.id ?? 'weather'
}

const regionPreferenceKey = 'today-outfit.weather-region'

function readSelectedRegion(): WeatherRegion {
  try {
    const region = localStorage.getItem(regionPreferenceKey)
    if (isWeatherRegion(region)) return region
  } catch {
    // The selected region is still available for the current session.
  }
  return '서울'
}

export default function App() {
  const [{ route, swipeDirection }, setNavigation] = useState<{
    route: ReturnType<typeof readRoute>
    swipeDirection: SwipeDirection | null
  }>(() => ({ route: readRoute(), swipeDirection: null }))
  const recordsOpen = route === 'records'
  const page = recordsOpen ? 'outfit' : route
  const [selectedRegion, setSelectedRegion] = useState(readSelectedRegion)
  const [location, setLocation] = useState<(WeatherPosition & { district: string }) | null>(null)
  const [checkingPermission, setCheckingPermission] = useState(true)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [fallbackAttempt, setFallbackAttempt] = useState(0)
  const locationRequest = useRef(0)
  const regionSelect = useRef<HTMLSelectElement>(null)
  const main = useRef<HTMLElement>(null)
  const previousPage = useRef(page)
  const swipeStart = useRef<{ x: number; y: number; identifier: number } | null>(null)
  const pendingSwipe = useRef<{ page: Page; direction: SwipeDirection } | null>(null)

  useEffect(() => {
    function handleHashChange() {
      const nextRoute = readRoute()
      const swipe = pendingSwipe.current
      pendingSwipe.current = null
      setNavigation({ route: nextRoute, swipeDirection: swipe?.page === nextRoute ? swipe.direction : null })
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

  function startSwipe(event: TouchEvent<HTMLElement>) {
    swipeStart.current = null
    if (!window.matchMedia('(max-width: 46rem)').matches || event.touches.length !== 1) return
    if (!(event.target instanceof Element) || event.target.closest(
      'a, button, input, select, textarea, [data-hourly-swipe], .forecast-icon-guide, .weather-source-popup',
    )) return
    const forecastScroller = event.target.closest('.weekly-forecast-scroll')
    if (forecastScroller && forecastScroller.scrollWidth > forecastScroller.clientWidth) return

    const { clientX, clientY, identifier } = event.touches[0]
    swipeStart.current = { x: clientX, y: clientY, identifier }
  }

  function endSwipe(event: TouchEvent<HTMLElement>) {
    const start = swipeStart.current
    swipeStart.current = null
    const touch = event.changedTouches[0]
    if (!start || touch?.identifier !== start.identifier || event.touches.length) return

    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 48 || Math.abs(dx) < 1.4 * Math.abs(dy)) return

    const offset = dx < 0 ? 1 : -1
    const next = pages[pages.findIndex(({ id }) => id === page) + offset]
    if (!next) return

    pendingSwipe.current = { page: next.id, direction: offset > 0 ? 'next' : 'previous' }
    window.location.hash = next.id
  }

  const requestCurrentLocation = useCallback((focusRegionOnError = true) => {
    const request = ++locationRequest.current
    setCheckingPermission(false)
    setLocating(true)
    setLocationError('')

    function showRegionFallback(message = '위치를 확인하지 못해 선택한 지역의 날씨를 보여드려요.') {
      if (request !== locationRequest.current) return
      setLocating(false)
      setLocationError(message)
      setLocation(null)
      setFallbackAttempt((previous) => previous + 1)
      if (focusRegionOnError) regionSelect.current?.focus({ preventScroll: true })
    }

    if (!navigator.geolocation) {
      showRegionFallback()
      return
    }

    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      if (request !== locationRequest.current) return

      const { latitude, longitude } = coords
      const position = toWeatherPosition(latitude, longitude)
      if (!position) {
        showRegionFallback('현재 위치가 조회 범위를 벗어나 선택한 지역의 날씨를 보여드려요.')
        return
      }

      const district = await findAdministrativeDistrict(latitude, longitude).catch(() => ({
        name: '현재 위치', areaNo: undefined,
      }))
      if (request !== locationRequest.current) return
      if (!district) {
        showRegionFallback('현재 위치의 행정구역을 찾지 못해 선택한 지역의 날씨를 보여드려요.')
        return
      }

      setLocation({ ...position, district: district.name, areaNo: district.areaNo })
      setLocating(false)
    }, () => showRegionFallback(), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 })
  }, [])

  useEffect(() => {
    if (page !== 'weather' || !checkingPermission || locationRequest.current !== 0) return
    let active = true

    async function locateIfAllowed() {
      const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => undefined)
      if (!active || locationRequest.current !== 0) return
      if (permission?.state === 'granted') requestCurrentLocation(false)
      else setCheckingPermission(false)
    }

    void locateIfAllowed()
    return () => { active = false }
  }, [page, checkingPermission, requestCurrentLocation])

  function chooseRegion(region: WeatherRegion) {
    locationRequest.current += 1
    setSelectedRegion(region)
    setLocation(null)
    setCheckingPermission(false)
    setLocating(false)
    setLocationError('')
    try {
      localStorage.setItem(regionPreferenceKey, region)
    } catch {
      // Browsers may block storage.
    }
  }

  const displayedLocation = location ?? weatherRegions[selectedRegion]
  const weatherPosition = locating || checkingPermission ? null : displayedLocation

  return (
    <>
      <header className="app-header">
        <div className="header-inner container">
          <a className="brand" href="#weather" aria-label="WON" lang="en" translate="no">
            <img className="brand-wordmark" src={wonWordmark} width={696} height={258} alt="" />
          </a>
          <div className="header-actions">
            <nav className="navigation" aria-label="주 메뉴">
              {pages.map(({ id, label, Icon }) => (
                <a key={id} href={`#${id}`} lang="en" aria-current={page === id ? 'page' : undefined}>
                  <span className="navigation-icon" aria-hidden="true"><Icon /></span>
                  {label}
                </a>
              ))}
            </nav>
            <LoginMenu />
          </div>
        </div>
      </header>

      <main
        key={page}
        className={page === 'weather' ? 'container page weather-page' : 'container page'}
        ref={main}
        tabIndex={-1}
        aria-labelledby="page-title"
        data-swipe={swipeDirection ?? undefined}
        onTouchStart={startSwipe}
        onTouchEnd={endSwipe}
        onTouchCancel={() => { swipeStart.current = null }}
      >
        {page === 'weather' && (
          <>
            <div className="page-heading weather-heading">
              <div className="page-title-group">
                <h1 id="page-title">{displayedLocation.district}</h1>
                <button
                  className="locate-button"
                  type="button"
                  aria-label="현재 위치 확인"
                  title="현재 위치 확인"
                  aria-busy={locating}
                  onClick={() => requestCurrentLocation()}
                  disabled={locating}
                >
                  <LocateFixed size={22} aria-hidden="true" />
                </button>
              </div>
              <div className="region-select">
                <select
                  ref={regionSelect}
                  aria-label="지역 선택"
                  aria-describedby={locationError ? 'location-status' : undefined}
                  value={locating || checkingPermission || location ? 'current' : selectedRegion}
                  onChange={(event) => {
                    if (event.target.value === 'current') requestCurrentLocation()
                    else if (isWeatherRegion(event.target.value)) chooseRegion(event.target.value)
                  }}
                >
                  <option value="current" disabled={locating}>현재 위치</option>
                  {Object.keys(weatherRegions).map((region) => <option key={region}>{region}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </div>
            </div>
            <div id="location-status" className="location-status" role="status">
              {locating && '현재 위치를 확인하고 있어요.'}
              {locationError}
            </div>

            <WeatherPanel position={weatherPosition} fallbackAttempt={fallbackAttempt} />
            {displayedLocation.district !== '현재 위치' && (
              <p className="location-credit">
                행정동 경계 <a href="https://sgis.kostat.go.kr">SGIS</a> (공공누리 제1유형) ·{' '}
                <a href="https://github.com/vuski/admdongkor">vuski/admdongkor</a> ·{' '}
                <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
              </p>
            )}
          </>
        )}

        {page === 'outfit' && (
          <>
            <div className="page-heading">
              <h1 id="page-title">오늘의 옷차림</h1>
              <a
                className="records-link"
                href={recordsOpen ? '#outfit' : '#records'}
                aria-controls="records-panel"
                aria-expanded={recordsOpen}
              >
                <BookOpen size={18} aria-hidden="true" />내 기록
              </a>
            </div>

            <section className="records-panel" id="records-panel" aria-labelledby="records-title" hidden={!recordsOpen}>
              <span className="item-icon"><LockKeyhole size={21} aria-hidden="true" /></span>
              <div>
                <h2 id="records-title">로그인이 필요해요</h2>
                <p className="records-note">로그인 기능을 준비하고 있어요.</p>
              </div>
            </section>

            <ul className="outfit-list">
              {sampleOutfits.map(({ title, pieces }) => (
                <li className="outfit-card" key={title}>
                  <h2>{title}</h2>
                  <dl className="outfit-pieces">
                    {pieces.map(({ category, name, color, swatch }) => (
                      <div className="outfit-piece" key={category}>
                        <dt>{category}</dt>
                        <dd>
                          <span className="outfit-piece-name">{name}</span>
                          <span className="outfit-color">
                            <span className="outfit-swatch" style={{ backgroundColor: swatch }} aria-hidden="true" />
                            {color}
                          </span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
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
      </main>
    </>
  )
}
