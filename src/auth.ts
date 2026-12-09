import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, reauthenticateWithPopup, signInWithPopup } from 'firebase/auth'
import type { User } from 'firebase/auth'
import { auth } from './firebase'

export const loginDescription = [
  '내 코디를 저장하고 날짜별로 기록해 보세요.',
  'Google 계정으로 간편하게 로그인할 수 있어요.',
]

let pendingGoogleLogin: Promise<User> | undefined

function googleProvider() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return provider
}

export async function signInWithGoogle() {
  if (!auth) throw new FirebaseError('auth/not-configured', 'Firebase login is not configured')
  if (!pendingGoogleLogin) {
    pendingGoogleLogin = signInWithPopup(auth, googleProvider()).then(({ user }) => user).finally(() => {
      pendingGoogleLogin = undefined
    })
  }
  return pendingGoogleLogin
}

export async function reauthenticateWithGoogle(user: User) {
  await reauthenticateWithPopup(user, googleProvider())
}

export function loginErrorMessage(error: unknown) {
  switch (error instanceof FirebaseError ? error.code : '') {
    case 'auth/not-configured':
      return '로그인 설정이 필요해요.'
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '로그인 창이 닫혔어요.'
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
      return 'Google 로그인이 꺼져 있어요.'
    default:
      return '로그인에 실패했어요.'
  }
}
