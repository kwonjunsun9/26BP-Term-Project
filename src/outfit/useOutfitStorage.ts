import { useCallback, useEffect, useState } from 'react'
import { auth, firestore, firestoreOrigin } from '../firebase'
import { connecting } from './accountConnectionState'
import type { ConnectionState } from './accountConnectionState'
import { diagnoseAccountOutfits, subscribeAccountOutfits } from './accountOutfitConnection'
import { checkAccountOutfitConnection, observeAccountOutfits, saveAccountOutfits } from './outfitFirestore'
import { deviceSettingsKey, readDeviceSettings, writeDeviceSettings } from './outfitStore'
import type { OutfitData, OutfitStore } from './outfitStore'

const empty: OutfitData = { outfits: [], records: {}, favorites: [] }
const accountLoadTimeout = 10_000
export class LoginRequiredError extends Error {}

export default function useOutfitStorage(uid?: string) {
  const [local, setLocal] = useState(readDeviceSettings)
  const [{ attempt, state }, setConnection] = useState(() => ({ attempt: 0, state: connecting() }))
  const { message, canRetry } = state.view
  const account = uid && state.name === 'ready' ? state.data : undefined
  const canWrite = Boolean(uid) && state.view.canWrite
  const ready = !uid || state.view.ready
  const store = { ...local, ...(account ?? empty) }

  const transition = useCallback((fromAttempt: number, event: (current: ConnectionState) => ConnectionState) => {
    setConnection((current) => {
      if (current.attempt !== fromAttempt) return current
      const next = event(current.state)
      return next === current.state ? current : { attempt: current.attempt, state: next }
    })
  }, [])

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
      transition(attempt, (current) => current.onError('not-configured'))
      return
    }

    return subscribeAccountOutfits(firestore, uid, {
      observe: observeAccountOutfits,
      onData: (data) => transition(attempt, (current) => current.onData(data)),
      onError: (code) => transition(attempt, (current) => current.onError(code)),
    })
  }, [uid, attempt, transition])

  useEffect(() => {
    if (!uid || !firestore) return
    if (state.name === 'connecting') {
      const timeout = setTimeout(() => transition(attempt, (current) => current.onTimeout()), accountLoadTimeout)
      return () => clearTimeout(timeout)
    }
    if (state.name !== 'delayed') return

    const project = firestore.app.options.projectId
    return diagnoseAccountOutfits(async (signal) => {
      const user = auth?.currentUser
      if (!project || !user || user.uid !== uid) return
      const token = await user.getIdToken()
      if (signal.aborted) return
      return checkAccountOutfitConnection(firestoreOrigin, project, uid, token, signal)
    }, (code) => transition(attempt, (current) => current.onDiagnosis(code)))
  }, [uid, attempt, state.name, transition])

  function retry() {
    setConnection((current) => {
      const next = current.state.retry()
      return next === current.state ? current : { attempt: current.attempt + 1, state: next }
    })
  }

  async function save(next: OutfitStore) {
    const { outfits, records, favorites, colors, gender, recommendations, pickerPreferences } = next
    if (outfits !== store.outfits || records !== store.records || favorites !== store.favorites) {
      if (!uid || auth?.currentUser?.uid !== uid) throw new LoginRequiredError('Login required')
      if (!firestore || !account || !canWrite) throw new Error('Account outfits unavailable')
      await saveAccountOutfits(firestore, uid, account, next)
      // Use a newer snapshot if the listener received one during the save.
      transition(attempt, (current) => current.name === 'ready' && current.data === account
        ? current.onData({ outfits, records, favorites })
        : current)
    }
    if (colors === local.colors && pickerPreferences === local.pickerPreferences &&
        gender === local.gender && recommendations === local.recommendations) return true
    const deviceSettings = { colors, gender, recommendations, pickerPreferences }
    setLocal(deviceSettings)
    return writeDeviceSettings(deviceSettings)
  }

  return { store, save, ready, canWrite, message, canRetry, retry }
}
