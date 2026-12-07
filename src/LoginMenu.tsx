import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { signOut } from 'firebase/auth'
import { UserRound, X } from 'lucide-react'
import googleMark from './assets/google-mark.webp'
import { loginDescription, loginErrorMessage, signInWithGoogle } from './auth'
import { auth } from './firebase'
import type { User } from 'firebase/auth'

export default function LoginMenu({ user }: { user: User | null | undefined }) {
  const [mode, setMode] = useState<'hover' | 'click' | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [notice, setNotice] = useState('')
  const [failedPhoto, setFailedPhoto] = useState<string>()
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const loginAttempt = useRef(0)
  const panelId = useId()
  const displayName = user?.displayName?.trim()
  const photoURL = user?.photoURL

  const close = useCallback((restoreFocus = false) => {
    loginAttempt.current += 1
    setMode(null)
    setNotice('')
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => setFailedPhoto(undefined), [user?.uid])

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
    if (signingOut || user === undefined) return
    const attempt = ++loginAttempt.current
    setNotice('')
    try {
      if (user && auth) {
        setSigningOut(true)
        await signOut(auth)
      } else {
        setMode('click')
        await signInWithGoogle()
      }
    } catch (error) {
      if (user) setNotice('로그아웃하지 못했어요. 다시 시도해 주세요.')
      else if (attempt === loginAttempt.current) setNotice(loginErrorMessage(error))
    } finally {
      if (user && auth) setSigningOut(false)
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
            <p className="login-description">
              {loginDescription.map((line) => <span key={line}>{line}</span>)}
            </p>
          )}
        </div>
        <button className="google-login" type="button" onClick={handleAccountAction}
          disabled={signingOut || user === undefined} aria-busy={signingOut}>
          {!user && <img src={googleMark} width={17} height={17} alt="" />}
          {user ? '로그아웃' : 'Google 로그인'}
        </button>
        {notice && <p className="login-notice" role="status">{notice}</p>}
      </section>
    </div>
  )
}
