import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { UserRound, X } from 'lucide-react'
import googleMark from './assets/google-mark.webp'
import { auth } from './firebase'
import type { User } from 'firebase/auth'

export default function LoginMenu() {
  const [user, setUser] = useState<User | null | undefined>(auth ? undefined : null)
  const [mode, setMode] = useState<'hover' | 'click' | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [failedPhoto, setFailedPhoto] = useState<string>()
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const panelId = useId()
  const displayName = user?.displayName?.trim()
  const photoURL = user?.photoURL

  const close = useCallback((restoreFocus = false) => {
    setMode(null)
    setNotice('')
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (auth) return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setFailedPhoto(undefined)
    })
  }, [])

  useEffect(() => {
    if (!mode) return

    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) close()
    }

    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      close(panel.current?.contains(document.activeElement))
    }

    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [close, mode])

  async function handleAccountAction() {
    if (busy || user === undefined) return
    if (!auth) {
      setNotice('Firebase 로그인 설정이 필요해요.')
      return
    }

    setBusy(true)
    setNotice('')
    try {
      if (user) {
        await signOut(auth)
      } else {
        const provider = new GoogleAuthProvider()
        provider.setCustomParameters({ prompt: 'select_account' })
        await signInWithPopup(auth, provider)
      }
    } catch (error) {
      setNotice(user ? '로그아웃하지 못했어요. 다시 시도해 주세요.' : loginErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="account-menu"
      ref={menu}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && !mode) setMode('hover')
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && mode === 'hover' && !panel.current?.contains(document.activeElement)) close()
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close()
      }}
    >
      <button
        className="profile-button"
        type="button"
        ref={trigger}
        aria-label={user ? '계정 메뉴 (로그인됨)' : '로그인'}
        aria-expanded={mode !== null}
        aria-controls={panelId}
        onClick={() => mode === 'click' ? close() : setMode('click')}
      >
        <span className="profile-mark" aria-hidden="true" />
      </button>
      <section className="login-panel" id={panelId} ref={panel} aria-labelledby={`${panelId}-heading`} hidden={!mode}>
        <div className="login-panel-heading">
          <h2 id={`${panelId}-heading`}>{user ? '계정' : '로그인'}</h2>
          <button className="login-panel-close" type="button" aria-label={user ? '계정 메뉴 닫기' : '로그인 패널 닫기'} onClick={() => close(true)}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="login-panel-content" data-signed-in={user ? '' : undefined}>
          {user ? (
            <div>
              <div className="account-identity">
                {photoURL && photoURL !== failedPhoto ? (
                  <img className="account-avatar" src={photoURL} width={32} height={32} alt=""
                    loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedPhoto(photoURL)} />
                ) : (
                  <span className="account-avatar" aria-hidden="true"><UserRound size={18} /></span>
                )}
                <p className="account-name">
                  <strong>{displayName || '로그인됨'}</strong>{displayName && <> <span>님</span></>}
                </p>
              </div>
              {user.email && (
                <p className="account-email">
                  <img src={googleMark} width={17} height={17} alt="Google" />
                  <span>{user.email}</span>
                </p>
              )}
            </div>
          ) : (
            <p className="login-description">간편하게 로그인하여 내 옷차림을 기록해보세요!</p>
          )}
        </div>
        <button className="google-login" type="button" onClick={handleAccountAction}
          disabled={busy || user === undefined} aria-busy={busy}>
          {!user && <img src={googleMark} width={17} height={17} alt="" />}
          {user ? '로그아웃' : 'Google 로그인'}
        </button>
        {notice && <p className="login-notice" role="status">{notice}</p>}
      </section>
    </div>
  )
}

function loginErrorMessage(error: unknown) {
  switch (error instanceof FirebaseError ? error.code : '') {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return ''
    case 'auth/popup-blocked':
      return '로그인 창이 차단됐어요. 브라우저에서 팝업을 허용하고 다시 시도해 주세요.'
    case 'auth/network-request-failed':
      return '로그인에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'
    case 'auth/unauthorized-domain':
      return '이 주소에서 Google 로그인이 허용되지 않았어요.'
    case 'auth/operation-not-allowed':
      return 'Firebase에서 Google 로그인이 활성화되지 않았어요.'
    default:
      return 'Google 로그인에 실패했어요. 다시 시도해 주세요.'
  }
}
