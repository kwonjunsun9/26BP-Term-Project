import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Plus, X } from 'lucide-react'
import OutfitColorPicker from './OutfitColorPicker'
import { colorChipStyle } from './outfitColors'
import { customPieceValue, isListedPiece, pieceOptionGroups } from './outfitPieceOptions'
import { outfitStyles, pieceKinds, pieceLabels } from './recommendation'
import type { OutfitStyle, PieceKind, Pieces } from './recommendation'
import { findCatalogPhoto, matchingCatalogPhoto } from './outfitStore'
import type { PersonalOutfit } from './outfitStore'
import { outfitTitleLimit, validateOutfitDraft } from './outfitValidation'
import type { OutfitValidationError } from './outfitValidation'

export type OutfitDraft = Omit<PersonalOutfit, 'id' | 'recommendationId'>

type EditorProps = {
  initial: OutfitDraft
  catalogPhotoPreview?: CSSProperties
  editing: boolean
  pending: boolean
  saveError: string
  notices: ReactNode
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

export default function OutfitEditor({ initial, catalogPhotoPreview, editing, pending, saveError, notices, colors, addColor, removeColor, save, onClose }: EditorProps) {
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
  const [customKinds, setCustomKinds] = useState<PieceKind[]>([])
  const [photo, setPhoto] = useState(initial.photo)
  const [catalogPhoto, setCatalogPhoto] = useState(() => initial.catalogPhoto && {
    ...initial.catalogPhoto,
    shoeName: initial.catalogPhoto.shoeName ?? initial.pieces.shoes?.[0].trim() ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [draftError, setDraftError] = useState<OutfitValidationError>()
  const [colorFor, setColorFor] = useState<PieceKind | null>(null)
  const catalogEntry = findCatalogPhoto(catalogPhoto)
  const preview = matchingCatalogPhoto(pieces, catalogPhoto) && catalogPhotoPreview
  const hasPhoto = Boolean(photo || preview)
  const photoMessage = draftError?.field === 'photo' ? draftError.message : photoError

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      // 키보드로 열었을 때만 첫 칸(스타일)에 초점을 둔다. 마우스·터치로 열면 창 자체에 초점을 둬서
      // 스타일 칸이 눌린 것처럼 테두리가 생기지 않게 한다(main.tsx가 마지막 입력 방식을 data-input에 적는다).
      if (document.documentElement.dataset.input === 'keyboard') styleSelect.current?.focus()
      else element.focus({ preventScroll: true })
    }
    return () => { photoRequest.current += 1 }
  }, [])

  function clearDraftError(field: OutfitValidationError['field']) {
    if (draftError?.field === field) setDraftError(undefined)
  }

  function errorId(field: OutfitValidationError['field']) {
    return draftError?.field === field || (field === 'photo' && photoError) ? `${id}-${field}-error` : undefined
  }

  function renderDraftError(field: OutfitValidationError['field']) {
    return draftError?.field === field && <span id={errorId(field)} className="outfit-error" role="alert">{draftError.message}</span>
  }

  function updatePiece(kind: PieceKind, value: string, color: string) {
    clearDraftError('pieces')
    setPieces((previous) => ({ ...previous, [kind]: [value, color] }))
  }

  function choosePiece(kind: PieceKind, value: string) {
    const [name = '', color = ''] = pieces[kind] ?? []
    if (value === customPieceValue) {
      if (isListedPiece(kind, name)) updatePiece(kind, '', color)
      setCustomKinds((previous) => previous.includes(kind) ? previous : [...previous, kind])
      requestAnimationFrame(() => document.getElementById(id + kind + '-custom')?.focus())
      return
    }
    setCustomKinds((previous) => previous.filter((item) => item !== kind))
    updatePiece(kind, value, color)
  }

  async function choosePhoto(file: File) {
    const request = ++photoRequest.current
    setPhotoError('')
    clearDraftError('photo')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1_500_000) {
      setBusy(false)
      setPhotoError('1.5MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.')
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
      if (request === photoRequest.current) setPhotoError('사진을 읽을 수 없어요. 다시 선택해 주세요.')
    } finally {
      if (request === photoRequest.current) setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="outfit-dialog" tabIndex={-1} aria-labelledby={id}
      onCancel={(event) => { if (pending) event.preventDefault() }}
      onClose={(event) => { if (event.target === event.currentTarget) onClose() }}>
      {notices}
      <div className="outfit-dialog-heading">
        <h2 id={id}>{editing ? '내 옷차림 수정' : '내 옷차림 추가'}</h2>
        <button type="button" className="outfit-dialog-close outfit-editor-close" aria-label="닫기" disabled={pending} onClick={() => dialog.current?.close()}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (busy || pending) return
        const chosen: Pieces = {}
        for (const kind of pieceKinds) {
          const [name = '', color = ''] = pieces[kind] ?? []
          if (name.trim() && !hiddenKinds.includes(kind)) chosen[kind] = [name.trim(), color]
        }
        const draft = { title: title.trim(), style, pieces: chosen, photo, catalogPhoto }
        const validation = validateOutfitDraft(draft)
        if (!validation.ok) {
          setDraftError(validation)
          return
        }
        setDraftError(undefined)
        save(draft)
      }}>
        <label className="outfit-field">
          스타일
          <select ref={styleSelect} value={style} aria-describedby={errorId('style')} aria-invalid={draftError?.field === 'style' || undefined}
            onChange={(event) => {
              setStyle(event.target.value as OutfitStyle)
              clearDraftError('style')
            }}>
            {Object.entries(outfitStyles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          {renderDraftError('style')}
        </label>
        <label className="outfit-field">
          코디 이름 (선택)
          <input maxLength={outfitTitleLimit} value={title} placeholder="예) 주말 산책" aria-describedby={errorId('title')}
            aria-invalid={draftError?.field === 'title' || undefined}
            onChange={(event) => {
              setTitle(event.target.value)
              clearDraftError('title')
            }} />
          {renderDraftError('title')}
        </label>
        <fieldset className="outfit-piece-fields" aria-describedby={errorId('pieces')}>
          <legend>의상 구성</legend>
          {pieceKinds.filter((kind) => !hiddenKinds.includes(kind)).map((kind) => {
            const label = pieceLabels[kind]
            const [name = '', color = ''] = pieces[kind] ?? []
            const custom = customKinds.includes(kind)
            const originalName = initial.pieces[kind]?.[0] ?? ''
            const catalogName = (kind === 'shoes' ? catalogPhoto?.shoeName : catalogEntry?.[kind]?.name) ?? ''
            const currentNames = [...new Set([originalName, name, catalogName])].filter((item) => item && !isListedPiece(kind, item))
            const fieldId = id + kind
            return (
              <div className="outfit-piece-field" key={kind}>
                <label htmlFor={custom ? fieldId + '-custom' : fieldId}>{label}</label>
                <div className="outfit-piece-picker">
                  {custom && (
                    <input
                      id={fieldId + '-custom'} className="outfit-piece-custom" aria-label={`${label} 직접 입력`}
                      maxLength={8} placeholder="옷 이름" value={name}
                      onChange={(event) => updatePiece(kind, event.target.value, color)}
                    />
                  )}
                  <select
                    id={fieldId} aria-label={custom ? `${label} 선택 목록` : undefined}
                    value={custom ? customPieceValue : name}
                    onChange={(event) => choosePiece(kind, event.target.value)}
                  >
                    <option value={customPieceValue}>직접 입력</option>
                    <option value="" hidden disabled />
                    {currentNames.length > 0 && (
                      <optgroup label="지금 이름">
                        {currentNames.map((item) => <option key={item} value={item}>{item}</option>)}
                      </optgroup>
                    )}
                    {pieceOptionGroups[kind].map(({ label, items }) => (
                      <optgroup key={label} label={label}>
                        {items.map((item) => <option key={item} value={item}>{item}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <button type="button" className={color ? 'outfit-piece-color is-chosen' : 'outfit-piece-color'} aria-label={`${label} 색상${color ? ', ' + color : ''}`} aria-haspopup="dialog" onClick={() => setColorFor(kind)}>
                  {color ? <span className="outfit-color-chip" style={colorChipStyle(color)}>{color}</span> : <Plus size={17} aria-hidden="true" />}
                </button>
                <button type="button" className="outfit-icon-button outfit-remove" aria-label={`${label} 항목 빼기`} onClick={() => {
                  updatePiece(kind, '', '')
                  setCustomKinds((previous) => previous.filter((item) => item !== kind))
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
          {renderDraftError('pieces')}
        </fieldset>
        <div className="outfit-photo-field">
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void choosePhoto(file)
          }} />
          <button type="button" className="outfit-upload" ref={photoButton} aria-describedby={errorId('photo')} onClick={() => fileInput.current?.click()}>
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
            setPhotoError('')
            clearDraftError('photo')
            photoButton.current?.focus()
          }}><X size={16} aria-hidden="true" /></button>}
        </div>
        {photoMessage && <p id={errorId('photo')} className="outfit-error" role="alert">{photoMessage}</p>}
        {saveError && <p className="outfit-error" role="alert">{saveError}</p>}
        <button type="submit" className="outfit-primary" disabled={busy || pending}>{pending ? '저장 중…' : editing ? '수정하기' : '코디 추가'}</button>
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
