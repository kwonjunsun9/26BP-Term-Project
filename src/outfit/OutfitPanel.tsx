import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import RetryButton from '../RetryButton'
import type { ReactNode } from 'react'
import { FirebaseError } from 'firebase/app'
import { BriefcaseBusiness, Check, Footprints, Heart, Info, Pencil, Plus, RefreshCw, Shirt, Star, X } from 'lucide-react'
import type { WeatherPosition } from '../weather'
import LoginRequiredDialog from './LoginRequiredDialog'
import OutfitCarousel from './OutfitCarousel'
import OutfitCalendar, { OutfitRecordHeading, outfitRecordDateLabel } from './OutfitCalendar'
import { OutfitPhoto, OutfitPieces, RecommendationIcon, catalogPhotoStyle } from './OutfitCardContent'
import { readOutfitDate } from './OutfitDate'
import OutfitEditor from './OutfitEditor'
import type { OutfitDraft } from './OutfitEditor'
import OutfitNotices, { useOutfitNotices } from './OutfitNotices'
import type { OutfitNotice } from './OutfitNotices'
import OutfitWeather, { useOutfitWeather } from './OutfitWeather'
import useOutfitHorizontalDrag from './useOutfitHorizontalDrag'
import useOutfitStorage from './useOutfitStorage'
import { OutfitConflict, sameOutfitSnapshot } from './outfitFirestore'
import { restoreDeletedOutfit, undoOutfitEdit, undoRecordEdit } from './outfitEditCommand'
import { deleteRecordCommand } from './outfitRecordCommand'
import { advanceOutfitRound, findRecordedOutfit, matchingCatalogPhoto, outfitDisplayTitle, readOutfitRound, sameOutfitPieces } from './outfitStore'
import type { OutfitList, OutfitRecord, OutfitStore, PersonalOutfit } from './outfitStore'
import { clearPendingAction, savePendingAction, takePendingAction } from './pendingOutfitAction'
import type { PendingOutfitAction } from './pendingOutfitAction'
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
const todayRecordExistsNotice = { text: '오늘의 옷차림 기록이 이미 존재합니다.', icon: 'duplicate' } as const
type EditorSession = { initial: OutfitDraft } & (
  | { source: OutfitList; editing?: string; favorite: boolean }
  | { source: 'record'; date: string }
)
type OutfitEntry = { suggestion?: RecommendedOutfit; index?: number; outfit?: PersonalOutfit }
type SaveFeedback = {
  failure?: string
  announcement?: string
  keepDraft?: boolean
  conflict?: { text: string; detail?: string; icon?: 'check' | 'conflict' | 'duplicate' }
}

function outfitNoticeLabel(outfit: OutfitDraft) {
  return outfit.title?.trim() || undefined
}

function shortOutfitDate(date: string) {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`
}

type ReplacementSet = { key: string; outfits: RecommendedOutfit[]; round: number }
type ReplacementsByTab = Partial<Record<OutfitTab, ReplacementSet>>

/** 누른 버튼에 짧은 효과(체크 튕김, 별 터짐)를 다시 재생합니다. 효과가 끝나면 표시를 지웁니다. */
function playPop(button: HTMLElement, kind: 'check' | 'star' | 'unstar' | 'spin') {
  delete button.dataset.pop
  void button.offsetWidth
  button.dataset.pop = kind
  window.setTimeout(() => { if (button.dataset.pop === kind) delete button.dataset.pop }, 600)
}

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

function CalendarDialog({ date, detail, pending, onClose, children }: {
  date: string
  detail: boolean
  pending: boolean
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
      onCancel={(event) => { if (pending) event.preventDefault() }}
      onClose={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="outfit-dialog-heading">
        <div>
          <p className="outfit-dialog-date" id={heading + '-date'}>{outfitRecordDateLabel(date)}</p>
          <h2 id={heading}>{detail ? '옷차림 기록' : '기록할 코디 선택'}</h2>
        </div>
        <button type="button" className="outfit-dialog-close outfit-editor-close" aria-label="닫기" disabled={pending} onClick={() => dialog.current?.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}

/** 코디 카드(AI 추천·내 코디)를 눌렀을 때 뜨는 창입니다(옷차림 기록 창과 같은 모양). */
function OutfitDetailDialog({ styleLabel, pending, onClose, children }: {
  styleLabel: string
  pending: boolean
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useLayoutEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  return (
    <dialog ref={dialog} className="outfit-dialog outfit-record-dialog" aria-labelledby={heading}
      onCancel={(event) => { if (pending) event.preventDefault() }}
      onClose={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="outfit-dialog-heading">
        <div>
          {/* 위에는 카테고리(데일리룩 등)만 보여 줍니다. */}
          <h2 id={heading}>{styleLabel}</h2>
        </div>
        <button type="button" className="outfit-dialog-close outfit-editor-close" aria-label="닫기" disabled={pending} onClick={() => dialog.current?.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  )
}

/** 예·아니오로 한 번 더 묻는 확인 창입니다(기록하기, 코디 삭제, 기록 삭제). */
function ConfirmDialog({ message, onConfirm, onClose, children }: {
  message: string
  onConfirm: () => void
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  useLayoutEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [])
  return (
    <dialog ref={dialog} className="outfit-dialog outfit-record-confirmation" aria-labelledby={title}
      onClose={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.currentTarget.returnValue === 'yes') onConfirm()
        else onClose()
      }}>
      <h2 id={title}>{message}</h2>
      <form method="dialog" className="outfit-confirm-actions">
        <button type="submit" value="yes">예</button>
        <button type="submit" value="no" autoFocus>아니오</button>
      </form>
      {children}
    </dialog>
  )
}

export default function OutfitPanel({ uid, resumeAfterLogin, onOutfitLogin, position, fallbackAttempt, headingMeta }: {
  headingMeta?: ReactNode
  uid?: string
  resumeAfterLogin: boolean
  onOutfitLogin: (uid: string | undefined) => void
  position: WeatherPosition | null
  fallbackAttempt: number
}) {
  const id = useId()
  const { store, save, ready, canWrite, message: connectionMessage, canRetry, retry } = useOutfitStorage(uid)
  const [todayTab, setTodayTab] = useState<OutfitTab>('daily')
  const [pickerTab, setPickerTab] = useState<OutfitTab>('daily')
  const [rounds, setRounds] = useState(() => ({ today: readOutfitRound('today'), picker: readOutfitRound('picker') }))
  const [replacements, setReplacements] = useState<Record<OutfitList, ReplacementsByTab>>({ today: {}, picker: {} })
  const [editor, setEditor] = useState<EditorSession | null>(null)
  const [calendarDate, setCalendarDate] = useState<string | null>(null)
  const calendarId = id + '-calendar'
  const record = calendarDate ? store.records[calendarDate] : undefined
  const hasTodayRecord = Boolean(store.records[readOutfitDate().dateTime])
  const [status, setStatus] = useState({ text: '', visible: false })
  const [recordSelection, setRecordSelection] = useState<{ entry: OutfitEntry; tab: OutfitTab } | null>(null)
  const [recommendationDetail, setRecommendationDetail] = useState<{ suggestion: RecommendedOutfit; source: OutfitList; tab: OutfitTab } | null>(null)
  const [outfitDetail, setOutfitDetail] = useState<{ outfitId: string; source: OutfitList } | null>(null)
  const detailOutfit = outfitDetail ? store.outfits.find(({ id }) => id === outfitDetail.outfitId) : undefined
  const [deleteRequest, setDeleteRequest] = useState<{ kind: 'outfit'; outfitId: string; source: OutfitList } | { kind: 'record'; date: string } | null>(null)
  const { notices, addNotice, dismiss } = useOutfitNotices()
  const [loginPrompt, setLoginPrompt] = useState<{ action?: PendingOutfitAction } | null>(null)
  const [pending, setPending] = useState(false)
  const saving = useRef(false)
  const weather = useOutfitWeather(position, fallbackAttempt)
  const temperature = weather.current?.temperature
  const feelsLike = weather.current?.feelsLike
  const recommendationWeather = {
    temperature,
    feelsLike,
    pm10Grade: weather.current?.airQuality?.pm10?.grade,
    windSpeed: weather.current?.windSpeed,
    rainfall: weather.rainfall,
  }
  const hasTemperature = temperature != null && Number.isFinite(temperature)
  const hasFeelsLikeTemperature = feelsLike != null && Number.isFinite(feelsLike)
  const todayRecommendations = getListRecommendations('today', todayTab)

  const resumeAction = useEffectEvent(() => {
    const action = takePendingAction()
    onOutfitLogin(undefined)
    if (!action) {
      setStatus({ text: '임시로 저장한 작업을 찾을 수 없습니다. 다시 시도해 주세요.', visible: true })
      return
    }
    if (action.kind === 'save-draft') {
      setEditor({ source: action.source, initial: action.draft, favorite: action.favorite ?? false, editing: action.editing })
    } else if (action.kind === 'record') {
      void recordOutfit(action.date, { suggestion: action.suggestion }, action.suggestion.styles[0])
    } else {
      void addRecommendationFavorite(action.suggestion, 'today', action.suggestion.styles[0])
    }
  })

  useEffect(() => {
    if (canWrite && resumeAfterLogin) resumeAction()
  }, [canWrite, resumeAfterLogin])

  // 로그인 전에 누른 버튼(기록·즐겨찾기·등록 등)은 로그인한 뒤 이어서 실행하지 않고 없던 일로 합니다.
  function requireLogin(_action?: PendingOutfitAction) {
    clearPendingAction()
    onOutfitLogin(undefined)
    setLoginPrompt({})
  }

  function cancelLogin() {
    clearPendingAction()
    setLoginPrompt(null)
  }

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

  async function commit(next: OutfitStore, feedback?: SaveFeedback) {
    if (saving.current) return false
    saving.current = true
    setPending(true)
    setStatus({ text: '', visible: false })
    try {
      const saved = await save(next)
      setStatus({
        text: saved ? feedback?.announcement ?? '' : '브라우저 저장 공간에 기록하지 못해 현재 화면에만 반영됐어요.',
        visible: !saved,
      })
      return true
    } catch (error) {
      const conflict = error instanceof OutfitConflict
      const denied = error instanceof FirebaseError && error.code === 'permission-denied'
      const detail = conflict ? '다른 화면에서 내용이 바뀌었어요. 최신 내용을 확인해 주세요.'
        : denied ? '저장 권한과 입력 내용을 확인해 주세요.'
        : feedback?.keepDraft ? '입력한 내용은 그대로 있어요. 다시 시도해 주세요.'
        : '연결을 확인하고 다시 시도해 주세요.'
      if (feedback?.failure) {
        if (conflict && feedback.conflict) addNotice({ icon: 'conflict', ...feedback.conflict })
        else addNotice({ text: feedback.failure, detail, icon: conflict ? 'conflict' : 'error' })
      } else {
        setStatus({ text: detail, visible: true })
      }
      return false
    } finally {
      saving.current = false
      setPending(false)
    }
  }

  function updatePreferences(source: OutfitList, changes: Partial<OutfitStore['pickerPreferences']>) {
    commit(source === 'today' ? { ...store, ...changes } : { ...store, pickerPreferences: { ...store.pickerPreferences, ...changes } })
  }

  function toggleRecommendations(source: OutfitList, tab: OutfitTab) {
    const enabled = !preferencesFor(source).recommendations
    if (enabled) {
      const { settings, recommendation, currentOutfits } = getListRecommendations(source, tab)
      const previousIds = new Set(currentOutfits.map(({ id }) => id))
      let nextRound = advanceOutfitRound(source, recommendation.canRotate ? currentOutfits.length : 1)
      while (recommendation.canRotate && getOutfitRecommendation(recommendationWeather, {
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
    if (!ready || saving.current) return
    if (!uid && !suggestion) {
      requireLogin()
      return
    }
    setEditor({ source, initial: suggestionDraft(tab, suggestion), favorite: source === 'today' && tab === 'favorites' })
  }

  async function saveOutfit(draft: OutfitDraft) {
    if (!editor) return
    if (!uid && editor.source !== 'record') {
      requireLogin({ kind: 'save-draft', draft, source: editor.source, favorite: editor.favorite })
      return
    }
    if (!canWrite) {
      setStatus({ text: (canRetry && connectionMessage) || '계정 저장소를 연결한 뒤 다시 저장해 주세요.', visible: true })
      return
    }
    const previousOutfit = editor.source === 'record' ? store.records[editor.date]
      : editor.editing ? store.outfits.find(({ id }) => id === editor.editing) : undefined
    if ((editor.source === 'record' || editor.editing) && !sameOutfitSnapshot(previousOutfit, editor.initial)) {
      addNotice({ text: '코디를 수정하지 못했습니다.', detail: '다른 화면에서 코디가 바뀌었어요. 수정 창을 다시 열어 주세요.', icon: 'conflict' })
      return
    }
    if (editor.source === 'record') {
      const date = editor.date
      const previous = store.records[date]
      if (!previous) return
      const linked = findRecordedOutfit(previous, store.outfits)
      const outfitId = linked?.id ?? newOutfitId()
      const showDefaultTitle = Boolean(previous.showDefaultTitle)
      const editedOutfit = { ...linked, ...draft, id: outfitId, showDefaultTitle: linked?.showDefaultTitle || showDefaultTitle }
      const editedRecord = { ...draft, outfitId, showDefaultTitle }
      if (!await commit({
        ...store,
        outfits: linked ? store.outfits.map((outfit) => outfit.id === outfitId ? editedOutfit : outfit) : [...store.outfits, editedOutfit],
        records: { ...store.records, [date]: editedRecord },
      }, { failure: '코디를 수정하지 못했습니다.', keepDraft: true })) return
      setEditor(null)
      addNotice({ text: '코디를 수정했습니다.', detail: outfitNoticeLabel(editedRecord), icon: 'pencil', undo: {
        apply: (current) => undoRecordEdit(current, date, previous, editedRecord, linked, editedOutfit),
        success: '코디 수정을 취소했습니다.', failure: '코디 수정을 취소하지 못했습니다.',
        conflict: '코디나 기록이 변경되어 수정을 취소하지 못했습니다.', icon: 'pencil',
      } })
      requestAnimationFrame(() => document.getElementById(calendarId + '-edit')?.focus({ preventScroll: true }))
      return
    }
    const outfitId = editor.editing ?? newOutfitId()
    const original = editor.editing ? store.outfits.find(({ id }) => id === outfitId) : undefined
    const showDefaultTitle = editor.initial.showDefaultTitle ?? (!editor.editing && Boolean(editor.initial.catalogPhoto))
    const outfit = { ...original, ...draft, id: outfitId, showDefaultTitle }
    const favorites = !editor.editing && editor.favorite ? [...store.favorites, outfitId] : store.favorites
    if (!await commit({
      ...store,
      outfits: editor.editing
        ? store.outfits.map((current) => current.id === outfitId ? outfit : current)
        : [...store.outfits, outfit],
      favorites,
    }, { failure: editor.editing ? '코디를 수정하지 못했습니다.' : '코디를 추가하지 못했습니다.', keepDraft: true })) return
    setEditor(null)
    if (original) {
      addNotice({ text: '코디를 수정했습니다.', detail: outfitNoticeLabel(outfit), icon: 'pencil', undo: {
        apply: (current) => undoOutfitEdit(current, original, outfit),
        success: '코디 수정을 취소했습니다.', failure: '코디 수정을 취소하지 못했습니다.',
        conflict: '코디가 변경되어 수정을 취소하지 못했습니다.', icon: 'pencil',
      } })
      focusOutfit(outfitId, editor.source, false)
      return
    }
    addNotice({ text: '코디를 추가했습니다.' })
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

  async function deleteOutfit(outfitId: string, source: OutfitList) {
    const index = store.outfits.findIndex(({ id }) => id === outfitId)
    if (index < 0) return
    const outfit = store.outfits[index]
    const favorite = store.favorites.includes(outfitId)
    if (!await commit({
      ...store,
      outfits: store.outfits.filter((outfit) => outfit.id !== outfitId),
      favorites: store.favorites.filter((favorite) => favorite !== outfitId),
    }, { failure: '코디를 삭제하지 못했습니다.' })) return
    addNotice({ text: '코디를 삭제했습니다.', detail: outfitNoticeLabel(outfit), icon: 'delete', undo: {
      apply: (current) => restoreDeletedOutfit(current, outfit, index, favorite),
      success: '삭제한 코디를 복원했습니다.', failure: '코디를 복원하지 못했습니다.',
      conflict: '코디가 이미 있어 삭제한 코디를 복원하지 못했습니다.',
    } })
    requestAnimationFrame(() => document.getElementById(listId(source) + '-cards')?.focus({ preventScroll: true }))
  }

  async function addRecommendationFavorite(suggestion: RecommendedOutfit, source: OutfitList, tab: OutfitTab) {
    if (!uid) {
      requireLogin({ kind: 'favorite', suggestion })
      return
    }
    if (!canWrite) return
    const { style, catalogPhoto } = suggestionDraft(tab, suggestion)
    const saved = store.outfits.find((outfit) => sameOutfitPieces(outfit.pieces, suggestion.pieces))
    if (saved) {
      const favorite = store.favorites.includes(saved.id)
      const needsPhoto = saved.recommendationId === suggestion.id && !saved.photo && !saved.catalogPhoto
      if (!favorite || needsPhoto) {
        if (!await commit({
          ...store,
          outfits: needsPhoto ? store.outfits.map((outfit) => outfit.id === saved.id ? { ...outfit, catalogPhoto } : outfit) : store.outfits,
          favorites: favorite ? store.favorites : [...store.favorites, saved.id],
        }, { failure: '즐겨찾기에 등록하지 못했습니다.' })) return
      }
      if (!favorite) addNotice({ text: '즐겨찾기에 등록했습니다.', icon: 'star' })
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
    if (!await commit({
      ...store,
      outfits: [...store.outfits, outfit],
      favorites: [...store.favorites, outfit.id],
    }, { failure: '즐겨찾기에 등록하지 못했습니다.' })) return
    addNotice({ text: '즐겨찾기에 등록했습니다.', icon: 'star' })
    focusOutfit(outfit.id, source)
  }

  /** AI 추천 코디를 그대로 내 코디에 등록합니다(이미 같은 코디가 있으면 그 카드로 이동). */
  async function registerRecommendation(suggestion: RecommendedOutfit, source: OutfitList, tab: OutfitTab) {
    const draft = { ...suggestionDraft(tab, suggestion), showDefaultTitle: true }
    if (!uid) {
      setRecommendationDetail(null)
      requireLogin({ kind: 'save-draft', draft, source, favorite: false })
      return
    }
    if (!canWrite) {
      setStatus({ text: (canRetry && connectionMessage) || '계정 저장소를 연결한 뒤 다시 등록해 주세요.', visible: true })
      return
    }
    const saved = store.outfits.find((outfit) => sameOutfitPieces(outfit.pieces, suggestion.pieces))
    if (saved) {
      setRecommendationDetail(null)
      focusOutfit(saved.id, source)
      return
    }
    const outfit: PersonalOutfit = { ...draft, id: newOutfitId(), recommendationId: suggestion.id }
    if (!await commit({ ...store, outfits: [...store.outfits, outfit] }, { failure: '내 코디에 등록하지 못했습니다.' })) return
    setRecommendationDetail(null)
    addNotice({ text: '내 코디에 등록했습니다.', detail: outfitNoticeLabel(outfit) })
    if (tab === 'favorites') {
      const setTab = source === 'today' ? setTodayTab : setPickerTab
      setTab(outfit.style)
    }
    focusOutfit(outfit.id, source)
  }

  async function changeFavorite(outfitId: string, source: OutfitList, tab: OutfitTab) {
    const saved = store.favorites.includes(outfitId)
    if (!await commit({
      ...store,
      favorites: saved ? store.favorites.filter((favorite) => favorite !== outfitId) : [...store.favorites, outfitId],
    }, { failure: saved ? '즐겨찾기에서 삭제하지 못했습니다.' : '즐겨찾기에 등록하지 못했습니다.' })) return
    addNotice({ text: saved ? '즐겨찾기에서 삭제하였습니다' : '즐겨찾기에 등록했습니다.', icon: 'star' })
    if (tab === 'favorites' && saved) focusOutfit('add', source)
  }

  function openCalendar(date: string) {
    if (saving.current) return
    if (!uid) {
      requireLogin()
      return
    }
    if (!canWrite) return
    setPickerTab(todayTab)
    setCalendarDate(date)
  }

  function closeCalendar() {
    const date = calendarDate
    setCalendarDate(null)
    if (date) requestAnimationFrame(() => document.getElementById(`${calendarId}-day-${date}`)?.focus({ preventScroll: true }))
  }

  function requestTodayRecord(entry: OutfitEntry, tab: OutfitTab) {
    if (store.records[readOutfitDate().dateTime]) {
      addNotice(todayRecordExistsNotice)
      return
    }
    setRecordSelection({ entry, tab })
  }

  async function recordOutfit(date: string, { outfit, suggestion }: OutfitEntry, tab: OutfitTab, fromCalendar = false) {
    if (!uid) {
      if (suggestion) requireLogin({ kind: 'record', date, suggestion })
      return
    }
    if (!canWrite) return
    const today = date === readOutfitDate().dateTime
    const duplicate = today
      ? todayRecordExistsNotice
      : { text: '이 날짜의 옷차림 기록이 이미 존재합니다.', icon: 'check' as const }
    if (store.records[date]) {
      addNotice(duplicate)
      return
    }
    let saved = outfit
    let outfits = store.outfits
    if (!saved && suggestion) {
      const draft = suggestionDraft(tab, suggestion)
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
    if (!await commit({ ...store, outfits, records: { ...store.records, [date]: structuredClone(snapshot) } }, {
      failure: '옷차림을 기록하지 못했습니다.', conflict: duplicate,
    })) return
    if (calendarDate === date) closeCalendar()
    addNotice({ text: today && !fromCalendar ? '오늘의 옷차림을 기록했습니다.' : `${shortOutfitDate(date)} 옷차림을 기록했습니다.` })
  }

  async function deleteRecord(date: string) {
    if (!calendarDate || calendarDate !== date || !record) return
    const command = deleteRecordCommand(calendarDate, record)
    const next = command.execute(store)
    if (!next || !await commit(next, { failure: '코디 기록을 삭제하지 못했습니다.' })) return
    closeCalendar()
    addNotice({ text: '코디 기록을 삭제했습니다.', detail: `${shortOutfitDate(calendarDate)} 옷차림`, icon: 'delete', undo: {
      apply: command.undo,
      success: '삭제한 코디 기록을 복원했습니다.', failure: '코디 기록을 복원하지 못했습니다.',
      conflict: '이전 기록을 복원하지 못했습니다.', conflictDetail: '같은 날짜에 새 기록이 있어요. 새 기록을 보존했습니다.',
    } })
  }

  async function undoChange({ id: noticeId, undo }: OutfitNotice) {
    if (!undo || saving.current) return
    const conflict = { text: undo.conflict, detail: undo.conflictDetail }
    const next = undo.apply(store)
    if (!next) {
      dismiss(noticeId)
      addNotice({ ...conflict, icon: 'conflict' })
      return
    }
    if (!await commit(next, { failure: undo.failure, conflict })) return
    dismiss(noticeId)
    addNotice({ text: undo.success, icon: undo.icon })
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
        aria-label={suggestion ? `${label}, ${pieceDescription}` : label} className={`outfit-card${source === 'today' ? ' outfit-today-card' : ''}`}>
        {source === 'today' && suggestion && (
          <button type="button" className="outfit-card-select" aria-haspopup="dialog"
            aria-label={`${pieceDescription} 추천 코디 자세히 보기`} onClick={() => setRecommendationDetail({ suggestion, source, tab })} />
        )}
        {source === 'today' && outfit && (
          <button type="button" className="outfit-card-select" aria-haspopup="dialog"
            aria-label={`${label} 자세히 보기`} onClick={() => setOutfitDetail({ outfitId: outfit.id, source })} />
        )}
        {source === 'picker' && calendarDate && (
          <button type="button" className="outfit-card-select" disabled={!canWrite || pending} aria-label={`${outfit?.title || pieceDescription} 코디 기록하기`} onClick={() => recordOutfit(calendarDate, entry, tab, true)} />
        )}
        <header className="outfit-card-heading">
          <div className="outfit-card-heading-label">
            {outfit && <button type="button" className="outfit-icon-button outfit-remove" disabled={pending} aria-label={`${label} 삭제`} onClick={() => setDeleteRequest({ kind: 'outfit', outfitId: outfit.id, source })}><X size={17} aria-hidden="true" /></button>}
            {title && <h2>{suggestion && <RecommendationIcon />}{title}</h2>}
            {suggestion && canRefresh && index !== undefined && (
              <button type="button" className="outfit-icon-button outfit-refresh" aria-label={`${index + 1}번 추천 코디 새로고침`} title="이 카드의 추천 코디 새로고침" onClick={(event) => { playPop(event.currentTarget, 'spin'); refreshCard(source, tab, index) }}><RefreshCw size={17} aria-hidden="true" /></button>
            )}
          </div>
          <div className="outfit-card-actions">
            {source === 'today' && (
              <button type="button" className="outfit-icon-button outfit-record-check" disabled={!ready || pending}
                aria-label={`${outfit?.title || pieceDescription || label} 오늘 기록하기`} aria-haspopup={hasTodayRecord ? undefined : 'dialog'} title="오늘 기록하기"
                onClick={(event) => { playPop(event.currentTarget, 'check'); requestTodayRecord(entry, tab) }}><Check size={19} aria-hidden="true" /></button>
            )}
            <button
              type="button"
              className="outfit-icon-button outfit-star"
              disabled={!ready || pending}
              aria-label={suggestion ? `${pieceDescription} 추천 코디 즐겨찾기 추가` : `${label} 즐겨찾기 ${favorite ? '해제' : '추가'}`}
              aria-pressed={outfit ? favorite : undefined}
              title={favorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
              onClick={(event) => {
                playPop(event.currentTarget, favorite ? 'unstar' : 'star')
                if (outfit) changeFavorite(outfit.id, source, tab)
                else if (suggestion) addRecommendationFavorite(suggestion, source, tab)
              }}
            ><Star size={20} aria-hidden="true" /></button>
          </div>
        </header>
        <OutfitPhoto pieces={details.pieces} title={outfit?.title} photo={outfit?.photo} catalogPhoto={outfit?.catalogPhoto} suggestion={suggestion} />
        <OutfitPieces pieces={details.pieces} />
        {source === 'picker' && <span className="outfit-card-select-label" aria-hidden="true"><span>이 코디 기록하기</span></span>}
      </article>
    )
  }

  function renderList(source: OutfitList) {
    const prefix = listId(source)
    const [tab, setTab] = source === 'today' ? [todayTab, setTodayTab] : [pickerTab, setPickerTab]
    const isFavorites = tab === 'favorites'
    const { gender, recommendations } = preferencesFor(source)
    const { recommendation, key, currentOutfits } = source === 'today' ? todayRecommendations : getListRecommendations(source, tab)
    const recommended = recommendations ? currentOutfits : []
    const personal = store.outfits.filter((outfit) => isFavorites
      ? store.favorites.includes(outfit.id)
      : outfit.style === tab)
    const entries: OutfitEntry[] = [
      ...recommended.map((suggestion, index) => ({ suggestion, index })),
      ...personal.map((outfit) => ({ outfit })),
    ]
    const showRecommendations = recommendations && !isFavorites && weather.status === 'ready'
    // 날씨나 계정 기록을 불러오는 동안 카드 자리에 스켈레톤 카드를 보여 줍니다.
    const loadingCards = (recommendations && !isFavorites && weather.status === 'loading') || (!ready && !canRetry && !entries.length)
    const recommendationReason = recommendation.reason ||
      (!hasTemperature || !hasFeelsLikeTemperature ? '추천에 필요한 날씨 정보가 부족합니다.' : '')

    return (
      <>
        <OutfitTabs id={prefix} tab={tab} onChange={setTab} />
        <div className={isFavorites ? 'outfit-toolbar outfit-toolbar-favorites' : 'outfit-toolbar'}>
          {isFavorites ? <p>마음에 드는 옷들을 모아서 한 곳에서 관리하세요.</p> : (
            <>
              {showRecommendations && recommendationReason && <p>{recommendationReason}</p>}
              <div className="outfit-recommendation-controls">
                <RecommendationToggle enabled={recommendations} cardsId={prefix + '-cards'} onToggle={() => toggleRecommendations(source, tab)} />
                <div className="outfit-gender" role="group" aria-label="추천 코디 성별">
                  {(['men', 'women'] as const).map((option) => (
                    <button key={option} type="button" aria-pressed={gender === option} disabled={!recommendations}
                      onClick={() => updatePreferences(source, { gender: option })}>
                      {option === 'men' ? '남성' : '여성'}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
        <section id={prefix + '-panel'} role="tabpanel" aria-labelledby={prefix + '-tab-' + tab}>
          {showRecommendations && hasFeelsLikeTemperature && !recommended.length && (
            <p className="outfit-empty">이 날씨에 맞는 코디 사진을 준비 중입니다.</p>
          )}
          <OutfitCarousel id={prefix + '-cards'} key={`${recommendations}:${key}`}>
            {entries.map((entry) => renderCard(entry, source, tab, recommendation.canRefresh))}
            {loadingCards && [0, 1, 2].map((slot) => (
              <div key={'skeleton-' + slot} className="outfit-card outfit-card-skeleton" aria-hidden="true">
                <i className="skeleton-bar" /><i className="skeleton-bar" /><i className="skeleton-bar" /><i className="skeleton-bar" />
              </div>
            ))}
            <button id={prefix + '-add'} type="button" className="outfit-add-card" disabled={!ready || pending} aria-haspopup="dialog" onClick={() => startAdding(source, tab)}>
              <span><span className="outfit-plus"><Plus size={24} aria-hidden="true" /></span>코디 추가</span>
            </button>
          </OutfitCarousel>
        </section>
      </>
    )
  }

  const toastStack = <OutfitNotices notices={notices} pending={pending} onUndo={undoChange} />

  return (
    <div className="outfit-view">
      <OutfitWeather headingMeta={headingMeta} current={weather.current} status={weather.status} tips={todayRecommendations.recommendation.tips} retry={weather.retry} />
      {!ready && !canRetry && <p className="outfit-sr-only" role="status">{connectionMessage}</p>}
      {!ready && canRetry && (
        <div className="outfit-storage-notice">
          <p role="status">{connectionMessage}</p>
          {canRetry && <RetryButton label="계정 기록 다시 시도" onRetry={retry} />}
        </div>
      )}
      {/* 스타일 칸과 코디 카드를 회색 띠로 묶습니다(위아래는 흰 배경). */}
      <div className="outfit-band">{renderList('today')}</div>
      {(!uid || canWrite) && <OutfitCalendar id={calendarId} records={store.records} onOpen={openCalendar} />}
      {!calendarDate && !editor && !recordSelection && !deleteRequest && !recommendationDetail && !detailOutfit && toastStack}
      {outfitDetail && detailOutfit && (() => {
        const outfit = detailOutfit
        const { source } = outfitDetail
        const title = outfitDisplayTitle(outfit) || '이름 없는 코디'
        return (
          <OutfitDetailDialog styleLabel={outfitStyles[outfit.style]} pending={pending} onClose={() => setOutfitDetail(null)}>
            {!editor && !deleteRequest && toastStack}
            <article className="outfit-card">
              <header className="outfit-card-heading">
                <h3>{title}</h3>
                <div className="outfit-card-actions">
                  <button type="button" className="outfit-icon-button" disabled={pending}
                    aria-label={`${title} 수정`} aria-haspopup="dialog"
                    onClick={() => { setOutfitDetail(null); setEditor({ source, initial: outfit, editing: outfit.id, favorite: false }) }}>
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                </div>
              </header>
              <OutfitPhoto pieces={outfit.pieces} title={outfit.title} photo={outfit.photo} catalogPhoto={outfit.catalogPhoto} />
              <OutfitPieces pieces={outfit.pieces} />
            </article>
            <footer className="outfit-record-footer">
              <button type="button" className="outfit-record-delete" disabled={pending}
                onClick={() => setDeleteRequest({ kind: 'outfit', outfitId: outfit.id, source })}>삭제하기</button>
            </footer>
            {status.visible && <p className="outfit-error" role="status">{status.text}</p>}
          </OutfitDetailDialog>
        )
      })()}
      {recommendationDetail && (() => {
        const { suggestion, source, tab } = recommendationDetail
        const saved = store.outfits.some((outfit) => sameOutfitPieces(outfit.pieces, suggestion.pieces))
        const pieceDescription = pieceKinds.map((kind) => suggestion.pieces[kind]?.[0]).filter(Boolean).join(', ')
        return (
          <OutfitDetailDialog styleLabel={outfitStyles[suggestionDraft(tab, suggestion).style]} pending={pending} onClose={() => setRecommendationDetail(null)}>
            {!editor && toastStack}
            <article className="outfit-card">
              <header className="outfit-card-heading">
                <h3><RecommendationIcon />AI 추천 코디</h3>
                <div className="outfit-card-actions">
                  <button type="button" className="outfit-icon-button" disabled={!ready || pending}
                    aria-label={`${pieceDescription} 추천 코디 불러와 수정하기`} aria-haspopup="dialog" title="코디를 불러와 수정하고 저장"
                    onClick={() => { setRecommendationDetail(null); startAdding(source, tab, suggestion) }}>
                    <Pencil size={17} aria-hidden="true" />
                  </button>
                </div>
              </header>
              <OutfitPhoto pieces={suggestion.pieces} suggestion={suggestion} />
              <OutfitPieces pieces={suggestion.pieces} />
            </article>
            <footer className="outfit-record-footer">
              <button type="button" className="outfit-register" disabled={!ready || pending}
                onClick={() => registerRecommendation(suggestion, source, tab)}>
                {saved ? '내 코디에 있는 코디 보기' : '내 코디에 등록하기'}
              </button>
            </footer>
            {status.visible && <p className="outfit-error" role="status">{status.text}</p>}
          </OutfitDetailDialog>
        )
      })()}
      {recordSelection && (
        <ConfirmDialog message="오늘의 옷차림으로 기록하시겠습니까?" onClose={() => setRecordSelection(null)} onConfirm={() => {
          setRecordSelection(null)
          const { entry, tab } = recordSelection
          const current = entry.outfit && store.outfits.find(({ id }) => id === entry.outfit?.id)
          if (entry.outfit && !sameOutfitSnapshot(current, entry.outfit)) {
            addNotice({ text: '옷차림을 기록하지 못했습니다.', detail: '코디가 바뀌었어요. 다시 선택해 주세요.', icon: 'conflict' })
            return
          }
          void recordOutfit(readOutfitDate().dateTime, entry, tab)
        }}>{toastStack}</ConfirmDialog>
      )}
      {deleteRequest && (
        <ConfirmDialog
          message={deleteRequest.kind === 'outfit' ? '코디를 삭제하시겠습니까?' : `${shortOutfitDate(deleteRequest.date)}의 옷차림 기록을 삭제하시겠습니까?`}
          onClose={() => setDeleteRequest(null)}
          onConfirm={() => {
            setDeleteRequest(null)
            if (deleteRequest.kind === 'outfit') {
              // 내 코디 창에서 지웠다면 창도 닫습니다(되돌리기로 복원돼도 다시 뜨지 않게).
              setOutfitDetail(null)
              void deleteOutfit(deleteRequest.outfitId, deleteRequest.source)
            }
            else void deleteRecord(deleteRequest.date)
          }}>{toastStack}</ConfirmDialog>
      )}
      <p className={status.visible && !calendarDate ? 'outfit-error' : 'outfit-sr-only'} role="status">{status.text}</p>
      {calendarDate && (
        <CalendarDialog date={calendarDate} detail={Boolean(record)} pending={pending} onClose={closeCalendar}>
          {!editor && !deleteRequest && toastStack}
          {record ? (
            <>
              <article className="outfit-card">
                <header className="outfit-card-heading">
                  <OutfitRecordHeading record={record} />
                  <div className="outfit-card-actions">
                    <button id={calendarId + '-edit'} type="button" className="outfit-icon-button" disabled={pending}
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
                <button type="button" className="outfit-record-delete" disabled={pending} onClick={() => setDeleteRequest({ kind: 'record', date: calendarDate })}>삭제하기</button>
              </footer>
            </>
          ) : renderList('picker')}
          {status.visible && <p className="outfit-error" role="status">{status.text}</p>}
        </CalendarDialog>
      )}
      {editor && (
        <OutfitEditor
          initial={editor.initial} editing={editor.source === 'record' || Boolean(editor.editing)} colors={store.colors} save={saveOutfit}
          pending={pending} saveError={status.visible ? status.text : ''}
          notices={toastStack}
          catalogPhotoPreview={catalogPhotoStyle(editor.initial.catalogPhoto)}
          addColor={(color) => { if (!store.colors.includes(color)) commit({ ...store, colors: [...store.colors, color] }) }}
          removeColor={(color) => commit({ ...store, colors: store.colors.filter((item) => item !== color) }, { announcement: `${color} 색상을 목록에서 삭제했어요.` })}
          onClose={() => setEditor(null)}
        />
      )}
      {loginPrompt && <LoginRequiredDialog action={loginPrompt.action} onCancel={cancelLogin} onLogin={onOutfitLogin} />}
    </div>
  )
}
