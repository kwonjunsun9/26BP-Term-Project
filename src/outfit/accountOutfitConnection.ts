import type { Firestore } from 'firebase/firestore'
import type { observeAccountOutfits } from './outfitFirestore'
import type { OutfitData } from './outfitStore'

const accountLoadTimeout = 10_000
const diagnosisTimeout = 5_000

export function accountReadMessage(code: string) {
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

export async function checkAccountOutfitConnection(origin: string, project: string, uid: string, token: string, signal: AbortSignal, fetchImpl = fetch) {
  const parent = `${origin}/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`
  const responses = await Promise.all(['records', 'outfits'].map((kind) =>
    fetchImpl(`${parent}/${kind}?pageSize=1&mask.fieldPaths=connectionCheck`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal,
    }),
  ))
  const failure = responses.find((response) => !response.ok)
  if (!failure) return 'listen-timeout'
  if (failure.status === 404) return 'not-found'
  if (failure.status === 401) return 'unauthenticated'
  if (failure.status === 403) {
    const body = await failure.json().catch(() => undefined)
    const details: ({ reason?: string } | null)[] | undefined = body?.error?.details
    if (Array.isArray(details) && details.some((detail) =>
      detail?.reason === 'SERVICE_DISABLED' || detail?.reason === 'API_KEY_SERVICE_BLOCKED',
    )) return 'service-disabled'
    return 'permission-denied'
  }
  return 'unavailable'
}

type ConnectionOptions = {
  observe: typeof observeAccountOutfits
  onData: (data: OutfitData) => void
  onError: (message: string) => void
  timeoutMs?: number
  diagnose: (signal: AbortSignal) => Promise<string | undefined>
}

export function subscribeAccountOutfits(db: Firestore, uid: string, {
  observe, onData, onError, timeoutMs = accountLoadTimeout, diagnose,
}: ConnectionOptions) {
  const probe = new AbortController()
  let active = true
  let failed = false
  const timeout = setTimeout(() => {
    onError('계정 저장소의 응답을 받지 못했어요. 연결과 Cloud Firestore 설정을 확인하고 다시 시도해 주세요.')
    const deadline = setTimeout(() => probe.abort(), diagnosisTimeout)
    probe.signal.addEventListener('abort', () => clearTimeout(deadline), { once: true })
    void diagnose(probe.signal).then((code) => {
      if (!probe.signal.aborted && code) onError(accountReadMessage(code))
    }).catch(() => {
      // Keep the original timeout message if the diagnostic request also fails.
    }).finally(() => clearTimeout(deadline))
  }, timeoutMs)

  function stopWaiting() {
    clearTimeout(timeout)
    probe.abort()
  }

  const stop = observe(db, uid, (data) => {
    if (!active || failed) return
    stopWaiting()
    onData(data)
  }, (error) => {
    if (!active || failed) return
    failed = true
    stopWaiting()
    const code = 'code' in error && typeof error.code === 'string' ? error.code : ''
    onError(accountReadMessage(code))
  })

  return () => {
    active = false
    stopWaiting()
    stop()
  }
}
