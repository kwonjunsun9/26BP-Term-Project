import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from './firebase'

export const loginDescription = [
  '내 코디를 저장하고 날짜별로 기록해 보세요.',
  'Google 계정으로 간편하게 로그인할 수 있어요.',
]

/**
 * 진행 중인 Google 로그인. 짧은 시간 안의 중복 클릭(더블클릭)만 같은 요청으로 묶습니다.
 * 로그인 창을 닫으면 Firebase가 닫힘을 알아채기까지 몇 초(약 8초)가 걸리는데,
 * 그동안 다시 누른 클릭을 막지 않도록 일정 시간이 지나면 새 로그인 창을 엽니다(이전 요청은 Firebase가 취소).
 */
let pendingGoogleLogin: { promise: Promise<User>; startedAt: number } | undefined

/**
 * 로그인·로그아웃 버튼을 누른 뒤면 true. 계정 상태가 바뀌는 즉시(계정 정보가 화면에 그려지기 전에)
 * App이 페이지를 새로고침한다. 실패하거나 창을 닫으면 다시 false로 돌린다.
 */
let reloadOnAuthChange = false
export function expectAuthReload(expected: boolean) { reloadOnAuthChange = expected }
export function shouldReloadOnAuthChange() { return reloadOnAuthChange }
const duplicateClickWindow = 1500

function googleProvider() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return provider
}

export async function signInWithGoogle() {
  if (!auth) throw new FirebaseError('auth/not-configured', 'Firebase login is not configured')
  if (pendingGoogleLogin && Date.now() - pendingGoogleLogin.startedAt < duplicateClickWindow) return pendingGoogleLogin.promise
  const current = {
    startedAt: Date.now(),
    promise: signInWithPopup(auth, googleProvider()).then(({ user }) => user).finally(() => {
      if (pendingGoogleLogin === current) pendingGoogleLogin = undefined
    }),
  }
  pendingGoogleLogin = current
  return current.promise
}

export async function reauthenticateWithGoogle(user: User) {
  await reauthenticateWithPopup(user, googleProvider())
}

export function loginErrorMessage(error: unknown) {
  switch (error instanceof FirebaseError ? error.code : '') {
    case 'auth/not-configured':
      return '로그인 설정이 필요합니다.'
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '로그인 창이 닫혔습니다.'
    case 'auth/popup-blocked':
      return '팝업 차단을 해제해 주세요.'
    case 'auth/too-many-requests':
      return '로그인 요청이 많아요. 잠시 후 다시 시도해 주세요.'
    case 'auth/user-mismatch':
      return '현재 로그인한 Google 계정을 선택해 주세요.'
    case 'auth/network-request-failed':
      return '인터넷 연결을 확인해 주세요.'
    case 'auth/unauthorized-domain':
      return '로그인이 제한된 주소예요.'
    case 'auth/operation-not-allowed':
      return 'Google 로그인이 꺼져 있습니다.'
    default:
      return '로그인에 실패했습니다.'
  }
}
