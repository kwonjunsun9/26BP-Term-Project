import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { signOut } from 'firebase/auth'
import { UserRound, X } from 'lucide-react'
import googleMark from './assets/google-mark.webp'
import { withdrawAccount } from './accountDeletion'
import { expectAuthReload, loginDescription, loginErrorMessage, reauthenticateWithGoogle, signInWithGoogle } from './auth'
import { auth, firestore } from './firebase'
import { clearPendingAction } from './outfit/pendingOutfitAction'
import { LoginConsent, openLegalDocument } from './SiteFooter'
import type { User } from 'firebase/auth'

export default function LoginMenu({ user }: { user: User | null | undefined }) {
  const [mode, setMode] = useState<'hover' | 'click' | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deletionNotice, setDeletionNotice] = useState('')
  const confirmingDeletion = useRef<HTMLDialogElement>(null)
  const deletionInProgress = useRef(false)
  const deletionId = useId()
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
      if (event.key !== 'Escape' || event.defaultPrevented || confirmingDeletion.current?.open) return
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
    if (signingOut || deletionInProgress.current || user === undefined) return
    const attempt = ++loginAttempt.current
    setNotice('')
    try {
      // 계정 상태가 바뀌는 즉시 App이 새로고침한다(auth.ts의 expectAuthReload). 아래 reload는 혹시 놓쳤을 때를 위한 것.
      expectAuthReload(true)
      if (user && auth) {
        setSigningOut(true)
        await signOut(auth)
      } else {
        setMode('click')
        await signInWithGoogle()
      }
      window.location.reload()
    } catch (error) {
      expectAuthReload(false)
      if (user) setNotice('로그아웃하지 못했습니다. 다시 시도해 주세요.')
      else if (attempt === loginAttempt.current) setNotice(loginErrorMessage(error))
    } finally {
      if (user && auth) setSigningOut(false)
    }
  }

  function openDeletion() {
    const dialog = confirmingDeletion.current
    if (!dialog || dialog.open) return
    setMode('click')
    setDeletionNotice('')
    dialog.showModal()
    dialog.querySelector('button')?.focus()
  }

  async function handleDeletion() {
    if (!auth || !firestore || !user || signingOut || deletionInProgress.current) return
    deletionInProgress.current = true
    setDeleting(true)
    setDeletionNotice('')
    let verified = false
    try {
      await reauthenticateWithGoogle(user)
      verified = true
      await withdrawAccount(auth, firestore, user)
      clearPendingAction()
      confirmingDeletion.current?.close()
      setNotice('회원탈퇴가 완료됐어요.')
      setMode('click')
      trigger.current?.focus({ preventScroll: true })
    } catch (error) {
      setDeletionNotice(verified
        ? '회원탈퇴를 완료하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.'
        : loginErrorMessage(error))
    } finally {
      deletionInProgress.current = false
      setDeleting(false)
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
        if (!confirmingDeletion.current?.open && !event.currentTarget.contains(event.relatedTarget)) close()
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
          disabled={signingOut || deleting || user === undefined} aria-busy={signingOut}>
          {!user && <img src={googleMark} width={17} height={17} alt="" />}
          {user ? '로그아웃' : 'Google 로그인'}
        </button>
        {!user && <LoginConsent />}
        {notice && <p className="login-notice" role="status">{notice}</p>}
        {/* 로그인한 뒤 계정 창 맨 아래 줄: 모바일은 이용약관·개인정보 처리방침·회원탈퇴를 한 줄에, PC는 회원탈퇴만(약관은 화면 맨 아래 하단 줄) */}
        {user && (
          <p className="login-legal">
            <button type="button" className="login-legal-document" onClick={() => openLegalDocument('terms')}>이용약관</button>
            <button type="button" className="login-legal-document" onClick={() => openLegalDocument('privacy')}>개인정보 처리방침</button>
            <button className="account-withdraw" type="button" onClick={openDeletion}
              disabled={signingOut || deleting} aria-haspopup="dialog">회원탈퇴</button>
          </p>
        )}
      </section>
      <dialog className="outfit-dialog account-withdraw-dialog" ref={confirmingDeletion}
        aria-labelledby={deletionId} aria-describedby={deletionId + '-description'}
        onCancel={(event) => { if (deletionInProgress.current) event.preventDefault() }}>
        <h2 id={deletionId}>회원탈퇴</h2>
        <p id={deletionId + '-description'}>WOW 계정과 저장한 코디, 즐겨찾기, 날짜별 기록이 삭제됩니다. 삭제한 데이터는 복구할 수 없어요. 계속하려면 현재 Google 계정으로 다시 인증해 주세요.</p>
        <div className="outfit-confirm-actions">
          <button type="button" disabled={deleting} onClick={() => confirmingDeletion.current?.close()}>취소</button>
          <button type="button" className="account-withdraw-confirm" onClick={handleDeletion} disabled={deleting}>
            {deleting ? '탈퇴 처리 중…' : '인증하고 탈퇴'}
          </button>
        </div>
        {deletionNotice && <p className="account-withdraw-message" role="alert">{deletionNotice}</p>}
      </dialog>
    </div>
  )
}
