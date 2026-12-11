import { useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'

type Drag = {
  pointerId: number
  x: number
  y: number
  start: number
  active: boolean
}

export default function useOutfitHorizontalDrag(onRelease?: (delta: number, start: number) => void) {
  const drag = useRef<Drag | null>(null)
  const suppressClick = useRef(false)

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return
    suppressClick.current = false
    // 손가락은 브라우저가 직접 스크롤한다(관성 포함). 마우스로 끌 때만 여기서 움직인다.
    if (event.pointerType !== 'mouse') return
    const element = event.currentTarget
    if (element.scrollWidth - element.clientWidth <= 1) return
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, start: element.scrollLeft, active: false }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    const element = event.currentTarget
    if (!state || state.pointerId !== event.pointerId) return
    const delta = state.x - event.clientX
    if (!state.active) {
      if (Math.abs(delta) < Math.max(8, Math.abs(state.y - event.clientY) * 1.3)) return
      element.setPointerCapture(event.pointerId)
      element.dataset.dragging = 'true'
      state.active = true
      suppressClick.current = true
    }
    event.preventDefault()
    element.scrollLeft = state.start + delta
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    if (!state || state.pointerId !== event.pointerId) return
    // A touch target loses implicit capture when the scroller takes over the drag.
    if (event.type === 'lostpointercapture' && event.target !== event.currentTarget) return
    drag.current = null
    if (!state.active) return
    delete event.currentTarget.dataset.dragging
    onRelease?.(event.type === 'pointerup' ? state.x - event.clientX : 0, state.start)
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
    onPointerLeave(event: PointerEvent<HTMLDivElement>) {
      if (drag.current?.pointerId === event.pointerId && !drag.current.active) drag.current = null
    },
    onClickCapture(event: MouseEvent<HTMLDivElement>) {
      if (!suppressClick.current || event.detail === 0) return
      suppressClick.current = false
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
