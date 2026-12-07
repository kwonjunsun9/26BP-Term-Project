import { useEffect, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, Check, Pencil, Star, Trash2 } from 'lucide-react'
import type { OutfitStore } from './outfitStore'

const icons = { check: Check, duplicate: Check, pencil: Pencil, star: Star, delete: Trash2, error: AlertCircle, conflict: AlertTriangle }
const maxVisibleNotices = 3

export type OutfitUndo = {
  apply: (store: OutfitStore) => OutfitStore | undefined
  success: string
  failure: string
  conflict: string
  conflictDetail?: string
  icon?: 'check' | 'pencil'
}

type NoticeInput = {
  text: string
  detail?: string
  icon?: keyof typeof icons
  undo?: OutfitUndo
}

export type OutfitNotice = NoticeInput & { id: number; exiting?: boolean }

export function useOutfitNotices() {
  const [notices, setNotices] = useState<OutfitNotice[]>([])
  const visible = useRef<OutfitNotice[]>([])
  const waiting = useRef<OutfitNotice[]>([])
  const nextId = useRef(0)
  const timers = useRef(new Map<number, number>())
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    const active = timers.current
    return () => {
      mounted.current = false
      active.forEach((timer) => window.clearTimeout(timer))
      active.clear()
      visible.current = []
      waiting.current = []
    }
  }, [])

  function removeVisible(id: number) {
    window.clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    visible.current = visible.current.filter((notice) => notice.id !== id)
  }

  function dismiss(id: number) {
    if (!mounted.current || !timers.current.has(id)) return
    removeVisible(id)
    const firstUndo = waiting.current.findIndex((notice) => notice.undo)
    const [next] = waiting.current.splice(Math.max(0, firstUndo), 1)
    if (next) showNotice(next)
    else setNotices(visible.current)
  }

  function showNotice(notice: OutfitNotice) {
    const { id, undo } = notice
    visible.current = [notice, ...visible.current].sort((first, second) => second.id - first.id)
    setNotices(visible.current)
    timers.current.set(id, window.setTimeout(() => {
      visible.current = visible.current.map((shown) => shown.id === id ? { ...shown, exiting: true } : shown)
      setNotices(visible.current)
      timers.current.set(id, window.setTimeout(() => dismiss(id), 450))
    }, undo ? 3000 : 2000))
  }

  function addNotice(input: NoticeInput) {
    if (!mounted.current) return
    if (!input.undo && [...visible.current, ...waiting.current].some((notice) =>
      !notice.undo && notice.text === input.text && notice.detail === input.detail &&
      (notice.icon ?? 'check') === (input.icon ?? 'check'),
    )) return

    const notice = { ...input, id: ++nextId.current }
    if (visible.current.length >= maxVisibleNotices) {
      const oldestFirst = [...visible.current].reverse()
      const replaceable = oldestFirst.find((shown) => !shown.undo) ?? oldestFirst.find((shown) => shown.exiting)
      if (!replaceable) {
        waiting.current.push(notice)
        return
      }
      removeVisible(replaceable.id)
    }
    showNotice(notice)
  }

  return { notices, addNotice, dismiss }
}

export default function OutfitNotices({ notices, pending, onUndo }: {
  notices: OutfitNotice[]
  pending: boolean
  onUndo: (notice: OutfitNotice) => void
}) {
  const latest = notices[0]
  return (
    <div className="outfit-toast-stack">
      <p className="outfit-sr-only" role="status" aria-atomic="true">
        {latest && <span key={latest.id}>{latest.text} {latest.detail}</span>}
      </p>
      {notices.map((notice) => {
        const { id, text, detail, icon = 'check', undo, exiting } = notice
        const Icon = icons[icon]
        return (
          <div key={id} className={`outfit-toast${exiting ? ' outfit-toast-exiting' : ''}`} data-icon={icon}>
            <span className="outfit-toast-icon"><Icon size={17} aria-hidden="true" /></span>
            <div className="outfit-toast-copy">
              <p className="outfit-toast-text">{text}</p>
              {detail && <p className="outfit-toast-detail">{detail}</p>}
            </div>
            {undo && <button type="button" disabled={pending || exiting}
              aria-label={[detail, text, '실행 취소'].filter(Boolean).join(' ')}
              onClick={() => onUndo(notice)}>실행 취소</button>}
          </div>
        )
      })}
    </div>
  )
}
