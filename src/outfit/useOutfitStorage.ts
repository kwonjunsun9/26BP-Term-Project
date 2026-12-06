import { useEffect, useMemo, useState } from 'react'
import { FirebaseError } from 'firebase/app'
import { auth, firestore, firestoreOrigin } from '../firebase'
import { checkAccountOutfitConnection, getGuestOutfitImport, importAccountOutfits, observeAccountOutfits, saveAccountOutfits } from './outfitFirestore'
import { outfitStorageKey, readOutfitStore, writeOutfitStore } from './outfitStore'
import type { OutfitData, OutfitStore } from './outfitStore'

const empty: OutfitData = { outfits: [], records: {}, favorites: [] }
const accountLoadTimeout = 10_000

function accountReadMessage(code: string) {
  switch (code) {
    case 'permission-denied':
      return '계정 기록을 읽을 권한이 없어요. 현재 Firebase 프로젝트에 Firestore 규칙이 적용됐는지 확인해 주세요.'
    case 'not-found':
    case 'failed-precondition':
      return '계정 저장소를 열 수 없어요. Firebase 프로젝트의 기본 Cloud Firestore 데이터베이스 설정을 확인해 주세요.'
    case 'service-disabled':
      return '현재 프로젝트에서 Cloud Firestore API를 사용할 수 없어요. Firebase 프로젝트의 API 사용 설정을 확인해 주세요.'
    case 'unauthenticated':
      return '계정 인증을 확인하지 못했어요. 로그아웃 후 다시 로그인해 주세요.'
    case 'listen-timeout':
      return '계정 저장소에는 연결됐지만 실시간 응답이 지연됐어요. 네트워크를 확인하고 다시 시도해 주세요.'
    default:
      return '계정의 코디와 기록을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.'
  }
}

export default function useOutfitStorage(uid?: string) {
  const [local, setLocal] = useState(readOutfitStore)
  const [account, setAccount] = useState<OutfitData>()
  const [readError, setReadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const ready = !uid || Boolean(account) && !readError
  const store = uid ? { ...local, ...(readError ? empty : account ?? empty) } : local
  const guestImport = useMemo(() => uid && account ? getGuestOutfitImport(local, account) : empty, [uid, account, local])
  const importCount = guestImport.outfits.length + Object.keys(guestImport.records).length

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === outfitStorageKey || event.key === null) setLocal(readOutfitStore())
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
    const probe = new AbortController()
    let failed = false
    async function diagnose() {
      const user = auth?.currentUser
      if (!project || !user || user.uid !== uid) return
      const deadline = window.setTimeout(() => probe.abort(), 5000)
      try {
        const token = await user.getIdToken()
        if (probe.signal.aborted) return
        const code = await checkAccountOutfitConnection(firestoreOrigin, project, uid, token, probe.signal)
        if (!probe.signal.aborted) setReadError(accountReadMessage(code))
      } catch {
        // Keep the original timeout message if the diagnostic request also fails.
      } finally {
        window.clearTimeout(deadline)
      }
    }

    const timeout = window.setTimeout(() => {
      setReadError('계정 저장소의 응답을 받지 못했어요. 연결과 Cloud Firestore 설정을 확인하고 다시 시도해 주세요.')
      void diagnose()
    }, accountLoadTimeout)
    const stop = observeAccountOutfits(firestore, uid, (data) => {
      if (failed) return
      window.clearTimeout(timeout)
      probe.abort()
      setAccount(data)
      setReadError('')
    }, (error) => {
      failed = true
      window.clearTimeout(timeout)
      probe.abort()
      setReadError(accountReadMessage(error instanceof FirebaseError ? error.code : ''))
    })
    return () => {
      window.clearTimeout(timeout)
      probe.abort()
      stop()
    }
  }, [uid, attempt])

  function retry() {
    setAccount(undefined)
    setReadError('')
    setAttempt((value) => value + 1)
  }

  async function save(next: OutfitStore) {
    if (!uid) {
      setLocal(next)
      return writeOutfitStore(next)
    }
    const { outfits, records, favorites, colors, gender, recommendations, pickerPreferences } = next
    if (outfits !== store.outfits || records !== store.records || favorites !== store.favorites) {
      if (!firestore || !account || readError) throw new Error('Account outfits unavailable')
      await saveAccountOutfits(firestore, uid, account, next)
      // 반영을 기다리는 동안 다른 스냅샷을 받았다면 최신 구독 결과를 사용합니다.
      setAccount((current) => current === account ? { outfits, records, favorites } : current)
    }
    if (colors === local.colors && pickerPreferences === local.pickerPreferences &&
        gender === local.gender && recommendations === local.recommendations) return true
    const deviceSettings = { ...readOutfitStore(), colors, gender, recommendations, pickerPreferences }
    setLocal(deviceSettings)
    return writeOutfitStore(deviceSettings)
  }

  function importGuestData() {
    if (!firestore || !uid || !account || readError) throw new Error('Account outfits unavailable')
    return importAccountOutfits(firestore, uid, guestImport)
  }

  return { store, save, ready, readError, retry, importCount, importGuestData }
}
