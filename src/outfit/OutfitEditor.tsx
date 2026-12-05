import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Plus, X } from 'lucide-react'
import OutfitColorPicker from './OutfitColorPicker'
import { colorChipStyle } from './outfitColors'
import { outfitStyles, pieceKinds, pieceLabels } from './recommendation'
import type { OutfitStyle, PieceKind, Pieces } from './recommendation'
import type { PersonalOutfit } from './outfitStore'

export type OutfitDraft = Omit<PersonalOutfit, 'id' | 'recommendationId'>

type EditorProps = {
  initial: OutfitDraft
  catalogPhotoPreview?: CSSProperties
  editing: boolean
  colors: string[]
  addColor: (color: string) => void
  removeColor: (color: string) => void
  save: (draft: OutfitDraft) => void
  onClose: () => void
}

async function preparePhoto(file: File) {
  const image = await createImageBitmap(file)
  try {
    const maxSide = 640
    const ratio = Math.min(1, maxSide / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * ratio))
    canvas.height = Math.max(1, Math.round(image.height * ratio))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Photo preview unavailable')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', .86)
  } finally {
    image.close()
  }
}

export default function OutfitEditor({ initial, catalogPhotoPreview, editing, colors, addColor, removeColor, save, onClose }: EditorProps) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const styleSelect = useRef<HTMLSelectElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const photoButton = useRef<HTMLButtonElement>(null)
  const photoRequest = useRef(0)
  const [title, setTitle] = useState(initial.title)
  const [style, setStyle] = useState(initial.style)
  const [pieces, setPieces] = useState(initial.pieces)
  const [hiddenKinds, setHiddenKinds] = useState<PieceKind[]>(editing ? pieceKinds.filter((kind) => !initial.pieces[kind]) : [])
  const [photo, setPhoto] = useState(initial.photo)
  const [catalogPhoto, setCatalogPhoto] = useState(initial.catalogPhoto)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [colorFor, setColorFor] = useState<PieceKind | null>(null)
  const preview = catalogPhoto && catalogPhotoPreview
  const hasPhoto = Boolean(photo || preview)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      styleSelect.current?.focus()
    }
    return () => { photoRequest.current += 1 }
  }, [])

  function updatePiece(kind: PieceKind, value: string, color: string) {
    setPieces((previous) => ({ ...previous, [kind]: [value, color] }))
  }

  async function choosePhoto(file: File) {
    const request = ++photoRequest.current
    setError('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1_500_000) {
      setBusy(false)
      setError('1.5MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.')
      return
    }
    setBusy(true)
    try {
      const next = await preparePhoto(file)
      if (request === photoRequest.current) {
        setPhoto(next)
        setCatalogPhoto(undefined)
      }
    } catch {
      if (request === photoRequest.current) setError('사진을 읽을 수 없어요. 다시 선택해 주세요.')
    } finally {
      if (request === photoRequest.current) setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="outfit-dialog" aria-labelledby={id} onClose={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="outfit-dialog-heading">
        <h2 id={id}>{editing ? '내 옷차림 수정' : '내 옷차림 추가'}</h2>
        <button type="button" className="outfit-dialog-close outfit-editor-close" aria-label="닫기" onClick={() => dialog.current?.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (busy) return
        const chosen: Pieces = {}
        for (const kind of pieceKinds) {
          const [name = '', color = ''] = pieces[kind] ?? []
          if (name.trim() && !hiddenKinds.includes(kind)) chosen[kind] = [name.trim(), color]
        }
        if (!Object.keys(chosen).length) {
          setError('의상은 한 가지 이상 입력해 주세요.')
          return
        }
        save({ title: title.trim(), style, pieces: chosen, photo, catalogPhoto })
      }}>
        <label className="outfit-field">
          스타일
          <select ref={styleSelect} value={style} onChange={(event) => setStyle(event.target.value as OutfitStyle)}>
            {Object.entries(outfitStyles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="outfit-field">
          코디 이름 (선택)
          <input maxLength={8} value={title} placeholder="예) 주말 산책" onChange={(event) => setTitle(event.target.value)} />
        </label>
        <fieldset className="outfit-piece-fields">
          <legend>의상 구성</legend>
          {pieceKinds.filter((kind) => !hiddenKinds.includes(kind)).map((kind) => {
            const label = pieceLabels[kind]
            const [name = '', color = ''] = pieces[kind] ?? []
            return (
              <div className="outfit-piece-field" key={kind}>
                <label htmlFor={id + kind}>{label}</label>
                <input id={id + kind} maxLength={8} value={name} onChange={(event) => updatePiece(kind, event.target.value, color)} />
                <button type="button" className={color ? 'outfit-piece-color is-chosen' : 'outfit-piece-color'} aria-label={`${label} 색상${color ? ', ' + color : ''}`} aria-haspopup="dialog" onClick={() => setColorFor(kind)}>
                  {color ? <span className="outfit-color-chip" style={colorChipStyle(color)}>{color}</span> : <Plus size={17} aria-hidden="true" />}
                </button>
                <button type="button" className="outfit-icon-button outfit-remove" aria-label={`${label} 항목 빼기`} onClick={() => {
                  updatePiece(kind, '', '')
                  setHiddenKinds((previous) => [...previous, kind])
                  requestAnimationFrame(() => document.getElementById(id + kind + '-restore')?.focus())
                }}><X size={15} aria-hidden="true" /></button>
              </div>
            )
          })}
          {hiddenKinds.length > 0 && (
            <div className="outfit-restore">
              {pieceKinds.filter((kind) => hiddenKinds.includes(kind)).map((kind) => (
                <button key={kind} id={id + kind + '-restore'} type="button" onClick={() => {
                  setHiddenKinds((previous) => previous.filter((item) => item !== kind))
                  requestAnimationFrame(() => document.getElementById(id + kind)?.focus())
                }}><Plus size={14} aria-hidden="true" />{pieceLabels[kind]} 추가</button>
              ))}
            </div>
          )}
        </fieldset>
        <div className="outfit-photo-field">
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void choosePhoto(file)
          }} />
          <button type="button" className="outfit-upload" ref={photoButton} onClick={() => fileInput.current?.click()}>
            {photo ? <img src={photo} alt="" />
              : preview ? <span className="outfit-upload-preview outfit-photo-sheet" style={preview} aria-hidden="true" />
                : <span className="outfit-plus"><Plus size={20} aria-hidden="true" /></span>}
            {busy ? '사진을 준비하는 중이에요.' : hasPhoto ? '사진 변경' : '사진 추가'}
          </button>
          {(hasPhoto || busy) && <button type="button" className="outfit-icon-button outfit-remove outfit-photo-remove" aria-label="코디 사진 제거" onClick={() => {
            photoRequest.current += 1
            setBusy(false)
            setPhoto('')
            setCatalogPhoto(undefined)
            photoButton.current?.focus()
          }}><X size={16} aria-hidden="true" /></button>}
        </div>
        {error && <p className="outfit-error" role="alert">{error}</p>}
        <button type="submit" className="outfit-primary" disabled={busy}>{editing ? '변경 저장' : '코디 추가'}</button>
      </form>
      {colorFor && (
        <OutfitColorPicker
          label={pieceLabels[colorFor]}
          selected={pieces[colorFor]?.[1] ?? ''}
          colors={colors}
          choose={(color) => { updatePiece(colorFor, pieces[colorFor]?.[0] ?? '', color); setColorFor(null) }}
          add={addColor}
          remove={removeColor}
          onClose={() => setColorFor(null)}
        />
      )}
    </dialog>
  )
}
