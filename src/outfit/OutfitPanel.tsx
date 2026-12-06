import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { BriefcaseBusiness, Footprints, Heart, Info, Pencil, Plus, RefreshCw, Shirt, Star, X } from 'lucide-react'
import type { WeatherPosition } from '../weather'
import OutfitCarousel from './OutfitCarousel'
import OutfitCalendar, { OutfitRecordHeading, outfitRecordDateLabel } from './OutfitCalendar'
import { OutfitPhoto, OutfitPieces, RecommendationIcon, catalogPhotoStyle } from './OutfitCardContent'
import OutfitEditor from './OutfitEditor'
import type { OutfitDraft } from './OutfitEditor'
import OutfitWeather, { useOutfitWeather } from './OutfitWeather'
import useOutfitHorizontalDrag from './useOutfitHorizontalDrag'
import { advanceOutfitRound, findRecordedOutfit, matchingCatalogPhoto, outfitDisplayTitle, readOutfitRound, readOutfitStore, sameOutfitPieces, writeOutfitStore } from './outfitStore'
import type { OutfitList, OutfitRecord, OutfitStore, PersonalOutfit } from './outfitStore'
import { getOutfitRecommendation, outfitStyles, pieceKinds, replaceOutfitRecommendation } from './recommendation'
import type { OutfitStyle, OutfitTab, RecommendedOutfit } from './recommendation'
import './outfit.css'
import './outfit-calendar.css'

function RecommendationToggle({ enabled, cardsId, onToggle }: {
  enabled: boolean
  cardsId: string
  onToggle: () => void
}) {
  const id = useId()
  const [showInfo, setShowInfo] = useState(false)
  const infoButton = useRef<HTMLButtonElement>(null)
  const infoBubble = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!showInfo || !infoButton.current || !infoBubble.current) return
    const button = infoButton.current
    const bubble = infoBubble.current
    const group = button.parentElement!
    const controls = group.parentElement!

    function positionBubble() {
      const bounds = group.getBoundingClientRect()
      const trigger = button.getBoundingClientRect()
      const width = bubble.getBoundingClientRect().width
      const gutter = 12
      const right = Math.min(bounds.right, document.documentElement.clientWidth - gutter)
      const left = Math.max(gutter, right - width)
      bubble.dataset.placement = controls.getBoundingClientRect().bottom > bounds.bottom + 8 ? 'above' : 'below'
      bubble.style.left = `${left - bounds.left}px`
      bubble.style.setProperty('--outfit-ai-arrow', `${trigger.left + trigger.width / 2 - left}px`)
    }

    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !button.contains(event.target) && !bubble.contains(event.target)) setShowInfo(false)
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) setShowInfo(false)
    }

    positionBubble()
    const resizeObserver = new ResizeObserver(positionBubble)
    resizeObserver.observe(controls)
    resizeObserver.observe(bubble)
    window.addEventListener('resize', positionBubble)
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', positionBubble)
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [showInfo])

  return (
    <div className="outfit-toggle-group">
      <button type="button" className="outfit-toggle" role="switch" aria-checked={enabled} aria-controls={cardsId} onClick={onToggle}>
        <RecommendationIcon gradientId={id + '-gradient'} />
        <span className="outfit-ai-label">AI 추천 코디</span>
        <span className="outfit-toggle-track" aria-hidden="true" />
      </button>
      <button
        type="button" className="outfit-ai-info-button" ref={infoButton} aria-label="AI 추천 코디 안내"
        aria-expanded={showInfo} aria-controls={id + '-info'} aria-describedby={showInfo ? id + '-info' : undefined}
        onClick={() => setShowInfo((open) => !open)}
      ><Info size={16} aria-hidden="true" /></button>
      <div id={id + '-info'} className="outfit-ai-info-bubble" ref={infoBubble} hidden={!showInfo}>
        AI가 기온과 상황에 맞는 의상을 추천합니다.
      </div>
    </div>
  )
}

function HoodieIcon() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 8c0-4 1.5-6 4-6s4 2 4 6l4 2 2 9h-4l-2-4v6H8v-6l-2 4H2l2-9zm0 0 4 3 4-3" /></svg>
}

function JacketIcon() {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 4-4 2-2 13 4 1 2-8-1 9h10l-1-9 2 8 4-1-2-13-4-2m-8 0 4 12 4-12zm4 12v5" /></svg>
}

const tabIcons = { daily: Shirt, work: BriefcaseBusiness, relaxed: HoodieIcon, date: Heart, formal: JacketIcon, sport: Footprints, favorites: Star }
const tabs = [...Object.entries(outfitStyles), ['favorites', '즐겨찾기']] as [OutfitTab, string][]
type EditorSession = { initial: OutfitDraft } & (
  | { source: OutfitList; editing?: string; favorite: boolean }
  | { source: 'record'; date: string }
)
type OutfitEntry = { suggestion?: RecommendedOutfit; index?: number; outfit?: PersonalOutfit }

type ReplacementSet = { key: string; outfits: RecommendedOutfit[]; round: number }
type ReplacementsByTab = Partial<Record<OutfitTab, ReplacementSet>>

function newOutfitId() {
  return crypto.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2))
}

function OutfitTabs({ id, tab, onChange }: { id: string; tab: OutfitTab; onChange: (tab: OutfitTab) => void }) {
  const tabDrag = useOutfitHorizontalDrag()
  return (
    <div className="outfit-tabs" role="tablist" aria-label="옷차림 스타일" data-outfit-scroll {...tabDrag} onKeyDown={(event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const index = tabs.findIndex(([key]) => key === tab)
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
      const next = tabs[nextIndex][0]
      onChange(next)
      document.getElementById(id + '-tab-' + next)?.focus()
    }}>
      {tabs.map(([key, label]) => {
        const Icon = tabIcons[key]
        return (
          <button key={key} id={id + '-tab-' + key} type="button" role="tab" aria-controls={id + '-panel'}
            aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} onClick={() => onChange(key)}>
            <Icon />{label}
          </button>
        )
      })}
    </div>
  )
}

function CalendarDialog({ date, detail, onClose, children }: {
  date: string
  detail: boolean
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useLayoutEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  return (
    <dialog ref={dialog} className={`outfit-dialog ${detail ? 'outfit-record-dialog' : 'outfit-picker-dialog'}`}
      aria-labelledby={heading} aria-describedby={heading + '-date'}
      onClose={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="outfit-dialog-heading">
        <div>
          <p className="outfit-dialog-date" id={heading + '-date'}>{outfitRecordDateLabel(date)}</p>
          <h2 id={heading}>{detail ? '옷차림 기록' : '기록할 코디 선택'}</h2>
        </div>
        <button type="button" className="outfit-dialog-close outfit-editor-close" aria-label="닫기" onClick={() => dialog.current?.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export default function OutfitPanel({ district, position, fallbackAttempt }: {
  district: string
  position: WeatherPosition | null
  fallbackAttempt: number
}) {
  const id = useId()
  const [store, setStore] = useState(readOutfitStore)
  const [todayTab, setTodayTab] = useState<OutfitTab>('daily')
  const [pickerTab, setPickerTab] = useState<OutfitTab>('daily')
  const [rounds, setRounds] = useState(() => ({ today: readOutfitRound('today'), picker: readOutfitRound('picker') }))
  const [replacements, setReplacements] = useState<Record<OutfitList, ReplacementsByTab>>({ today: {}, picker: {} })
  const [editor, setEditor] = useState<EditorSession | null>(null)
  const [calendarDate, setCalendarDate] = useState<string | null>(null)
  const calendarId = id + '-calendar'
  const record = calendarDate ? store.records[calendarDate] : undefined
  const [status, setStatus] = useState({ text: '', visible: false })
  const weather = useOutfitWeather(position, fallbackAttempt)
  const feelsLike = weather.current?.feelsLike
  const recommendationWeather = {
    feelsLike,
    pm10Grade: weather.current?.airQuality?.pm10?.grade,
    windSpeed: weather.current?.windSpeed,
    rainfall: weather.rainfall,
  }
  const hasTemperature = feelsLike != null && Number.isFinite(feelsLike)
  const todayRecommendations = getListRecommendations('today', todayTab)

  function preferencesFor(source: OutfitList) {
    return source === 'today' ? store : store.pickerPreferences
  }

  function getListRecommendations(source: OutfitList, tab: OutfitTab) {
    const { gender } = preferencesFor(source)
    const settings = { style: tab === 'favorites' ? null : tab, gender, round: rounds[source] }
    const recommendation = getOutfitRecommendation(recommendationWeather, settings)
    const key = `${gender}:${tab}:${feelsLike}:${recommendation.outfits.map(({ id }) => id).join(',')}`
    const saved = replacements[source][tab]
    const activeReplacements = saved?.key === key ? saved : undefined
    return { settings, recommendation, key, activeReplacements, currentOutfits: activeReplacements?.outfits ?? recommendation.outfits }
  }

  function commit(next: OutfitStore, message = '') {
    setStore(next)
    const saved = writeOutfitStore(next)
    setStatus({ text: saved ? message : `${message} 브라우저 저장 공간에 기록하지 못해 현재 화면에만 반영됐어요.`.trim(), visible: !saved })
  }

  function updatePreferences(source: OutfitList, changes: Partial<OutfitStore['pickerPreferences']>) {
    commit(source === 'today' ? { ...store, ...changes } : { ...store, pickerPreferences: { ...store.pickerPreferences, ...changes } })
  }

  function toggleRecommendations(source: OutfitList, tab: OutfitTab) {
    const enabled = !preferencesFor(source).recommendations
    if (enabled) {
      const { settings, recommendation, currentOutfits } = getListRecommendations(source, tab)
      const previousIds = new Set(currentOutfits.map(({ id }) => id))
      let nextRound = advanceOutfitRound(source, recommendation.canRefresh ? currentOutfits.length : 1)
      while (recommendation.canRefresh && getOutfitRecommendation(recommendationWeather, {
        ...settings, round: nextRound,
      }).outfits.every(({ id }) => previousIds.has(id))) {
        nextRound = advanceOutfitRound(source)
      }
      setRounds((previous) => ({ ...previous, [source]: nextRound }))
      setReplacements((previous) => ({ ...previous, [source]: {} }))
    }
    updatePreferences(source, { recommendations: enabled })
  }

  function refreshCard(source: OutfitList, tab: OutfitTab, index: number) {
    const { recommendation, key, activeReplacements, currentOutfits, settings } = getListRecommendations(source, tab)
    if (feelsLike == null || tab === 'favorites' || !recommendation.canRefresh) return
    const nextRound = (activeReplacements?.round ?? settings.round) + 1
    const replacement = replaceOutfitRecommendation(feelsLike, tab, settings.gender, currentOutfits, nextRound, currentOutfits[index]?.id)
    if (!replacement) {
      setStatus({ text: '이 카드를 바꿀 다른 추천 코디가 없어요.', visible: true })
      return
    }
    const next = {
      key,
      outfits: currentOutfits.map((outfit, slot) => slot === index ? replacement : outfit),
      round: nextRound,
    }
    setReplacements((previous) => ({ ...previous, [source]: { ...previous[source], [tab]: next } }))
    setStatus({ text: `${index + 1}번 추천 코디를 바꿨어요.`, visible: false })
  }

  function suggestionDraft(tab: OutfitTab, suggestion?: RecommendedOutfit): OutfitDraft {
    return {
      title: '',
      style: tab === 'favorites' ? suggestion?.styles[0] ?? 'daily' : tab,
      pieces: suggestion?.pieces ?? {},
      photo: '',
      catalogPhoto: suggestion && { sheet: suggestion.sheet, slot: suggestion.slot, shoeName: suggestion.pieces.shoes?.[0] ?? '' },
    }
  }

  function startAdding(source: OutfitList, tab: OutfitTab, suggestion?: RecommendedOutfit) {
    setEditor({
      source,
      initial: suggestionDraft(tab, suggestion),
      favorite: source === 'today' && tab === 'favorites',
    })
  }

  function saveOutfit(draft: OutfitDraft) {
    if (!editor) return
    if (editor.source === 'record') {
      const previous = store.records[editor.date]
      if (previous) {
        const linked = findRecordedOutfit(previous, store.outfits)
        const outfitId = linked?.id ?? newOutfitId()
        const showDefaultTitle = Boolean(previous.showDefaultTitle)
        commit({
          ...store,
          outfits: linked
            ? store.outfits.map((outfit) => outfit.id === outfitId ? { ...outfit, ...draft, showDefaultTitle: outfit.showDefaultTitle || showDefaultTitle } : outfit)
            : [...store.outfits, { ...draft, id: outfitId, showDefaultTitle }],
          records: { ...store.records, [editor.date]: { ...draft, outfitId, showDefaultTitle } },
        }, linked ? '옷차림 기록과 저장된 코디를 수정했어요.' : '옷차림 기록을 수정하고 코디를 추가했어요.')
      }
      setEditor(null)
      requestAnimationFrame(() => document.getElementById(calendarId + '-edit')?.focus({ preventScroll: true }))
      return
    }
    const outfitId = editor.editing ?? newOutfitId()
    const showDefaultTitle = editor.initial.showDefaultTitle ?? (!editor.editing && Boolean(editor.initial.catalogPhoto))
    const outfit = { ...draft, id: outfitId, showDefaultTitle }
    const favorites = !editor.editing && editor.favorite ? [...store.favorites, outfitId] : store.favorites
    commit({
      ...store,
      outfits: editor.editing
        ? store.outfits.map((current) => current.id === outfitId ? { ...current, ...outfit } : current)
        : [...store.outfits, outfit],
      favorites,
    }, editor.editing ? '코디를 수정했어요.' : editor.favorite ? '코디를 즐겨찾기에 추가했어요.' : '코디를 추가했어요.')
    setEditor(null)
    if (editor.editing) {
      focusOutfit(outfitId, editor.source, false)
      return
    }
    const [tab, setTab] = editor.source === 'today' ? [todayTab, setTodayTab] : [pickerTab, setPickerTab]
    if (tab !== 'favorites' || (editor.source === 'picker' && !favorites.includes(outfitId))) setTab(draft.style)
    focusOutfit(outfitId, editor.source)
  }

  function listId(source: OutfitList) {
    return source === 'today' ? id : id + '-picker'
  }

  function focusOutfit(outfitId: string, source: OutfitList, scroll = true) {
    requestAnimationFrame(() => {
      const prefix = listId(source)
      const card = document.getElementById(prefix + '-' + outfitId)
      const target = card ?? document.getElementById(prefix + '-cards')
      target?.focus({ preventScroll: true })
      if (scroll) card?.scrollIntoView({ block: 'nearest', inline: 'center' })
    })
  }

  function deleteOutfit(outfitId: string, source: OutfitList) {
    commit({
      ...store,
      outfits: store.outfits.filter((outfit) => outfit.id !== outfitId),
      favorites: store.favorites.filter((favorite) => favorite !== outfitId),
    }, '코디를 삭제했어요.')
    requestAnimationFrame(() => document.getElementById(listId(source) + '-cards')?.focus({ preventScroll: true }))
  }

  function addRecommendationFavorite(suggestion: RecommendedOutfit, source: OutfitList, tab: OutfitTab) {
    const { style, catalogPhoto } = suggestionDraft(tab, suggestion)
    const saved = store.outfits.find((outfit) => sameOutfitPieces(outfit.pieces, suggestion.pieces))
    if (saved) {
      const favorite = store.favorites.includes(saved.id)
      const needsPhoto = saved.recommendationId === suggestion.id && !saved.photo && !saved.catalogPhoto
      if (!favorite || needsPhoto) {
        commit({
          ...store,
          outfits: needsPhoto ? store.outfits.map((outfit) => outfit.id === saved.id ? { ...outfit, catalogPhoto } : outfit) : store.outfits,
          favorites: favorite ? store.favorites : [...store.favorites, saved.id],
        }, '코디를 즐겨찾기에 담았어요.')
      }
      focusOutfit(saved.id, source)
      return
    }

    const outfit: PersonalOutfit = {
      id: newOutfitId(),
      title: '',
      style,
      pieces: suggestion.pieces,
      photo: '',
      catalogPhoto,
      recommendationId: suggestion.id,
    }
    commit({
      ...store,
      outfits: [...store.outfits, outfit],
      favorites: [...store.favorites, outfit.id],
    }, '코디를 추가하고 즐겨찾기에 담았어요.')
    focusOutfit(outfit.id, source)
  }

  function changeFavorite(outfitId: string, source: OutfitList, tab: OutfitTab) {
    const saved = store.favorites.includes(outfitId)
    commit({
      ...store,
      favorites: saved ? store.favorites.filter((favorite) => favorite !== outfitId) : [...store.favorites, outfitId],
    }, saved ? '즐겨찾기에서 해제했어요.' : '즐겨찾기에 추가했어요.')
    if (tab === 'favorites' && saved) focusOutfit('add', source)
  }

  function openCalendar(date: string) {
    setPickerTab(todayTab)
    setCalendarDate(date)
  }

  function closeCalendar() {
    const date = calendarDate
    setCalendarDate(null)
    if (date) requestAnimationFrame(() => document.getElementById(`${calendarId}-day-${date}`)?.focus({ preventScroll: true }))
  }

  function recordOutfit({ outfit, suggestion }: OutfitEntry) {
    if (!calendarDate || store.records[calendarDate]) return
    let saved = outfit
    let outfits = store.outfits
    if (!saved && suggestion) {
      const draft = suggestionDraft(pickerTab, suggestion)
      saved = outfits.find((candidate) => {
        if (candidate.style !== draft.style || candidate.photo || !sameOutfitPieces(candidate.pieces, draft.pieces)) return false
        const photo = matchingCatalogPhoto(candidate.pieces, candidate.catalogPhoto)
        return photo?.sheet === suggestion.sheet && photo.slot === suggestion.slot
      })
      if (!saved) {
        saved = { ...draft, showDefaultTitle: true, id: newOutfitId() }
        outfits = [...outfits, saved]
      }
    }
    if (!saved) return
    const snapshot: OutfitRecord = {
      title: saved.title, showDefaultTitle: Boolean(suggestion || saved.showDefaultTitle || saved.recommendationId),
      style: saved.style, pieces: saved.pieces,
      photo: saved.photo, catalogPhoto: saved.catalogPhoto, outfitId: saved.id,
    }
    commit({ ...store, outfits, records: { ...store.records, [calendarDate]: structuredClone(snapshot) } }, '옷차림을 기록했어요.')
    closeCalendar()
  }

  function deleteRecord() {
    if (!calendarDate || !record) return
    const records = { ...store.records }
    delete records[calendarDate]
    commit({ ...store, records }, '옷차림 기록을 삭제했어요.')
    closeCalendar()
  }

  function renderCard(entry: OutfitEntry, source: OutfitList, tab: OutfitTab, canRefresh: boolean) {
    const { suggestion, index, outfit } = entry
    const details = suggestion ?? outfit
    if (!details) return null
    const title = outfit ? outfitDisplayTitle(outfit) : 'AI 추천 코디'
    const label = title || '이름 없는 코디'
    const favorite = Boolean(outfit && store.favorites.includes(outfit.id))
    const pieceDescription = pieceKinds.map((kind) => details.pieces[kind]?.[0]).filter(Boolean).join(', ')
    return (
      <article key={suggestion ? `recommendation-${index}` : details.id} id={listId(source) + '-' + details.id} tabIndex={-1}
        aria-label={suggestion ? `${label}, ${pieceDescription}` : label} className="outfit-card">
        {source === 'picker' && (
          <button type="button" className="outfit-card-select" aria-label={`${outfit?.title || pieceDescription} 코디 기록하기`} onClick={() => recordOutfit(entry)} />
        )}
        <header className="outfit-card-heading">
          {outfit && <button type="button" className="outfit-icon-button outfit-remove" aria-label={`${label} 삭제`} onClick={() => deleteOutfit(outfit.id, source)}><X size={17} aria-hidden="true" /></button>}
          {title && <h2>{suggestion && <RecommendationIcon />}{title}</h2>}
          {suggestion && canRefresh && index !== undefined && (
            <button type="button" className="outfit-icon-button" aria-label={`${index + 1}번 추천 코디 새로고침`} title="이 카드의 추천 코디 새로고침" onClick={() => refreshCard(source, tab, index)}><RefreshCw size={17} aria-hidden="true" /></button>
          )}
          <div className="outfit-card-actions">
            {suggestion && (
              <button type="button" className="outfit-icon-button" aria-label={`${pieceDescription} 추천 코디 불러오기`} aria-haspopup="dialog" title="코디를 불러와 수정하고 저장" onClick={() => startAdding(source, tab, suggestion)}><Pencil size={17} aria-hidden="true" /></button>
            )}
            {outfit && (
              <button type="button" className="outfit-icon-button" aria-label={`${label} 수정`} aria-haspopup="dialog" onClick={() => setEditor({ source, initial: outfit, editing: outfit.id, favorite: false })}><Pencil size={17} aria-hidden="true" /></button>
            )}
            <button
              type="button"
              className="outfit-icon-button outfit-star"
              aria-label={suggestion ? `${pieceDescription} 추천 코디 즐겨찾기 추가` : `${label} 즐겨찾기 ${favorite ? '해제' : '추가'}`}
              aria-pressed={outfit ? favorite : undefined}
              title={favorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
              onClick={() => {
                if (outfit) changeFavorite(outfit.id, source, tab)
                else if (suggestion) addRecommendationFavorite(suggestion, source, tab)
              }}
            ><Star size={20} aria-hidden="true" /></button>
          </div>
        </header>
        <OutfitPhoto pieces={details.pieces} title={outfit?.title} photo={outfit?.photo} catalogPhoto={outfit?.catalogPhoto} suggestion={suggestion} />
        <OutfitPieces pieces={details.pieces} />
        {source === 'picker' && <span className="outfit-card-select-label" aria-hidden="true">이 코디 기록하기</span>}
      </article>
    )
  }

  function renderList(source: OutfitList) {
    const prefix = listId(source)
    const [tab, setTab] = source === 'today' ? [todayTab, setTodayTab] : [pickerTab, setPickerTab]
    const { gender, recommendations } = preferencesFor(source)
    const { recommendation, key, currentOutfits } = source === 'today' ? todayRecommendations : getListRecommendations(source, tab)
    const recommended = recommendations ? currentOutfits : []
    const personal = store.outfits.filter((outfit) => tab === 'favorites'
      ? store.favorites.includes(outfit.id)
      : outfit.style === tab)
    const entries: OutfitEntry[] = [
      ...recommended.map((suggestion, index) => ({ suggestion, index })),
      ...personal.map((outfit) => ({ outfit })),
    ]
    const showRecommendations = recommendations && tab !== 'favorites' && weather.status === 'ready'

    return (
      <>
        <OutfitTabs id={prefix} tab={tab} onChange={setTab} />
        <div className="outfit-toolbar">
          {source === 'today' && showRecommendations && (recommendation.reason || !hasTemperature) && (
            <p>{recommendation.reason || '추천에 필요한 날씨 정보가 부족해요.'}</p>
          )}
          <div className="outfit-recommendation-controls">
            <RecommendationToggle enabled={recommendations} cardsId={prefix + '-cards'} onToggle={() => toggleRecommendations(source, tab)} />
            <div className="outfit-gender" role="group" aria-label="추천 코디 성별">
              {(['men', 'women'] as const).map((option) => (
                <button key={option} type="button" aria-pressed={gender === option} onClick={() => updatePreferences(source, { gender: option })}>
                  {option === 'men' ? '남성' : '여성'}
                </button>
              ))}
            </div>
          </div>
        </div>
        <section id={prefix + '-panel'} role="tabpanel" aria-labelledby={prefix + '-tab-' + tab}>
          {showRecommendations && hasTemperature && !recommended.length && (
            <p className="outfit-empty">이 날씨에 맞는 코디 사진을 준비하고 있어요.</p>
          )}
          <OutfitCarousel id={prefix + '-cards'} key={`${recommendations}:${key}`}>
            {entries.map((entry) => renderCard(entry, source, tab, recommendation.canRefresh))}
            <button id={prefix + '-add'} type="button" className="outfit-add-card" aria-haspopup="dialog" onClick={() => startAdding(source, tab)}>
              <span><span className="outfit-plus"><Plus size={24} aria-hidden="true" /></span>코디 추가</span>
            </button>
          </OutfitCarousel>
        </section>
      </>
    )
  }

  return (
    <div className="outfit-view">
      <OutfitWeather district={district} current={weather.current} status={weather.status} tips={todayRecommendations.recommendation.tips} retry={weather.retry} />
      {renderList('today')}
      <OutfitCalendar id={calendarId} records={store.records} onOpen={openCalendar} />
      <p className={status.visible && !calendarDate ? 'outfit-error' : 'outfit-sr-only'} role="status">{status.text}</p>
      {calendarDate && (
        <CalendarDialog date={calendarDate} detail={Boolean(record)} onClose={closeCalendar}>
          {record ? (
            <>
              <article className="outfit-card">
                <header className="outfit-card-heading">
                  <OutfitRecordHeading record={record} />
                  <div className="outfit-card-actions">
                    <button id={calendarId + '-edit'} type="button" className="outfit-icon-button"
                      aria-label="등록된 코디 수정" aria-haspopup="dialog"
                      onClick={() => setEditor({ source: 'record', date: calendarDate, initial: record })}>
                      <Pencil size={17} aria-hidden="true" />
                    </button>
                  </div>
                </header>
                <OutfitPhoto {...record} />
                <OutfitPieces pieces={record.pieces} />
              </article>
              <footer className="outfit-record-footer">
                <button type="button" className="outfit-record-delete" onClick={deleteRecord}>삭제하기</button>
              </footer>
            </>
          ) : renderList('picker')}
          {status.visible && <p className="outfit-error" role="status">{status.text}</p>}
        </CalendarDialog>
      )}
      {editor && (
        <OutfitEditor
          initial={editor.initial} editing={editor.source === 'record' || Boolean(editor.editing)} colors={store.colors} save={saveOutfit}
          catalogPhotoPreview={catalogPhotoStyle(editor.initial.catalogPhoto)}
          addColor={(color) => { if (!store.colors.includes(color)) commit({ ...store, colors: [...store.colors, color] }) }}
          removeColor={(color) => commit({ ...store, colors: store.colors.filter((item) => item !== color) }, `${color} 색상을 목록에서 삭제했어요.`)}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  )
}
