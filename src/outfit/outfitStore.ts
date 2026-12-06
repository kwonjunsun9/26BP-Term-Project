import type { OutfitStyle, PieceKind, Pieces } from './recommendation'
import { pieceKinds } from './recommendation'
import { photoCatalog } from './outfit-photo-catalog'
import type { Gender, ReadyPhoto } from './outfit-photo-catalog'
import { outfitColorValue } from './outfitColors'

export type CatalogPhoto = Pick<ReadyPhoto, 'sheet' | 'slot'>

function colorKey(color = '') {
  return (outfitColorValue(color) || color).toLowerCase()
}

export function matchingCatalogPhoto(pieces: Pieces, photo?: CatalogPhoto) {
  if (!photo) return
  const original = photoCatalog.find(({ sheet, slot }) => sheet === photo.sheet && slot === photo.slot)
  if (!original) return

  const matches = (kind: Exclude<PieceKind, 'shoes'>) => {
    const name = pieces[kind]?.[0].trim() ?? ''
    const color = name ? pieces[kind]?.[1] : undefined
    const source = original[kind]
    return name === (source?.name ?? '') && colorKey(color) === colorKey(source?.color)
  }

  const shoeName = pieces.shoes?.[0].trim() ?? ''
  const shoesMatch = original.shoes.length
    ? original.shoes.includes(shoeName) && colorKey(pieces.shoes?.[1]) === colorKey(original.shoeColor)
    : !shoeName
  if (matches('outer') && matches('top') && matches('bottom') && shoesMatch) return photo
}

export type PersonalOutfit = {
  id: string
  title: string
  style: OutfitStyle
  pieces: Pieces
  photo: string
  catalogPhoto?: CatalogPhoto
  recommendationId?: string
}
export type OutfitRecord = Omit<PersonalOutfit, 'id' | 'recommendationId'> & { suggested?: boolean; outfitId?: string }
export type OutfitStore = {
  outfits: PersonalOutfit[]
  records: Partial<Record<string, OutfitRecord>>
  favorites: string[]
  colors: string[]
  recommendations: boolean
  gender: Gender
}

const key = 'today-outfit.outfits'

export function sameOutfitPieces(first: Pieces, second: Pieces) {
  return pieceKinds.every((kind) => first[kind]?.[0] === second[kind]?.[0] && first[kind]?.[1] === second[kind]?.[1])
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

export function readOutfitStore(): OutfitStore {
  const empty: OutfitStore = { outfits: [], records: {}, favorites: [], colors: [], recommendations: true, gender: 'men' }
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<OutfitStore> | null
    return {
      outfits: Array.isArray(value?.outfits) ? value.outfits : [],
      records: value?.records && typeof value.records === 'object' && !Array.isArray(value.records) ? value.records : {},
      favorites: Array.isArray(value?.favorites) ? value.favorites : [],
      colors: Array.isArray(value?.colors) ? value.colors : [],
      recommendations: value?.recommendations !== false,
      gender: value?.gender === 'women' ? 'women' : empty.gender,
    }
  } catch {
    return empty
  }
}

export function writeOutfitStore(store: OutfitStore) {
  try {
    localStorage.setItem(key, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

const roundKey = 'today-outfit.recommendation-round'
let currentRound: number | undefined

export function advanceOutfitRound(step = 1) {
  if (currentRound === undefined) {
    let previous = -1
    try {
      const value = localStorage.getItem(roundKey)
      const stored = value === null ? -1 : Number(value)
      if (Number.isSafeInteger(stored) && stored >= 0) previous = stored
    } catch {
      // The rotation still works for the current visit.
    }
    currentRound = previous
  }
  currentRound = (currentRound + step) % 1_000_000
  try {
    localStorage.setItem(roundKey, String(currentRound))
  } catch {
    // Browsers may block storage.
  }
  return currentRound
}

export function readOutfitRound() {
  return currentRound ?? advanceOutfitRound()
}
