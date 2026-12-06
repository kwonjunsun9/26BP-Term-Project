import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import useOutfitHorizontalDrag from './useOutfitHorizontalDrag'

export default function OutfitCarousel({ id, children, className, label = '옷차림 카드 슬라이드', item = '옷차림' }: {
  id: string
  children: ReactNode
  className?: string
  label?: string
  item?: string
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const drag = useOutfitHorizontalDrag((delta, start) => slide(Math.abs(delta) >= 42 ? Math.sign(delta) : 0, start))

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

  return (
    <div className={className ? `outfit-carousel-shell ${className}` : 'outfit-carousel-shell'}>
      <div
        ref={scroller}
        id={id}
        className="outfit-carousel"
        aria-label={label}
        tabIndex={edges.left || edges.right ? 0 : -1}
        data-outfit-scroll
        onScroll={updateEdges}
        {...drag}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
          event.preventDefault()
          slide(event.key === 'ArrowLeft' ? -1 : 1)
        }}
      >
        {children}
      </div>
      <div className="forecast-scroll-controls outfit-carousel-controls">
        <button className="outfit-prev" type="button" aria-label={`이전 ${item}`} aria-controls={id} data-direction="left" disabled={!edges.left} onClick={() => slide(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
        <button className="outfit-next" type="button" aria-label={`다음 ${item}`} aria-controls={id} data-direction="right" disabled={!edges.right} onClick={() => slide(1)}><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
    </div>
  )
}
