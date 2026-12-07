export const catalogName = '뷔스티에 원피스 + 화이트 블라우스'
export const catalogDraft = {
  title: '',
  showDefaultTitle: true,
  style: 'daily',
  pieces: { top: [catalogName, '화이트'], shoes: ['스니커즈', '#FFFFFF'] },
  photo: '',
  catalogPhoto: { sheet: 'reviewed-01', slot: 0, shoeName: '스니커즈' },
}

const photoPrefix = 'data:image/webp;base64,'
export const photoAtLimit = photoPrefix + 'A'.repeat(700_000 - photoPrefix.length)

export const invalidDrafts = [
  { label: 'unknown style', field: 'style', changes: { style: 'party' } },
  { label: 'nine-character title', field: 'title', changes: { title: '가'.repeat(9) } },
  { label: 'non-string title', field: 'title', changes: { title: 5 } },
  { label: 'non-boolean title flag', field: 'title', changes: { showDefaultTitle: 'true' } },
  { label: 'unknown garment', field: 'pieces', changes: { pieces: { ...catalogDraft.pieces, hat: ['모자', '검정'] } } },
  { label: 'empty garment map', field: 'pieces', changes: { pieces: {} } },
  { label: 'empty garment name', field: 'pieces', changes: { pieces: { top: ['', '화이트'] } } },
  { label: 'twenty-one-character garment name', field: 'pieces', changes: { pieces: { top: ['가'.repeat(21), '화이트'] } } },
  { label: 'three garment values', field: 'pieces', changes: { pieces: { top: ['니트', '네이비', '여분'] } } },
  { label: 'thirty-three-character color', field: 'pieces', changes: { pieces: { top: ['니트', '가'.repeat(33)] } } },
  { label: 'non-string color', field: 'pieces', changes: { pieces: { top: ['니트', 7] } } },
  { label: 'oversized photo', field: 'photo', changes: { photo: photoAtLimit + 'A' } },
  { label: 'non-string photo', field: 'photo', changes: { photo: false } },
  { label: 'non-numeric catalog slot', field: 'photo', changes: { catalogPhoto: { sheet: 'reviewed-01', slot: '0' } } },
  { label: 'non-string catalog shoe name', field: 'photo', changes: { catalogPhoto: { ...catalogDraft.catalogPhoto, shoeName: 3 } } },
  { label: 'unknown catalog photo field', field: 'photo', changes: { catalogPhoto: { ...catalogDraft.catalogPhoto, url: 'example' } } },
]
