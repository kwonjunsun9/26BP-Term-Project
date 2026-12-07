import type { OutfitCalendarSelection } from './OutfitCalendar'
import type { OutfitDraft } from './OutfitEditor'
import type { OutfitList } from './outfitStore'
import { outfitStyles, pieceLabels } from './recommendation.ts'
import type { OutfitTab, RecommendedOutfit } from './recommendation'

export type PendingOutfitAction =
  | { kind: 'save-draft'; draft: OutfitDraft; source: OutfitList; editing?: string; favorite?: boolean }
  | ({ kind: 'open-calendar'; tab: OutfitTab } & OutfitCalendarSelection)
  | { kind: 'record'; date: string; suggestion: RecommendedOutfit }
  | { kind: 'favorite'; suggestion: RecommendedOutfit }

const key = 'today-outfit.pending-action'
const maxAge = 10 * 60_000

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isStyle(value: unknown) {
  return typeof value === 'string' && Object.hasOwn(outfitStyles, value)
}

function isSlot(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isPieces(value: unknown) {
  return isObject(value) && Object.entries(value).every(([kind, piece]) =>
    Object.hasOwn(pieceLabels, kind) && Array.isArray(piece) && piece.length === 2 &&
    piece.every((text) => typeof text === 'string'),
  )
}

function isSuggestion(value: unknown) {
  return isObject(value) && typeof value.id === 'string' && typeof value.sheet === 'string' &&
    isSlot(value.slot) && isPieces(value.pieces) && Array.isArray(value.styles) &&
    value.styles.length > 0 && value.styles.every(isStyle)
}

function isDraft(value: unknown) {
  if (!isObject(value) || typeof value.title !== 'string' || typeof value.photo !== 'string' ||
    !isStyle(value.style) || !isPieces(value.pieces) ||
    (value.showDefaultTitle !== undefined && typeof value.showDefaultTitle !== 'boolean')) return false
  const photo = value.catalogPhoto
  return photo === undefined || (isObject(photo) && typeof photo.sheet === 'string' && isSlot(photo.slot) &&
    (photo.shoeName === undefined || typeof photo.shoeName === 'string'))
}

function isDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isPendingAction(value: unknown): value is PendingOutfitAction {
  if (!isObject(value)) return false
  switch (value.kind) {
    case 'save-draft':
      return isDraft(value.draft) && (value.source === 'today' || value.source === 'picker') &&
        (value.editing === undefined || typeof value.editing === 'string') &&
        (value.favorite === undefined || typeof value.favorite === 'boolean')
    case 'open-calendar':
      return isDate(value.date) && (value.view === 'month' || value.view === 'week') &&
        (value.tab === 'favorites' || isStyle(value.tab))
    case 'record': return isDate(value.date) && isSuggestion(value.suggestion)
    case 'favorite': return isSuggestion(value.suggestion)
    default: return false
  }
}

export function savePendingAction(action: PendingOutfitAction, now = Date.now()) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ action, savedAt: now }))
    return true
  } catch {
    return false
  }
}

export function takePendingAction(now = Date.now()): PendingOutfitAction | undefined {
  try {
    const raw = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    if (!raw) return
    const stored: unknown = JSON.parse(raw)
    if (!isObject(stored) || typeof stored.savedAt !== 'number') return
    const age = now - stored.savedAt
    if (!Number.isFinite(age) || age < 0 || age >= maxAge || !isPendingAction(stored.action)) return
    return stored.action
  } catch {
    return undefined
  }
}

export function clearPendingAction() {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Browsers may block session storage.
  }
}
