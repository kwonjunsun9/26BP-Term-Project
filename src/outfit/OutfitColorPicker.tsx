import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeft, Plus, X } from 'lucide-react'
import { normalizeHex, outfitColors, outfitColorValue, outfitPaletteName } from './outfitColors'

type Hsv = { h: number; s: number; v: number }

function toHsv(hex: string): Hsv {
  const rgb = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
  const [r, g, b] = rgb
  const max = Math.max(...rgb)
  const delta = max - Math.min(...rgb)
  let hue = 0
  if (delta && max === r) hue = (g - b) / delta
  else if (delta && max === g) hue = (b - r) / delta + 2
  else if (delta) hue = (r - g) / delta + 4
  return { h: (hue * 60 + 360) % 360, s: max ? delta / max : 0, v: max }
}

function toHex({ h, s, v }: Hsv) {
  const channel = (offset: number) => {
    const sector = (offset + h / 60) % 6
    const value = v * (1 - s * Math.max(0, Math.min(sector, 4 - sector, 1)))
    return Math.round(value * 255).toString(16).padStart(2, '0')
  }
  return ('#' + channel(5) + channel(3) + channel(1)).toUpperCase()
}

function clamp(value: number) { return Math.max(0, Math.min(1, value)) }

export default function OutfitColorPicker({ label, selected, colors, choose, add, remove, onClose }: {
  label: string
  selected: string
  colors: string[]
  choose: (name: string) => void
  add: (name: string) => void
  remove: (name: string) => void
  onClose: () => void
}) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const selectedName = outfitPaletteName(selected)
  const initialHex = outfitColorValue(selected).toUpperCase() || '#783737'
  const [editing, setEditing] = useState(false)
  const [hex, setHex] = useState(initialHex)
  const [values, setValues] = useState(() => toHsv(initialHex))

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) element.showModal()
  }, [])

  function apply(next: Hsv) {
    setValues(next)
    setHex(toHex(next))
  }

  function returnToPalette() {
    setEditing(false)
    requestAnimationFrame(() => addButton.current?.focus())
  }

  function saveCustomColor() {
    const color = normalizeHex(hex)
    if (!color) return
    const name = Object.keys(outfitColors).find((name) => outfitColorValue(name).toUpperCase() === color)
    if (!name) add(color)
    choose(name ?? color)
  }

  function chooseTone(target: HTMLDivElement, x: number, y: number) {
    const rect = target.getBoundingClientRect()
    apply({ ...values, s: clamp((x - rect.left) / rect.width), v: clamp(1 - (y - rect.top) / rect.height) })
  }

  return (
    <dialog
      ref={dialog}
      className="outfit-dialog outfit-palette-dialog"
      aria-labelledby={id}
      onClose={(event) => { if (event.target === event.currentTarget) onClose() }}
      onCancel={(event) => { if (editing) { event.preventDefault(); returnToPalette() } }}
    >
      <div className="outfit-dialog-heading">
        <h2 id={id}>{editing ? '색상 추가' : `${label} 색상`}</h2>
        <button type="button" className="outfit-dialog-close" aria-label={editing ? '색상 목록으로 돌아가기' : '색상 선택 닫기'} onClick={() => editing ? returnToPalette() : dialog.current?.close()}>
          {editing ? <ChevronLeft size={19} /> : <X size={19} />}
        </button>
      </div>
      {editing ? (
        <div className="outfit-custom-color">
          <label htmlFor={id + '-hex'}>HEX</label>
          <div className="outfit-hex-field">
            <span style={{ backgroundColor: toHex(values) }} aria-hidden="true" />
            <input ref={input} id={id + '-hex'} maxLength={7} value={hex} aria-invalid={!normalizeHex(hex)} onChange={(event) => {
              setHex(event.target.value)
              const valid = normalizeHex(event.target.value)
              if (valid) setValues(toHsv(valid))
            }} />
          </div>
          <div
            className="outfit-tone"
            style={{ backgroundImage: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${values.h} 100% 50%))` }}
            role="slider" tabIndex={0} aria-label="채도" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(values.s * 100)}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId)
              chooseTone(event.currentTarget, event.clientX, event.clientY)
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) chooseTone(event.currentTarget, event.clientX, event.clientY)
            }}
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
              event.preventDefault()
              const ds = event.key === 'ArrowLeft' ? -.02 : event.key === 'ArrowRight' ? .02 : 0
              const dv = event.key === 'ArrowDown' ? -.02 : event.key === 'ArrowUp' ? .02 : 0
              apply({ ...values, s: clamp(values.s + ds), v: clamp(values.v + dv) })
            }}
          >
            <span className="outfit-tone-marker" style={{ left: `clamp(7px, ${values.s * 100}%, 100% - 7px)`, top: `clamp(7px, ${(1 - values.v) * 100}%, 100% - 7px)` }} />
          </div>
          <label className="outfit-range">
            색상
            <input className="outfit-hue" type="range" min={0} max={359} value={Math.round(values.h) % 360} onChange={(event) => apply({ ...values, h: Number(event.target.value) })} />
            <output>{Math.round(values.h) % 360}°</output>
          </label>
          <label className="outfit-range">
            밝기
            <input type="range" min={0} max={100} value={Math.round(values.v * 100)} style={{ background: `linear-gradient(90deg, #000, ${toHex({ ...values, v: 1 })})` }} onChange={(event) => apply({ ...values, v: Number(event.target.value) / 100 })} />
            <output>{Math.round(values.v * 100)}%</output>
          </label>
          <button className="outfit-primary" type="button" disabled={!normalizeHex(hex)} onClick={saveCustomColor}>색상 추가하기</button>
        </div>
      ) : (
        <>
          <div className="outfit-palette-grid" aria-label="색상 목록">
            {[...Object.keys(outfitColors), ...colors].map((name) => (
              <div className="outfit-palette-item" key={name}>
                <button type="button" className="outfit-palette-choice" aria-pressed={name === selectedName} onClick={() => choose(name)}>
                  <span className="outfit-color-dot" style={{ backgroundColor: outfitColorValue(name) }} aria-hidden="true" />
                  {name}
                </button>
                {colors.includes(name) && (
                  <button type="button" className="outfit-palette-remove" aria-label={`${name} 색상 삭제`} onClick={() => {
                    remove(name)
                    addButton.current?.focus()
                  }}><X size={14} /></button>
                )}
              </div>
            ))}
            <button ref={addButton} type="button" className="outfit-palette-choice" onClick={() => {
              setEditing(true)
              requestAnimationFrame(() => input.current?.focus())
            }}>
              <span className="outfit-palette-plus"><Plus size={16} aria-hidden="true" /></span>색상 추가
            </button>
          </div>
          <button type="button" className="outfit-color-clear" onClick={() => choose('')}>색상 선택 안 함</button>
        </>
      )}
    </dialog>
  )
}
