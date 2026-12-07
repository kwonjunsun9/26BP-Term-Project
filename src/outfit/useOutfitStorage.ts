import { useEffect, useState } from 'react'
import { auth, firestore, firestoreOrigin } from '../firebase'
import { subscribeAccountOutfits } from './accountOutfitConnection'
import { checkAccountOutfitConnection, observeAccountOutfits, saveAccountOutfits } from './outfitFirestore'
import { deviceSettingsKey, readDeviceSettings, writeDeviceSettings } from './outfitStore'
import type { OutfitData, OutfitStore } from './outfitStore'

const empty: OutfitData = { outfits: [], records: {}, favorites: [] }
export class LoginRequiredError extends Error {}

export default function useOutfitStorage(uid?: string) {
  const [local, setLocal] = useState(readDeviceSettings)
  const [account, setAccount] = useState<OutfitData>()
  const [readError, setReadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const accountData = uid && !readError ? account : undefined
  const canWrite = Boolean(accountData)
  const ready = !uid || canWrite
  const store = { ...local, ...(accountData ?? empty) }

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === deviceSettingsKey || event.key === null) setLocal(readDeviceSettings())
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  useEffect(() => {
    if (!uid) return
    if (!firestore) {
      setReadError('계정 저장소를 연결할 수 없어요. Firebase 프로젝트 설정을 확인해 주세요.')
      return
    }

    const project = firestore.app.options.projectId
    return subscribeAccountOutfits(firestore, uid, {
      observe: observeAccountOutfits,
      onData(data) {
        setAccount(data)
        setReadError('')
      },
      onError: setReadError,
      async diagnose(signal) {
        const user = auth?.currentUser
        if (!project || !user || user.uid !== uid) return
        const token = await user.getIdToken()
        if (signal.aborted) return
        return checkAccountOutfitConnection(firestoreOrigin, project, uid, token, signal)
      },
    })
  }, [uid, attempt])

  function retry() {
    setAccount(undefined)
    setReadError('')
    setAttempt((value) => value + 1)
  }

  async function save(next: OutfitStore) {
    const { outfits, records, favorites, colors, gender, recommendations, pickerPreferences } = next
    if (outfits !== store.outfits || records !== store.records || favorites !== store.favorites) {
      if (!uid || auth?.currentUser?.uid !== uid) throw new LoginRequiredError('Login required')
      if (!firestore || !account || !canWrite) throw new Error('Account outfits unavailable')
      await saveAccountOutfits(firestore, uid, account, next)
      // Use a newer snapshot if the listener received one during the save.
      setAccount((current) => current === account ? { outfits, records, favorites } : current)
    }
    if (colors === local.colors && pickerPreferences === local.pickerPreferences &&
        gender === local.gender && recommendations === local.recommendations) return true
    const deviceSettings = { colors, gender, recommendations, pickerPreferences }
    setLocal(deviceSettings)
    return writeDeviceSettings(deviceSettings)
  }

  return { store, save, ready, canWrite, readError, retry }
}
