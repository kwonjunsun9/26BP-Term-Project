import type { OutfitDraft } from './OutfitEditor'
import { outfitStyles, pieceLabels } from './recommendation.ts'

export const outfitTitleLimit = 8
const pieceNameLimit = 20
const pieceColorLimit = 32
export const photoLimit = 700_000

export type OutfitValidationError = {
  ok: false
  field: 'style' | 'title' | 'pieces' | 'photo'
  message: string
}

function isMap(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function fitsText(value: unknown, limit: number) {
  return typeof value === 'string' && value.length <= limit
}

export function validateOutfitDraft(draft: OutfitDraft): { ok: true } | OutfitValidationError {
  if (typeof draft.style !== 'string' || !Object.hasOwn(outfitStyles, draft.style)) {
    return { ok: false, field: 'style', message: '목록에서 코디 스타일을 골라 주세요.' }
  }
  if (!fitsText(draft.title, outfitTitleLimit)) {
    return { ok: false, field: 'title', message: '코디 이름은 8자까지 입력할 수 있습니다.' }
  }
  if (draft.showDefaultTitle !== undefined && typeof draft.showDefaultTitle !== 'boolean') {
    return { ok: false, field: 'title', message: '코디 이름을 다시 한번 확인해 주세요.' }
  }

  const { pieces, photo, catalogPhoto } = draft
  if (!isMap(pieces) || !Object.keys(pieces).length) {
    return { ok: false, field: 'pieces', message: '의상은 한 가지 이상 골라 주세요.' }
  }
  for (const [kind, piece] of Object.entries(pieces)) {
    if (!Object.hasOwn(pieceLabels, kind) || !Array.isArray(piece) || piece.length !== 2) {
      return { ok: false, field: 'pieces', message: '의상 종류와 색상을 다시 골라 주세요.' }
    }
    if (piece[0] === '' || !fitsText(piece[0], pieceNameLimit)) {
      return { ok: false, field: 'pieces', message: '의상 이름은 1자에서 20자까지 저장할 수 있어요.' }
    }
    if (!fitsText(piece[1], pieceColorLimit)) {
      return { ok: false, field: 'pieces', message: '의상 색상은 32자까지 저장할 수 있어요.' }
    }
  }

  if (typeof photo !== 'string') {
    return { ok: false, field: 'photo', message: '사진을 다시 선택해 주세요.' }
  }
  if (!fitsText(photo, photoLimit)) {
    return { ok: false, field: 'photo', message: '사진이 너무 커요. 다른 사진을 골라 주세요.' }
  }
  if (catalogPhoto !== undefined && (!isMap(catalogPhoto) ||
    !Object.keys(catalogPhoto).every((key) => ['sheet', 'slot', 'shoeName'].includes(key)) ||
    typeof catalogPhoto.sheet !== 'string' || typeof catalogPhoto.slot !== 'number' ||
    (catalogPhoto.shoeName !== undefined && typeof catalogPhoto.shoeName !== 'string'))) {
    return { ok: false, field: 'photo', message: '추천 코디 사진을 다시 선택해 주세요.' }
  }
  return { ok: true }
}
