import { useId, useLayoutEffect, useRef, useState } from 'react'
import { BriefcaseBusiness, Footprints, Heart, Info, Pencil, Plus, RefreshCw, Shirt, Star, X } from 'lucide-react'
import type { WeatherPosition } from '../weather'
import OutfitCarousel from './OutfitCarousel'
import OutfitEditor from './OutfitEditor'
import type { OutfitDraft } from './OutfitEditor'
import OutfitWeather, { useOutfitWeather } from './OutfitWeather'
import useOutfitHorizontalDrag from './useOutfitHorizontalDrag'
import { colorChipStyle } from './outfitColors'
import { advanceOutfitRound, matchingCatalogPhoto, readOutfitRound, readOutfitStore, writeOutfitStore } from './outfitStore'
import type { CatalogPhoto, OutfitStore, PersonalOutfit } from './outfitStore'
import { getOutfitRecommendation, outfitStyles, pieceKinds, pieceLabels, replaceOutfitRecommendation } from './recommendation'
import type { OutfitStyle, OutfitTab, RecommendedOutfit } from './recommendation'
import { outfitPhotoInsets } from './outfitPhotoInsets'
import './outfit.css'

function RecommendationIcon({ gradientId }: { gradientId?: string }) {
  const color = gradientId ? `url(#${gradientId})` : 'currentColor'
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      {gradientId && (
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="10%" x2="100%" y2="90%">
            <stop stopColor="var(--outfit-ai-blue)" />
            <stop offset=".48" stopColor="var(--outfit-ai-indigo)" />
            <stop offset="1" stopColor="var(--outfit-ai-violet)" />
          </linearGradient>
        </defs>
      )}
      <circle cx="9.2" cy="11.6" r="5.8" />
      <path d="m13.5 15.8 4.7 4.7" />
      <path className={gradientId ? 'outfit-ai-spark' : undefined} d="m18 2.8 1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1Z" stroke="none" fill={color} />
    </svg>
  )
}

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
const sheets = import.meta.glob<string>('../assets/outfit-*.webp', { query: '?url', import: 'default', eager: true })

function catalogPhotoStyle(photo?: CatalogPhoto) {
  if (!photo) return
  const sheet = sheets[`../assets/outfit-${photo.sheet}.webp`]
  if (!sheet) return

  const tileSize = 512
  const [left, right, top, bottom] = outfitPhotoInsets[photo.sheet]?.[photo.slot] ?? [2, 2, 2, 2]
  const width = tileSize - left - right
  const height = tileSize - top - bottom
  const sheetWidth = tileSize * 3
  const sheetHeight = tileSize * 2
  const x = (photo.slot % 3) * tileSize + left
  const y = Math.floor(photo.slot / 3) * tileSize + top

  return {
    backgroundImage: `url("${sheet}")`,
    backgroundSize: `${sheetWidth / width * 100}% ${sheetHeight / height * 100}%`,
    backgroundPosition: `${x / (sheetWidth - width) * 100}% ${y / (sheetHeight - height) * 100}%`,
  }
}

type EditorSession = { initial: OutfitDraft; editing?: string; favorite: boolean }
type ReplacementSet = { key: string; outfits: RecommendedOutfit[]; round: number }

function newOutfitId() {
  return crypto.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2))
}

export default function OutfitPanel({ district, position, fallbackAttempt }: {
  district: string
  position: WeatherPosition | null
  fallbackAttempt: number
}) {
  const id = useId()
  const [store, setStore] = useState(readOutfitStore)
  const [tab, setTab] = useState<OutfitTab>('daily')
  const tabDrag = useOutfitHorizontalDrag()
  const [round, setRound] = useState(readOutfitRound)
  const [replacements, setReplacements] = useState<ReplacementSet | null>(null)
  const [editor, setEditor] = useState<EditorSession | null>(null)
  const [status, setStatus] = useState({ text: '', visible: false })
  const weather = useOutfitWeather(position, fallbackAttempt)
  const feelsLike = weather.current?.feelsLike
  const recommendationWeather = {
    feelsLike,
    pm10Grade: weather.current?.airQuality?.pm10?.grade,
    windSpeed: weather.current?.windSpeed,
    rainfall: weather.rainfall,
  }
  const recommendationSettings = { style: tab === 'favorites' ? null : tab, gender: store.gender, round }
  const recommendation = getOutfitRecommendation(recommendationWeather, recommendationSettings)
  const recommendationKey = `${store.gender}:${tab}:${feelsLike}:${recommendation.outfits.map(({ id }) => id).join(',')}`
  const activeReplacements = replacements?.key === recommendationKey ? replacements : null
  const currentOutfits = activeReplacements?.outfits ?? recommendation.outfits
  const recommended = store.recommendations ? currentOutfits : []
  const personal = store.outfits.filter((outfit) => tab === 'favorites'
    ? store.favorites.includes(outfit.id)
    : outfit.style === tab)
  const showRecommendations = store.recommendations && tab !== 'favorites' && weather.status === 'ready'
  const hasTemperature = feelsLike != null && Number.isFinite(feelsLike)

  function commit(next: OutfitStore, message = '') {
    setStore(next)
    const saved = writeOutfitStore(next)
    setStatus({ text: saved ? message : `${message} 브라우저 저장 공간에 기록하지 못해 현재 화면에만 반영됐어요.`.trim(), visible: !saved })
  }

  function toggleRecommendations() {
    const enabled = !store.recommendations
    if (enabled) {
      const previousIds = new Set(currentOutfits.map(({ id }) => id))
      let nextRound = advanceOutfitRound(recommendation.canRefresh ? currentOutfits.length : 1)
      while (recommendation.canRefresh && getOutfitRecommendation(recommendationWeather, {
        ...recommendationSettings, round: nextRound,
      }).outfits.every(({ id }) => previousIds.has(id))) {
        nextRound = advanceOutfitRound()
      }
      setRound(nextRound)
      setReplacements(null)
    }
    commit({ ...store, recommendations: enabled })
  }

  function refreshCard(index: number) {
    if (feelsLike == null || tab === 'favorites' || !recommendation.canRefresh) return
    const nextRound = (activeReplacements?.round ?? round) + 1
    const replacement = replaceOutfitRecommendation(feelsLike, tab, store.gender, recommended, nextRound, recommended[index]?.id)
    if (!replacement) {
      setStatus({ text: '이 카드를 바꿀 다른 추천 코디가 없어요.', visible: true })
      return
    }
    setReplacements({ key: recommendationKey, outfits: recommended.map((outfit, slot) => slot === index ? replacement : outfit), round: nextRound })
    setStatus({ text: `${index + 1}번 추천 코디를 바꿨어요.`, visible: false })
  }

  function startAdding(suggestion?: RecommendedOutfit) {
    setEditor({
      initial: {
        title: '',
        style: tab === 'favorites' ? suggestion?.styles[0] ?? 'daily' : tab,
        pieces: suggestion?.pieces ?? {},
        photo: '',
        catalogPhoto: suggestion && { sheet: suggestion.sheet, slot: suggestion.slot },
      },
      favorite: tab === 'favorites',
    })
  }

  function saveOutfit(draft: OutfitDraft) {
    if (!editor) return
    const outfitId = editor.editing ?? newOutfitId()
    const outfit = { ...draft, id: outfitId }
    commit({
      ...store,
      outfits: editor.editing
        ? store.outfits.map((current) => current.id === outfitId ? { ...current, ...outfit } : current)
        : [...store.outfits, outfit],
      favorites: !editor.editing && editor.favorite ? [...store.favorites, outfitId] : store.favorites,
    }, editor.editing ? '코디를 수정했어요.' : editor.favorite ? '코디를 즐겨찾기에 추가했어요.' : '코디를 추가했어요.')
    setEditor(null)
    if (tab !== 'favorites') setTab(draft.style)
    focusOutfit(outfitId)
  }

  function focusOutfit(outfitId: string) {
    requestAnimationFrame(() => {
      const card = document.getElementById(id + '-' + outfitId)
      card?.focus({ preventScroll: true })
      card?.scrollIntoView({ block: 'nearest', inline: 'center' })
    })
  }

  function deleteOutfit(outfitId: string) {
    commit({
      ...store,
      outfits: store.outfits.filter((outfit) => outfit.id !== outfitId),
      favorites: store.favorites.filter((favorite) => favorite !== outfitId),
    }, '코디를 삭제했어요.')
    requestAnimationFrame(() => document.getElementById(id + '-add')?.focus({ preventScroll: true }))
  }

  function addRecommendationFavorite(suggestion: RecommendedOutfit) {
    const style = suggestion.styles[0] ?? 'daily'
    const catalogPhoto = { sheet: suggestion.sheet, slot: suggestion.slot }
    const saved = store.outfits.find((outfit) =>
      outfit.recommendationId === suggestion.id && outfit.style === style && pieceKinds.every((kind) => {
        const current = suggestion.pieces[kind]
        const stored = outfit.pieces[kind]
        return current?.[0] === stored?.[0] && current?.[1] === stored?.[1]
      }),
    )
    if (saved) {
      const favorite = store.favorites.includes(saved.id)
      const needsPhoto = !saved.photo && !saved.catalogPhoto
      if (!favorite || needsPhoto) {
        commit({
          ...store,
          outfits: needsPhoto ? store.outfits.map((outfit) => outfit.id === saved.id ? { ...outfit, catalogPhoto } : outfit) : store.outfits,
          favorites: favorite ? store.favorites : [...store.favorites, saved.id],
        }, '코디를 즐겨찾기에 담았어요.')
      }
      focusOutfit(saved.id)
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
    focusOutfit(outfit.id)
  }

  function changeFavorite(outfitId: string) {
    const saved = store.favorites.includes(outfitId)
    commit({
      ...store,
      favorites: saved ? store.favorites.filter((favorite) => favorite !== outfitId) : [...store.favorites, outfitId],
    }, saved ? '즐겨찾기에서 해제했어요.' : '즐겨찾기에 추가했어요.')
    if (tab === 'favorites' && saved) requestAnimationFrame(() => document.getElementById(id + '-add')?.focus({ preventScroll: true }))
  }

  function renderCard(entry: { suggestion?: RecommendedOutfit; index?: number; outfit?: PersonalOutfit }) {
    const { suggestion, index, outfit } = entry
    const details = suggestion ?? outfit
    if (!details) return null
    const title = outfit?.title ?? 'AI 추천 코디'
    const label = title || '이름 없는 코디'
    const favorite = Boolean(outfit && store.favorites.includes(outfit.id))
    const savedCatalogPhoto = outfit && matchingCatalogPhoto(outfit.pieces, outfit.catalogPhoto)
    const cardPhoto = outfit?.photo ? undefined : catalogPhotoStyle(suggestion ?? savedCatalogPhoto)
    const pieceDescription = pieceKinds.map((kind) => details.pieces[kind]?.[0]).filter(Boolean).join(', ')
    const photoDescription = [details.pieces.outer, details.pieces.top, details.pieces.bottom].map((piece) => piece?.join(' ')).filter(Boolean).join(', ')

    return (
      <article key={suggestion ? `recommendation-${index}` : details.id} id={id + '-' + details.id} tabIndex={-1} aria-label={suggestion ? `${label}, ${pieceDescription}` : label} className="outfit-card">
        <header className="outfit-card-heading">
          {outfit && <button type="button" className="outfit-icon-button outfit-remove" aria-label={`${label} 삭제`} onClick={() => deleteOutfit(outfit.id)}><X size={17} aria-hidden="true" /></button>}
          {title && <h2>{suggestion && <RecommendationIcon />}{title}</h2>}
          {suggestion && recommendation.canRefresh && index !== undefined && (
            <button type="button" className="outfit-icon-button" aria-label={`${index + 1}번 추천 코디 새로고침`} title="이 카드의 추천 코디 새로고침" onClick={() => refreshCard(index)}><RefreshCw size={17} aria-hidden="true" /></button>
          )}
          <div className="outfit-card-actions">
            {suggestion && (
              <button type="button" className="outfit-icon-button" aria-label={`${pieceDescription} 추천 코디 불러오기`} aria-haspopup="dialog" title="코디를 불러와 수정하고 저장" onClick={() => startAdding(suggestion)}><Pencil size={17} aria-hidden="true" /></button>
            )}
            {outfit && (
              <button type="button" className="outfit-icon-button" aria-label={`${label} 수정`} aria-haspopup="dialog" onClick={() => setEditor({ initial: outfit, editing: outfit.id, favorite: false })}><Pencil size={17} aria-hidden="true" /></button>
            )}
            <button
              type="button"
              className="outfit-icon-button outfit-star"
              aria-label={suggestion ? `${pieceDescription} 추천 코디 즐겨찾기 추가` : `${label} 즐겨찾기 ${favorite ? '해제' : '추가'}`}
              aria-pressed={outfit ? favorite : undefined}
              title={favorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
              onClick={() => {
                if (outfit) changeFavorite(outfit.id)
                else if (suggestion) addRecommendationFavorite(suggestion)
              }}
            ><Star size={20} aria-hidden="true" /></button>
          </div>
        </header>
        {cardPhoto ? (
          <div className="outfit-photo outfit-photo-sheet" style={cardPhoto} role="img" aria-label={`코디 사진, ${photoDescription}`} />
        ) : (
          <div className="outfit-photo">
            {outfit?.photo ? <img src={outfit.photo} alt={`${outfit.title || '내 옷차림'} 사진`} draggable={false} /> : <Shirt size={38} aria-hidden="true" />}
          </div>
        )}
        <dl className="outfit-details">
          {pieceKinds.map((kind) => {
            const piece = details.pieces[kind]
            if (!piece) return null
            const [name, color] = piece
            return (
              <div key={kind}>
                <dt>{pieceLabels[kind]}</dt>
                <dd><strong>{name}</strong>{color && <span className="outfit-color-chip" style={colorChipStyle(color)}>{color}</span>}</dd>
              </div>
            )
          })}
        </dl>
      </article>
    )
  }

  return (
    <div className="outfit-view">
      <OutfitWeather district={district} current={weather.current} status={weather.status} tips={recommendation.tips} retry={weather.retry} />
      <div className="outfit-tabs" role="tablist" aria-label="옷차림 스타일" data-outfit-scroll {...tabDrag} onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const index = tabs.findIndex(([key]) => key === tab)
        const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
        const next = tabs[nextIndex][0]
        setTab(next)
        document.getElementById(id + '-tab-' + next)?.focus()
      }}>
        {tabs.map(([key, label]) => {
          const Icon = tabIcons[key]
          return (
            <button
              key={key} id={id + '-tab-' + key} type="button" role="tab" aria-controls={id + '-panel'}
              aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} onClick={() => setTab(key)}
            ><Icon />{label}</button>
          )
        })}
      </div>
      <div className="outfit-toolbar">
        {showRecommendations && (recommendation.reason || !hasTemperature) && (
          <p>{recommendation.reason || '추천에 필요한 날씨 정보가 부족해요.'}</p>
        )}
        <div className="outfit-recommendation-controls">
          <RecommendationToggle enabled={store.recommendations} cardsId={id + '-cards'} onToggle={toggleRecommendations} />
          <div className="outfit-gender" role="group" aria-label="추천 코디 성별">
            {(['men', 'women'] as const).map((gender) => (
              <button key={gender} type="button" aria-pressed={store.gender === gender} onClick={() => commit({ ...store, gender })}>
                {gender === 'men' ? '남성' : '여성'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <section id={id + '-panel'} role="tabpanel" aria-labelledby={id + '-tab-' + tab}>
        {showRecommendations && hasTemperature && !recommended.length && (
          <p className="outfit-empty">이 날씨에 맞는 코디 사진을 준비하고 있어요.</p>
        )}
        <OutfitCarousel id={id + '-cards'} key={`${store.recommendations}:${recommendationKey}`}>
          {recommended.map((suggestion, index) => renderCard({ suggestion, index }))}
          {personal.map((outfit) => renderCard({ outfit }))}
          <button id={id + '-add'} type="button" className="outfit-add-card" onClick={() => startAdding()}>
            <span><span className="outfit-plus"><Plus size={24} aria-hidden="true" /></span>코디 추가</span>
          </button>
        </OutfitCarousel>
      </section>
      <p className={status.visible ? 'outfit-error' : 'outfit-sr-only'} role="status">{status.text}</p>
      {editor && (
        <OutfitEditor
          initial={editor.initial} editing={Boolean(editor.editing)} colors={store.colors} save={saveOutfit}
          catalogPhotoPreview={catalogPhotoStyle(editor.initial.catalogPhoto)}
          addColor={(color) => { if (!store.colors.includes(color)) commit({ ...store, colors: [...store.colors, color] }) }}
          removeColor={(color) => commit({ ...store, colors: store.colors.filter((item) => item !== color) }, `${color} 색상을 목록에서 삭제했어요.`)}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  )
}
