import type { OutfitStyle, PieceKind, Pieces } from './recommendation'
import { pieceKinds } from './recommendation.ts'
import { photoCatalog } from './outfit-photo-catalog.ts'
import type { Gender, ReadyPhoto } from './outfit-photo-catalog'

export type CatalogPhoto = Pick<ReadyPhoto, 'sheet' | 'slot'> & { shoeName?: string }

export function findCatalogPhoto(photo?: CatalogPhoto) {
  return photo && photoCatalog.find(({ sheet, slot }) => sheet === photo.sheet && slot === photo.slot)
}

export function matchingCatalogPhoto(pieces: Pieces, photo?: CatalogPhoto) {
  const original = findCatalogPhoto(photo)
  if (!photo || !original) return

  const matches = (kind: Exclude<PieceKind, 'shoes'>) => (pieces[kind]?.[0].trim() ?? '') === (original[kind]?.name ?? '')
  const shoeName = pieces.shoes?.[0].trim() ?? ''
  const originalShoes = photo.shoeName === undefined ? original.shoes : [photo.shoeName]
  const shoesMatch = originalShoes.length ? originalShoes.includes(shoeName) : !shoeName
  if (matches('outer') && matches('top') && matches('bottom') && shoesMatch) return photo
}

export type PersonalOutfit = {
  id: string
  title: string
  showDefaultTitle?: boolean
  style: OutfitStyle
  pieces: Pieces
  photo: string
  catalogPhoto?: CatalogPhoto
  recommendationId?: string
}
export type OutfitRecord = Omit<PersonalOutfit, 'id' | 'recommendationId'> & { suggested?: boolean; outfitId?: string }
export type OutfitList = 'today' | 'picker'
type RecommendationPreferences = { recommendations: boolean; gender: Gender }
export type OutfitData = {
  outfits: PersonalOutfit[]
  records: Partial<Record<string, OutfitRecord>>
  favorites: string[]
}
export type DeviceSettings = RecommendationPreferences & {
  colors: string[]
  pickerPreferences: RecommendationPreferences
}
export type OutfitStore = OutfitData & DeviceSettings

export const deviceSettingsKey = 'today-outfit.outfit-settings'
const legacyOutfitStorageKey = 'today-outfit.outfits'
const defaultPreferences: RecommendationPreferences = { recommendations: true, gender: 'men' }
const defaultOutfitTitle = '내 코디'

export function outfitDisplayTitle(outfit: Pick<PersonalOutfit, 'title' | 'showDefaultTitle' | 'recommendationId'>) {
  return outfit.title || (outfit.showDefaultTitle || outfit.recommendationId ? defaultOutfitTitle : '')
}

export function sameOutfitPieces(first: Pieces, second: Pieces) {
  return pieceKinds.every((kind) => first[kind]?.[0] === second[kind]?.[0] && first[kind]?.[1] === second[kind]?.[1])
}

export function encodeOutfitSnapshot(value: OutfitRecord | undefined) {
  return value === undefined ? undefined : JSON.stringify(value, (_key, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([left], [right]) => left.localeCompare(right)))
      : item,
  )
}

export function sameOutfitSnapshot(first: OutfitRecord | undefined, second: OutfitRecord) {
  return first === second || encodeOutfitSnapshot(first) === encodeOutfitSnapshot(second)
}

export function findRecordedOutfit(record: OutfitRecord, outfits: PersonalOutfit[]) {
  if (record.outfitId) return outfits.find(({ id }) => id === record.outfitId)
  if (record.suggested) return

  // Older records only saved a snapshot. Link it when exactly one card matches.
  const matches = outfits.filter((outfit) =>
    outfit.title === record.title && outfit.style === record.style && outfit.photo === record.photo &&
    outfit.catalogPhoto?.sheet === record.catalogPhoto?.sheet && outfit.catalogPhoto?.slot === record.catalogPhoto?.slot &&
    sameOutfitPieces(outfit.pieces, record.pieces),
  )
  return matches.length === 1 ? matches[0] : undefined
}

export function readDeviceSettings(): DeviceSettings {
  const empty: DeviceSettings = { colors: [], ...defaultPreferences, pickerPreferences: defaultPreferences }
  try {
    const value = JSON.parse(localStorage.getItem(deviceSettingsKey) ?? localStorage.getItem(legacyOutfitStorageKey) ?? 'null') as Partial<DeviceSettings> | null
    const todayPreferences: RecommendationPreferences = {
      recommendations: value?.recommendations !== false,
      gender: value?.gender === 'women' ? 'women' : 'men',
    }
    const picker = value?.pickerPreferences
    return {
      colors: Array.isArray(value?.colors) ? value.colors : [],
      ...todayPreferences,
      pickerPreferences: {
        recommendations: typeof picker?.recommendations === 'boolean' ? picker.recommendations : todayPreferences.recommendations,
        gender: picker?.gender === 'women' || picker?.gender === 'men' ? picker.gender : todayPreferences.gender,
      },
    }
  } catch {
    return empty
  }
}

export function writeDeviceSettings({ colors, gender, recommendations, pickerPreferences }: DeviceSettings) {
  try {
    localStorage.setItem(deviceSettingsKey, JSON.stringify({ colors, gender, recommendations, pickerPreferences }))
    return true
  } catch {
    return false
  }
}

const roundKeys = { today: 'today-outfit.recommendation-round', picker: 'today-outfit.picker-recommendation-round' }
const currentRounds: Partial<Record<OutfitList, number>> = {}

export function advanceOutfitRound(source: OutfitList, step = 1) {
  const roundKey = roundKeys[source]
  let previous = currentRounds[source]
  if (previous === undefined) {
    previous = -1
    try {
      const value = localStorage.getItem(roundKey)
      const stored = value === null ? -1 : Number(value)
      if (Number.isSafeInteger(stored) && stored >= 0) previous = stored
    } catch {
      // The rotation still works for the current visit.
    }
  }
  const round = (previous + step) % 1_000_000
  currentRounds[source] = round
  try {
    localStorage.setItem(roundKey, String(round))
  } catch {
    // Browsers may block storage.
  }
  return round
}

export function readOutfitRound(source: OutfitList) {
  return currentRounds[source] ?? advanceOutfitRound(source)
}
