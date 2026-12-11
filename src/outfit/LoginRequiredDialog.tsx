import { useId, useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import googleMark from '../assets/google-mark.webp'
import character from '../assets/wow-character.svg'
import wordmark from '../assets/wow-wordmark.webp'
import { expectAuthReload, loginDescription, loginErrorMessage, signInWithGoogle } from '../auth'
import { LoginConsent } from '../SiteFooter'
import { clearPendingAction, savePendingAction } from './pendingOutfitAction'
import type { PendingOutfitAction } from './pendingOutfitAction'

export default function LoginRequiredDialog({ action, onCancel, onLogin }: {
  action?: PendingOutfitAction
  onCancel: () => void
  onLogin: (uid: string) => void
}) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const loginAttempt = useRef(0)
  const [notice, setNotice] = useState('')

  useLayoutEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      heading.current?.focus({ preventScroll: true })
    }
  }, [])

  function dismiss() {
    loginAttempt.current += 1
    dialog.current?.close()
  }

  async function login() {
    if (action && notice && !savePendingAction(action)) {
      setNotice('임시 저장에 실패했습니다.')
      return
    }
    const attempt = ++loginAttempt.current
    setNotice('')
    try {
      // 이어서 할 작업이 없으면 계정 상태가 바뀌는 즉시 새로고침한다(auth.ts의 expectAuthReload).
      if (!action) expectAuthReload(true)
      const user = await signInWithGoogle()
      if (attempt !== loginAttempt.current) return
      if (action) {
        onLogin(user.uid)
        return
      }
      // 로그인 전에 누른 버튼은 이어서 실행하지 않으므로, 상단 로그인과 같이 화면을 한 번 새로고침한다.
      window.location.reload()
    } catch (error) {
      expectAuthReload(false)
      if (attempt !== loginAttempt.current || !dialog.current?.open) return
      clearPendingAction()
      setNotice(loginErrorMessage(error))
    }
  }

  return (
    <dialog ref={dialog} className="outfit-dialog outfit-login-dialog" aria-labelledby={id} aria-describedby={id + '-description'}
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      onClose={(event) => { if (event.target === event.currentTarget) onCancel() }}>
      <button className="outfit-login-close" type="button" aria-label="로그인 창 닫기" onClick={dismiss}>
        <X size={20} aria-hidden="true" />
      </button>
      <div className="outfit-login-brand">
        <img className="outfit-login-character" src={character} width={120} height={120} alt="" />
        <img className="outfit-login-logo" src={wordmark} width={793} height={258} alt="WOW" />
      </div>
      <h2 id={id} tabIndex={-1} ref={heading}>로그인</h2>
      <p className="login-description" id={id + '-description'}>
        {loginDescription.map((line) => <span key={line}>{line}</span>)}
      </p>
      <button className="google-login outfit-login-button" type="button" onClick={login}>
        <img src={googleMark} width={20} height={20} alt="" />Google 로그인
      </button>
      <LoginConsent />
      {notice && <p className="login-notice" role="status">{notice}</p>}
    </dialog>
  )
}
