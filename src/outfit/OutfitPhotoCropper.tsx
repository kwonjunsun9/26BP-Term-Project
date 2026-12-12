import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { X } from 'lucide-react'
import { clampCrop, cropPreviewBox, cropRect, initialCrop, maxCropZoom, panCrop, zoomCrop } from './photoCrop'
import type { CropRect, PhotoCrop } from './photoCrop'

// 미리보기는 화면에 맞는 크기로만 그린다(원본은 저장할 때 다시 읽는다).
const previewSide = 1280

type Pointer = { x: number; y: number }

export default function OutfitPhotoCropper({ image, onApply, onCancel }: {
  image: ImageBitmap
  onApply: (rect: CropRect) => void
  onCancel: () => void
}) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, Pointer>())
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)
  const applied = useRef(false)
  const size = { width: image.width, height: image.height }
  const [crop, setCrop] = useState(() => initialCrop(size))
  const box = cropPreviewBox(size, crop)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      frame.current?.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const canvas = preview.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const ratio = Math.min(1, previewSide / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * ratio))
    canvas.height = Math.max(1, Math.round(image.height * ratio))
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
  }, [image])

  // 휠 확대는 페이지 스크롤을 막아야 하므로 passive가 아닌 리스너로 단다.
  useEffect(() => {
    const element = frame.current
    if (!element) return
    function handleWheel(event: WheelEvent) {
      event.preventDefault()
      setCrop((current) => zoomCrop(size, current, current.zoom * Math.exp(-event.deltaY * .0015)))
    }
    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => element.removeEventListener('wheel', handleWheel)
  }, [image])

  function update(next: (current: PhotoCrop) => PhotoCrop) {
    setCrop((current) => clampCrop(size, next(current)))
  }

  function distance() {
    const [first, second] = [...pointers.current.values()]
    return Math.hypot(first.x - second.x, first.y - second.y)
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size === 2) pinch.current = { distance: distance(), zoom: crop.zoom }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const current = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, current)
    if (pointers.current.size >= 2 && pinch.current) {
      const start = pinch.current
      const next = distance()
      if (start.distance > 0) update((value) => zoomCrop(size, value, start.zoom * next / start.distance))
      return
    }
    const side = event.currentTarget.getBoundingClientRect().width || 1
    update((value) => panCrop(size, value, (current.x - previous.x) / side, (current.y - previous.y) / side))
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? .1 : .02
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
    }
    if (moves[event.key]) {
      const [dx, dy] = moves[event.key]
      update((value) => panCrop(size, value, dx, dy))
    } else if (event.key === '+' || event.key === '=') {
      update((value) => zoomCrop(size, value, value.zoom * 1.1))
    } else if (event.key === '-') {
      update((value) => zoomCrop(size, value, value.zoom / 1.1))
    } else {
      return
    }
    event.preventDefault()
  }

  function apply() {
    applied.current = true
    onApply(cropRect(size, crop))
    dialog.current?.close()
  }

  return (
    <dialog ref={dialog} className="outfit-dialog outfit-crop-dialog" aria-labelledby={id} aria-describedby={id + '-hint'}
      onClose={(event) => { if (event.target === event.currentTarget && !applied.current) onCancel() }}>
      <div className="outfit-dialog-heading">
        <h2 id={id}>사진 자르기</h2>
        <button type="button" className="outfit-dialog-close outfit-editor-close" aria-label="자르지 않고 닫기" onClick={() => dialog.current?.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <p className="outfit-crop-hint" id={id + '-hint'}>사진을 끌어 옮기고, 확대해서 카드에 보일 부분을 골라 주세요.</p>
      <div ref={frame} className="outfit-crop-frame" tabIndex={0} role="group" aria-label="자를 영역, 방향키로 옮기고 +, - 키로 확대"
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onKeyDown={keyDown}>
        <canvas ref={preview} aria-hidden="true" style={{
          left: box.left + '%', top: box.top + '%', width: box.width + '%', height: box.height + '%',
        }} />
      </div>
      <label className="outfit-crop-zoom">
        확대
        <input type="range" min={1} max={maxCropZoom} step={.01} value={crop.zoom}
          onChange={(event) => update((value) => zoomCrop(size, value, Number(event.target.value)))} />
      </label>
      <div className="outfit-confirm-actions">
        <button type="button" value="no" onClick={() => dialog.current?.close()}>취소</button>
        <button type="button" value="yes" onClick={apply}>적용</button>
      </div>
    </dialog>
  )
}
