import type { OutfitStyle, Pieces } from './recommendation'
import type { Gender, ReadyPhoto } from './outfit-photo-catalog'

export type CatalogPhoto = Pick<ReadyPhoto, 'sheet' | 'slot'>

export type PersonalOutfit = {
  id: string
  title: string
  style: OutfitStyle
  pieces: Pieces
  photo: string
  catalogPhoto?: CatalogPhoto
  recommendationId?: string
}
export type OutfitStore = {
  outfits: PersonalOutfit[]
  favorites: string[]
  colors: string[]
  recommendations: boolean
  gender: Gender
}

const key = 'today-outfit.outfits'

export function readOutfitStore(): OutfitStore {
  const empty: OutfitStore = { outfits: [], favorites: [], colors: [], recommendations: true, gender: 'men' }
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<OutfitStore> | null
    return {
      outfits: Array.isArray(value?.outfits) ? value.outfits : [],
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
