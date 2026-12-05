import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PointerEvent, ReactNode } from 'react'

export default function OutfitCarousel({ id, children }: { id: string; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointer: number; x: number; start: number } | null>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  function updateEdges() {
    const element = scroller.current
    if (!element) return
    const left = element.scrollLeft > 1
    const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
    const active = document.activeElement
    if (active instanceof HTMLElement && active.getAttribute('aria-controls') === id &&
        ((!left && active.dataset.direction === 'left') || (!right && active.dataset.direction === 'right'))) {
      element.focus({ preventScroll: true })
    }
    setEdges((previous) => previous.left === left && previous.right === right ? previous : { left, right })
  }

  useLayoutEffect(updateEdges, [children])
  useEffect(() => {
    const element = scroller.current
    if (!element) return
    const observer = new ResizeObserver(updateEdges)
    observer.observe(element)
    return () => observer.disconnect()
  }, [id])

  function slide(direction: number, start?: number) {
    const element = scroller.current
    if (!element) return
    const card = element.firstElementChild
    const step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(element).columnGap) : element.clientWidth
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    element.scrollTo({ left: (start ?? element.scrollLeft) + direction * step, behavior })
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || (event.target instanceof Element && event.target.closest('button'))) return
    if (!edges.left && !edges.right) return
    drag.current = { pointer: event.pointerId, x: event.clientX, start: event.currentTarget.scrollLeft }
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    const element = event.currentTarget
    if (!state || event.pointerId !== state.pointer) return
    const delta = state.x - event.clientX
    if (!element.hasPointerCapture(event.pointerId)) {
      if (Math.abs(delta) < 6) return
      element.setPointerCapture(event.pointerId)
      element.dataset.dragging = 'true'
    }
    event.preventDefault()
    element.scrollLeft = state.start + delta
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current
    const element = event.currentTarget
    if (!state || event.pointerId !== state.pointer) return
    drag.current = null
    if (!element.hasPointerCapture(event.pointerId)) return
    delete element.dataset.dragging
    const delta = state.x - event.clientX
    slide(event.type === 'pointerup' && Math.abs(delta) >= 42 ? Math.sign(delta) : 0, state.start)
  }

  return (
    <div className="outfit-carousel-shell">
      <div
        ref={scroller}
        id={id}
        className="outfit-carousel"
        aria-label="옷차림 카드 슬라이드"
        tabIndex={edges.left || edges.right ? 0 : -1}
        data-outfit-scroll
        onScroll={updateEdges}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={(event) => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) drag.current = null }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
          event.preventDefault()
          slide(event.key === 'ArrowLeft' ? -1 : 1)
        }}
      >
        {children}
      </div>
      <div className="forecast-scroll-controls outfit-carousel-controls">
        <button className="outfit-prev" type="button" aria-label="이전 옷차림" aria-controls={id} data-direction="left" disabled={!edges.left} onClick={() => slide(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
        <button className="outfit-next" type="button" aria-label="다음 옷차림" aria-controls={id} data-direction="right" disabled={!edges.right} onClick={() => slide(1)}><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
    </div>
  )
}
