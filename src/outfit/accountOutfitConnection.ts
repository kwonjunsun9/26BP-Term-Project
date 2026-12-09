import type { Firestore } from 'firebase/firestore'
import type { observeAccountOutfits } from './outfitFirestore'
import type { OutfitData } from './outfitStore'
import type { RepositoryErrorCode } from './accountConnectionState.ts'

const diagnosisTimeout = 5_000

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
  onError: (code: RepositoryErrorCode) => void
}

export function subscribeAccountOutfits(db: Firestore, uid: string, { observe, onData, onError }: ConnectionOptions) {
  let active = true
  const stop = observe(db, uid, (data) => {
    if (active) onData(data)
  }, (error) => {
    if (!active) return
    onError('code' in error && typeof error.code === 'string' ? error.code : 'unavailable')
  })

  return () => {
    active = false
    stop()
  }
}

export function diagnoseAccountOutfits(
  diagnose: (signal: AbortSignal) => Promise<RepositoryErrorCode | undefined>,
  onDiagnosis: (code: RepositoryErrorCode) => void,
) {
  const probe = new AbortController()
  const fallback = 'load-timeout'
  const deadline = setTimeout(() => finish(fallback), diagnosisTimeout)

  function stop() {
    clearTimeout(deadline)
    probe.abort()
  }

  function finish(code: RepositoryErrorCode) {
    if (probe.signal.aborted) return
    stop()
    onDiagnosis(code)
  }

  void diagnose(probe.signal).then(
    (code) => finish(code ?? fallback),
    () => finish(fallback),
  )

  return stop
}
