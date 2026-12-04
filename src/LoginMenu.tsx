import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import googleMark from './assets/google-mark.webp'

export default function LoginMenu() {
  const [mode, setMode] = useState<'hover' | 'click' | null>(null)
  const [showNotice, setShowNotice] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const panelId = useId()

  const close = useCallback((restoreFocus = false) => {
    setMode(null)
    setShowNotice(false)
    if (restoreFocus) trigger.current?.focus({ preventScroll: true })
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
        aria-label="로그인"
        aria-expanded={mode !== null}
        aria-controls={panelId}
        onClick={() => mode === 'click' ? close() : setMode('click')}
      >
        <span className="profile-mark" aria-hidden="true" />
      </button>
      <section className="login-panel" id={panelId} ref={panel} aria-labelledby={`${panelId}-heading`} hidden={!mode}>
        <div className="login-panel-heading">
          <h2 id={`${panelId}-heading`}>로그인</h2>
          <button className="login-panel-close" type="button" aria-label="로그인 패널 닫기" onClick={() => close(true)}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p>간편하게 로그인하여 내 옷차림을 기록해보세요!</p>
        <button className="google-login" type="button" onClick={() => setShowNotice(true)}>
          <img src={googleMark} width={17} height={17} alt="" />Google 로그인
        </button>
        {showNotice && <p className="login-notice" role="status">Google 로그인을 준비하고 있어요.</p>}
      </section>
    </div>
  )
}
