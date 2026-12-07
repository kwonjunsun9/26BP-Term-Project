import { useId, useLayoutEffect, useRef, useState } from 'react'
import googleMark from '../assets/google-mark.webp'
import { loginErrorMessage, signInWithGoogle } from '../auth'
import { clearPendingAction, savePendingAction } from './pendingOutfitAction'
import type { PendingOutfitAction } from './pendingOutfitAction'

export default function LoginRequiredDialog({ action, onCancel, onLogin }: {
  action?: PendingOutfitAction
  onCancel: () => void
  onLogin: (uid: string) => void
}) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useLayoutEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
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
      <div className="outfit-dialog-heading">
        <h2 id={id}>로그인하면 기록할 수 있어요</h2>
      </div>
      <p id={id + '-description'}>Google 계정으로 코디, 즐겨찾기, 날짜별 기록을 저장할 수 있어요.</p>
      <div className="outfit-login-actions">
        <button className="outfit-storage-action" type="button" disabled={busy} onClick={() => dialog.current?.close()}>취소</button>
        <button className="google-login" type="button" disabled={busy} aria-busy={busy} onClick={login}>
          <img src={googleMark} width={17} height={17} alt="" />{busy ? '로그인 중…' : 'Google 로그인'}
        </button>
      </div>
      {notice && <p className="login-notice" role="status">{notice}</p>}
    </dialog>
  )
}
