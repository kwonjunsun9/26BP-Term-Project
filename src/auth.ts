import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from './firebase'

export const loginDescription = [
  '내 코디를 저장하고 날짜별로 기록해 보세요.',
  'Google 계정으로 간편하게 로그인할 수 있어요.',
]

export async function signInWithGoogle() {
  if (!auth) throw new FirebaseError('auth/not-configured', 'Firebase login is not configured')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const { user } = await signInWithPopup(auth, provider)
  return user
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
