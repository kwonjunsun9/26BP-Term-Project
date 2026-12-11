import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, CloudSun, MapPin, Newspaper, Shirt } from 'lucide-react'
import { onAuthStateChanged } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { findAdministrativeDistrict } from './administrativeDistrict'
import character from './assets/wow-character.svg'
import wordmark from './assets/wow-wordmark.webp'
import LoginMenu from './LoginMenu'
import { auth } from './firebase'
import OutfitDate from './outfit/OutfitDate'
import OutfitPanel from './outfit/OutfitPanel'
import NewsPage from './news/NewsPage'
import SiteFooter from './SiteFooter'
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
  if (hash === '#records') return 'outfit'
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
  const [user, setUser] = useState<User | null | undefined>(auth ? undefined : null)
  const [pendingOutfitUid, setPendingOutfitUid] = useState<string>()
  const [{ page, swipeDirection }, setNavigation] = useState<{
    page: Page
    swipeDirection: SwipeDirection | null
  }>(() => ({ page: readRoute(), swipeDirection: null }))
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
    if (auth) return onAuthStateChanged(auth, setUser)
  }, [])

  useEffect(() => {
    function handleHashChange() {
      const nextPage = readRoute()
      const swipe = pendingSwipe.current
      pendingSwipe.current = null
      setNavigation({ page: nextPage, swipeDirection: swipe?.page === nextPage ? swipe.direction : null })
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
    const target = event.nativeEvent.composedPath().find(node => node instanceof Element)
    if (!(target instanceof Element) || target.closest(
      'a, button, input, select, textarea, [data-hourly-swipe], .forecast-icon-guide, .weather-source-popup, [data-outfit-scroll], dialog, .press-strip, .trend-list.swipeable',
    )) return
    const forecastScroller = target.closest('.weekly-forecast-scroll')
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
    if (page === 'news' || !checkingPermission || locationRequest.current !== 0) return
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
  const newsHome = new URLSearchParams(window.location.search).has('keyword')
    ? window.location.pathname + '#news'
    : '#news'

  // 날짜·지역 캡슐: PC는 제목 옆, 모바일은 말풍선 아래에 보입니다(같은 내용을 두 곳에 두고 CSS로 하나만 보여 줌).
  const outfitHeadingMeta = (
    <div className="outfit-heading-meta">
      <OutfitDate />
      <span className="outfit-location" data-locating={locating || checkingPermission || undefined}>
        <MapPin size={16} aria-hidden="true" />
        {displayedLocation.district}
      </span>
    </div>
  )

  return (
    <>
      <header className="app-header">
        <div className="header-inner container">
          <a className="brand" href="#weather" aria-label="WOW" lang="en" translate="no">
            <img className="brand-character" src={character} width={120} height={120} alt="" />
            <img className="brand-wordmark" src={wordmark} width={793} height={258} alt="" />
          </a>
          <div className="header-actions">
            <nav className="navigation" aria-label="주 메뉴">
              {pages.map(({ id, label, Icon }) => (
                <a key={id} href={id === 'news' ? newsHome : `#${id}`} lang="en" aria-current={page === id ? 'page' : undefined}>
                  <span className="navigation-icon" aria-hidden="true"><Icon /></span>
                  {label}
                </a>
              ))}
            </nav>
            <LoginMenu user={user} />
          </div>
        </div>
      </header>

      <main
        key={page}
        className={`container page ${page}-page`}
        ref={main}
        tabIndex={-1}
        aria-label={page === 'news' ? '오늘의 뉴스' : undefined}
        aria-labelledby={page === 'news' ? undefined : 'page-title'}
        data-swipe={swipeDirection ?? undefined}
        onTouchStart={startSwipe}
        onTouchEnd={endSwipe}
        onTouchCancel={() => { swipeStart.current = null }}
      >
        {page === 'weather' && (
          <>
            <div className="page-heading weather-heading">
              <div className="page-title-group">
                <img className="page-character" src={character} width={120} height={120} alt="" />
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
                  <MapPin size={26} aria-hidden="true" />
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
          </>
        )}

        {page === 'outfit' && (
          <>
            <div className="page-heading">
              <div className="page-title-group">
                <img className="page-character" src={character} width={120} height={120} alt="" />
                <h1 id="page-title">오늘의 옷차림</h1>
              </div>
              {outfitHeadingMeta}
            </div>

            {user === undefined ? <p role="status">로그인 상태를 확인하고 있어요.</p> : (
              <OutfitPanel
                headingMeta={outfitHeadingMeta}
                key={user ? `account:${user.uid}` : 'guest'}
                uid={user?.uid}
                resumeAfterLogin={Boolean(user && user.uid === pendingOutfitUid)}
                onOutfitLogin={setPendingOutfitUid}
                position={weatherPosition}
                fallbackAttempt={fallbackAttempt}
              />
            )}
          </>
        )}

        {page === 'news' && <NewsPage />}
      </main>
      <SiteFooter />
    </>
  )
}
