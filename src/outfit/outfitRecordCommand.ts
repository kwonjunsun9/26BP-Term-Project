import type { OutfitRecord, OutfitStore } from './outfitStore'

export function deleteRecordCommand(date: string, record: OutfitRecord) {
  return {
    execute(store: OutfitStore): OutfitStore | undefined {
      if (store.records[date] !== record) return
      const records = { ...store.records }
      delete records[date]
      return { ...store, records }
    },
    undo(store: OutfitStore): OutfitStore | undefined {
      if (store.records[date]) return
      return { ...store, records: { ...store.records, [date]: record } }
    },
  }
}
