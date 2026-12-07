import { useId, useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import googleMark from '../assets/google-mark.webp'
import wonWordmark from '../assets/won-wordmark.webp'
import { loginDescription, loginErrorMessage, signInWithGoogle } from '../auth'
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
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useLayoutEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      heading.current?.focus({ preventScroll: true })
    }
  }, [])

  async function login() {
    if (busy) return
    if (action && notice && !savePendingAction(action)) {
      setNotice('브라우저에 작업을 임시 저장하지 못했어요. 저장 공간을 확인하고 다시 시도해 주세요.')
      return
    }
    setBusy(true)
    setNotice('')
    try {
      const user = await signInWithGoogle()
      if (action) onLogin(user.uid)
    } catch (error) {
      clearPendingAction()
      setNotice(loginErrorMessage(error))
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="outfit-dialog outfit-login-dialog" aria-labelledby={id} aria-describedby={id + '-description'}
      onCancel={(event) => { if (busy) event.preventDefault() }}
      onClose={(event) => { if (event.target === event.currentTarget) onCancel() }}>
      <button className="outfit-login-close" type="button" disabled={busy} aria-label="로그인 창 닫기" onClick={() => dialog.current?.close()}>
        <X size={20} aria-hidden="true" />
      </button>
      <img className="outfit-login-logo" src={wonWordmark} width={696} height={258} alt="WON" />
      <h2 id={id} tabIndex={-1} ref={heading}>로그인</h2>
      <p className="login-description" id={id + '-description'}>
        {loginDescription.map((line) => <span key={line}>{line}</span>)}
      </p>
      <button className="google-login outfit-login-button" type="button" disabled={busy} aria-busy={busy} onClick={login}>
        <img src={googleMark} width={20} height={20} alt="" />{busy ? '로그인 중…' : 'Google 로그인'}
      </button>
      {notice && <p className="login-notice" role="status">{notice}</p>}
    </dialog>
  )
}
