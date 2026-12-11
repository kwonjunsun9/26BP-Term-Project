import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { ChevronDown, CloudSun, MapPin, Newspaper, Shirt } from 'lucide-react'
import { onAuthStateChanged } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { findAdministrativeDistrict } from './administrativeDistrict'
import character from './assets/wow-character.svg'
import wordmark from './assets/wow-wordmark.webp'
import LoginMenu from './LoginMenu'
import { auth } from './firebase'
import { shouldReloadOnAuthChange } from './auth'
import OutfitDate from './outfit/OutfitDate'
import OutfitPanel from './outfit/OutfitPanel'
import OutfitNotices, { useOutfitNotices } from './outfit/OutfitNotices'
import NewsPage from './news/NewsPage'
import SiteFooter from './SiteFooter'
import WeatherPanel from './WeatherPanel'
import { isWeatherRegion, toWeatherPosition, weatherRegions } from './weather'
import type { WeatherPosition, WeatherRegion } from './weather'

const pages = [
  { id: 'weather', label: 'Weather', Icon: CloudSun },
  { id: 'outfit', label: 'Outfit', Icon: Shirt },
  { id: 'news', label: 'News', Icon: Newspaper },
] as const

type Page = (typeof pages)[number]['id']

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
  const [page, setPage] = useState<Page>(readRoute)
  const [selectedRegion, setSelectedRegion] = useState(readSelectedRegion)
  const [location, setLocation] = useState<(WeatherPosition & { district: string }) | null>(null)
  const [checkingPermission, setCheckingPermission] = useState(true)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [fallbackAttempt, setFallbackAttempt] = useState(0)
  // 위치를 못 찾았다는 안내는 제목 아래 글 대신 옷차림 화면과 같은 상단 팝업으로 잠깐 보여 준다.
  const { notices: locationNotices, addNotice: addLocationNotice } = useOutfitNotices()
  const showLocationNotice = useEffectEvent(() => {
    if (locationError) addLocationNotice({ text: locationError, detail: '선택한 지역의 날씨를 보여줍니다.', icon: 'location' })
  })
  useEffect(() => { if (fallbackAttempt) showLocationNotice() }, [fallbackAttempt])
  const locationRequest = useRef(0)
  const regionSelect = useRef<HTMLSelectElement>(null)
  const main = useRef<HTMLElement>(null)
  const previousPage = useRef(page)
  // 모바일 상단 ☰ 메뉴(시안 18차 A). PC에서는 버튼이 숨겨지고 메뉴가 늘 보인다.
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const header = useRef<HTMLElement>(null)

  useEffect(() => {
    if (auth) return onAuthStateChanged(auth, (next) => {
      // 로그인·로그아웃 직후에는 계정 정보를 그리지 않고 바로 새로고침한다.
      if (shouldReloadOnAuthChange()) {
        window.location.reload()
        return
      }
      setUser(next)
    })
  }, [])

  useEffect(() => {
    setMenuOpen(false)
  }, [page])

  useEffect(() => {
    if (!menuOpen) return
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuButton.current?.focus()
    }
    // 화면이 PC 너비로 넓어지면 열린 상태를 정리한다.
    const desktop = window.matchMedia('(min-width: 46.0625rem)')
    function closeOnDesktop() { if (desktop.matches) setMenuOpen(false) }
    // 메뉴 바깥을 누르면 닫고, 그 누름은 아래 화면에 전달하지 않는다.
    // (예전에는 화면 전체를 덮는 고정 막을 썼는데, Safari(iOS 26)가 화면 아래 끝에 닿은 고정 요소를 보고
    //  하단 주소창 둘레를 상단바와 같은 검은색으로 칠해서 막을 없앴다.)
    function closeOnOutsideClick(event: MouseEvent) {
      if (header.current?.contains(event.target as Node)) return
      event.preventDefault()
      event.stopPropagation()
      setMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    window.addEventListener('click', closeOnOutsideClick, true)
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      window.removeEventListener('click', closeOnOutsideClick, true)
      desktop.removeEventListener('change', closeOnDesktop)
    }
  }, [menuOpen])

  useEffect(() => {
    function handleHashChange() {
      setPage(readRoute())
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

  const requestCurrentLocation = useCallback((focusRegionOnError = true) => {
    const request = ++locationRequest.current
    setCheckingPermission(false)
    setLocating(true)
    setLocationError('')

    function showRegionFallback(message = '위치를 확인하지 못했습니다.') {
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
        showRegionFallback('현재 위치가 조회 범위를 벗어났습니다.')
        return
      }

      const district = await findAdministrativeDistrict(latitude, longitude).catch(() => ({
        name: '현재 위치', areaNo: undefined,
      }))
      if (request !== locationRequest.current) return
      if (!district) {
        showRegionFallback('현재 위치의 행정구역을 찾지 못했습니다.')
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
      <header ref={header} className="app-header" data-menu-open={menuOpen || undefined}>
        <div className="header-inner container">
          {/* 로고는 사이트 첫 주소로 간다(검색어·#화면 표시를 모두 지운 메인 화면). */}
          <a className="brand" href="/" aria-label="WOW" lang="en" translate="no">
            <img className="brand-character" src={character} width={120} height={120} alt="" />
            <img className="brand-wordmark" src={wordmark} width={793} height={258} alt="" />
          </a>
          <div className="header-actions">
            <button ref={menuButton} className="menu-toggle" type="button" aria-label="주 메뉴"
              aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen((open) => !open)}>
              <svg className="menu-toggle-icon" viewBox="0 0 24 24" aria-hidden="true">
                <line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>
            <nav className="navigation" id="main-navigation" aria-label="주 메뉴">
              {pages.map(({ id, label, Icon }) => (
                <a key={id} href={id === 'news' ? newsHome : `#${id}`} lang="en" aria-current={page === id ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}>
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
            </div>
            <div className="location-toast">
              <OutfitNotices notices={locationNotices} pending={false} onUndo={() => {}} />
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
