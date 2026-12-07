import { collection, doc, onSnapshot, onSnapshotsInSync, runTransaction } from 'firebase/firestore'
import type { Firestore } from 'firebase/firestore'
import type { OutfitData, OutfitRecord, PersonalOutfit } from './outfitStore'

export { checkAccountOutfitConnection } from './accountOutfitConnection.ts'

type OutfitDocument = Omit<PersonalOutfit, 'id'> & { favorite: boolean }
type DocumentValue = OutfitDocument | OutfitRecord
type Change = {
  kind: 'outfits' | 'records'
  key: string
  before?: string
  after?: string
}

export class OutfitConflict extends Error {}

function encode(value: DocumentValue | undefined) {
  return value === undefined ? undefined : JSON.stringify(value, (_key, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([left], [right]) => left.localeCompare(right)))
      : item,
  )
}

export function sameOutfitSnapshot(first: OutfitRecord | undefined, second: OutfitRecord) {
  return first === second || encode(first) === encode(second)
}

function outfitDocuments(data: OutfitData) {
  const favorites = new Set(data.favorites)
  return Object.fromEntries(data.outfits.map(({ id, ...outfit }) => [id, { ...outfit, favorite: favorites.has(id) }]))
}

function changedDocuments(before: OutfitData, after: OutfitData) {
  const changes: Change[] = []
  function compare(kind: Change['kind'], first: Record<string, DocumentValue | undefined>, second: typeof first) {
    for (const key of new Set([...Object.keys(first), ...Object.keys(second)])) {
      if (first[key] === second[key]) continue
      const previous = encode(first[key])
      const next = encode(second[key])
      if (previous !== next) changes.push({ kind, key, before: previous, after: next })
    }
  }
  if (before.outfits !== after.outfits || before.favorites !== after.favorites) {
    compare('outfits', outfitDocuments(before), outfitDocuments(after))
  }
  if (before.records !== after.records) compare('records', before.records, after.records)
  return changes
}

export function observeAccountOutfits(db: Firestore, uid: string, publish: (data: OutfitData) => void, onError: (error: Error) => void) {
  let outfits: Pick<OutfitData, 'outfits' | 'favorites'> | undefined
  let records: OutfitData['records'] | undefined
  let changed = false

  const stopOutfits = onSnapshot(collection(db, 'users', uid, 'outfits'), { includeMetadataChanges: true }, (snapshot) => {
    if (snapshot.metadata.fromCache && !outfits) return
    const entries = snapshot.docs.map((entry) => {
      const { favorite, createdAt, ...outfit } = entry.data() as OutfitDocument & { createdAt?: number }
      return { outfit: { ...outfit, id: entry.id }, favorite, createdAt: createdAt ?? 0 }
    }).sort((a, b) => a.createdAt - b.createdAt || a.outfit.id.localeCompare(b.outfit.id))
    outfits = {
      outfits: entries.map(({ outfit }) => outfit),
      favorites: entries.filter(({ favorite }) => favorite).map(({ outfit }) => outfit.id),
    }
    changed = true
  }, onError)
  const stopRecords = onSnapshot(collection(db, 'users', uid, 'records'), { includeMetadataChanges: true }, (snapshot) => {
    if (snapshot.metadata.fromCache && !records) return
    records = Object.fromEntries(snapshot.docs.map((entry) => [entry.id, entry.data() as OutfitRecord]))
    changed = true
  }, onError)
  const stopPublish = onSnapshotsInSync(db, () => {
    if (!changed || !outfits || !records) return
    changed = false
    publish({ ...outfits, records })
  })

  return () => {
    stopPublish()
    stopOutfits()
    stopRecords()
  }
}

function writeChanges(db: Firestore, uid: string, changes: Change[]) {
  const refs = changes.map(({ kind, key }) => doc(db, 'users', uid, kind, key))
  const createdAt = Date.now()
  return runTransaction(db, async (transaction) => {
    const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)))
    changes.forEach(({ kind, before, after }, index) => {
      const snapshot = snapshots[index]
      const { createdAt: existingCreatedAt, ...existing } = snapshot.data() ?? {}
      if (encode(snapshot.exists() ? existing as DocumentValue : undefined) !== before) throw new OutfitConflict()
      if (after === undefined) {
        transaction.delete(refs[index])
      } else {
        const value = JSON.parse(after)
        transaction.set(refs[index], kind === 'outfits' ? { ...value, createdAt: existingCreatedAt ?? createdAt } : value)
      }
    })
  })
}

export async function saveAccountOutfits(db: Firestore, uid: string, before: OutfitData, after: OutfitData) {
  const changes = changedDocuments(before, after)
  if (changes.length) await writeChanges(db, uid, changes)
}
