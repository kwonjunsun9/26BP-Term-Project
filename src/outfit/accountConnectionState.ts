import type { OutfitData } from './outfitStore.ts'

export type RepositoryErrorCode = string

export type ConnectionView = {
  ready: boolean
  canWrite: boolean
  message: string
  canRetry: boolean
}

type ConnectionEvents = {
  onData(data: OutfitData): ConnectionState
  onError(code: RepositoryErrorCode): ConnectionState
  onTimeout(): ConnectionState
  onDiagnosis(code: RepositoryErrorCode): ConnectionState
  retry(): ConnectionState
}

export type ConnectionState = ConnectionEvents & { readonly view: ConnectionView } & (
  | { readonly name: 'connecting' | 'delayed' }
  | { readonly name: 'ready'; readonly data: OutfitData }
  | { readonly name: 'failed'; readonly code: RepositoryErrorCode }
)

function stay(this: ConnectionState) {
  return this
}

export function connecting(): ConnectionState {
  return {
    name: 'connecting',
    view: { ready: false, canWrite: false, message: '계정의 코디와 기록을 불러오는 중이에요.', canRetry: false },
    onData: ready,
    onError: failed,
    onTimeout: delayed,
    onDiagnosis: stay,
    retry: stay,
  }
}

export function delayed(): ConnectionState {
  return {
    name: 'delayed',
    view: { ready: false, canWrite: false, message: '계정 저장소의 응답이 늦어 원인을 확인하고 있어요.', canRetry: true },
    onData: ready,
    onError: failed,
    onTimeout: stay,
    onDiagnosis: failed,
    retry: connecting,
  }
}

export function ready(data: OutfitData): ConnectionState {
  return {
    name: 'ready',
    data,
    view: { ready: true, canWrite: true, message: '', canRetry: false },
    onData: ready,
    onError: failed,
    onTimeout: stay,
    onDiagnosis: stay,
    retry: stay,
  }
}

export function failed(code: RepositoryErrorCode): ConnectionState {
  return {
    name: 'failed',
    code,
    view: { ready: false, canWrite: false, message: failureMessage(code), canRetry: true },
    onData: stay,
    onError: stay,
    onTimeout: stay,
    onDiagnosis: stay,
    retry: connecting,
  }
}

function failureMessage(code: RepositoryErrorCode) {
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
    case 'load-timeout':
      return '계정 저장소의 응답을 받지 못했어요. 연결과 Cloud Firestore 설정을 확인하고 다시 시도해 주세요.'
    case 'not-configured':
      return '계정 저장소를 연결할 수 없어요. Firebase 프로젝트 설정을 확인해 주세요.'
    default:
      return '계정의 코디와 기록을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.'
  }
}
