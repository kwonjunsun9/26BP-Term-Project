import { Shirt } from 'lucide-react'
import { colorChipStyle } from './outfitColors'
import { outfitPhotoInsets } from './outfitPhotoInsets'
import { matchingCatalogPhoto } from './outfitStore'
import type { CatalogPhoto } from './outfitStore'
import { pieceKinds, pieceLabels } from './recommendation'
import type { Pieces } from './recommendation'

export function RecommendationIcon({ gradientId }: { gradientId?: string }) {
  const color = gradientId ? `url(#${gradientId})` : 'currentColor'
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      {gradientId && (
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="10%" x2="100%" y2="90%">
            <stop stopColor="var(--outfit-ai-blue)" />
            <stop offset=".48" stopColor="var(--outfit-ai-indigo)" />
            <stop offset="1" stopColor="var(--outfit-ai-violet)" />
          </linearGradient>
        </defs>
      )}
      <circle cx="9.2" cy="11.6" r="5.8" />
      <path d="m13.5 15.8 4.7 4.7" />
      <path className={gradientId ? 'outfit-ai-spark' : undefined} d="m18 2.8 1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1Z" stroke="none" fill={color} />
    </svg>
  )
}

const sheets = import.meta.glob<string>('../assets/outfit-*.webp', { query: '?url', import: 'default', eager: true })

export function catalogPhotoStyle(photo?: CatalogPhoto) {
  if (!photo) return
  const sheet = sheets[`../assets/outfit-${photo.sheet}.webp`]
  if (!sheet) return

  const tileSize = 512
  const [left, right, top, bottom] = outfitPhotoInsets[photo.sheet]?.[photo.slot] ?? [2, 2, 2, 2]
  const width = tileSize - left - right
  const height = tileSize - top - bottom
  const sheetWidth = tileSize * 3
  const sheetHeight = tileSize * 2
  const x = (photo.slot % 3) * tileSize + left
  const y = Math.floor(photo.slot / 3) * tileSize + top

  return {
    backgroundImage: `url("${sheet}")`,
    backgroundSize: `${sheetWidth / width * 100}% ${sheetHeight / height * 100}%`,
    backgroundPosition: `${x / (sheetWidth - width) * 100}% ${y / (sheetHeight - height) * 100}%`,
  }
}

export function OutfitPhoto({ pieces, title, photo, catalogPhoto, suggestion }: {
  pieces: Pieces
  title?: string
  photo?: string
  catalogPhoto?: CatalogPhoto
  suggestion?: CatalogPhoto
}) {
  const sheet = photo ? undefined : catalogPhotoStyle(suggestion ?? matchingCatalogPhoto(pieces, catalogPhoto))
  const description = [pieces.outer, pieces.top, pieces.bottom].map(piece => piece?.join(' ')).filter(Boolean).join(', ')
  if (sheet) return <div className="outfit-photo outfit-photo-sheet" style={sheet} role="img" aria-label={`코디 사진, ${description}`} />

  return (
    <div className="outfit-photo">
      {photo ? <img src={photo} alt={`${title || '내 옷차림'} 사진`} draggable={false} /> : <Shirt size={38} aria-hidden="true" />}
    </div>
  )
}

export function OutfitPieces({ pieces }: { pieces: Pieces }) {
  return (
    <dl className="outfit-details">
      {pieceKinds.map((kind) => {
        const piece = pieces[kind]
        if (!piece) return null
        const [name, color] = piece
        return (
          <div key={kind}>
            <dt>{pieceLabels[kind]}</dt>
            <dd><strong>{name}</strong>{color && <span className="outfit-color-chip" style={colorChipStyle(color)}>{color}</span>}</dd>
          </div>
        )
      })}
    </dl>
  )
}
