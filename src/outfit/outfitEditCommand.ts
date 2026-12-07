import { sameOutfitSnapshot } from './outfitStore.ts'
import type { OutfitRecord, OutfitStore, PersonalOutfit } from './outfitStore'

export function restoreDeletedOutfit(store: OutfitStore, outfit: PersonalOutfit, index: number, favorite: boolean) {
  if (store.outfits.some(({ id }) => id === outfit.id)) return
  const outfits = store.outfits.slice()
  outfits.splice(index, 0, outfit)
  const favorites = favorite && !store.favorites.includes(outfit.id) ? [...store.favorites, outfit.id] : store.favorites
  return { ...store, outfits, favorites }
}

export function undoOutfitEdit(store: OutfitStore, before: PersonalOutfit, after: PersonalOutfit) {
  const current = store.outfits.find(({ id }) => id === after.id)
  if (!sameOutfitSnapshot(current, after)) return
  return { ...store, outfits: store.outfits.map((outfit) => outfit.id === after.id ? before : outfit) }
}

export function undoRecordEdit(store: OutfitStore, date: string, beforeRecord: OutfitRecord, afterRecord: OutfitRecord,
  beforeOutfit: PersonalOutfit | undefined, afterOutfit: PersonalOutfit) {
  if (!sameOutfitSnapshot(store.records[date], afterRecord)) return
  const records = { ...store.records, [date]: beforeRecord }
  if (beforeOutfit) {
    const next = undoOutfitEdit(store, beforeOutfit, afterOutfit)
    return next && { ...next, records }
  }
  const current = store.outfits.find(({ id }) => id === afterOutfit.id)
  if (!sameOutfitSnapshot(current, afterOutfit) || store.favorites.includes(afterOutfit.id) ||
      Object.values(records).some((record) => record?.outfitId === afterOutfit.id)) return
  return { ...store, records, outfits: store.outfits.filter(({ id }) => id !== afterOutfit.id) }
}
