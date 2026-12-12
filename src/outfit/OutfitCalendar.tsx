import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import OutfitCarousel from './OutfitCarousel'
import { OutfitPhoto, OutfitPieces, RecommendationIcon } from './OutfitCardContent'
import { readOutfitDate, useOutfitDate } from './OutfitDate'
import { koreanHolidayName } from './koreanHolidays'
import { outfitDisplayTitle } from './outfitStore'
import type { OutfitRecord, OutfitStore } from './outfitStore'

const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const dayNumber = (date: Date) => date.getUTCDate()
const monthNumber = (date: Date) => date.getUTCMonth() + 1
const dateKey = (date: Date) => date.toISOString().slice(0, 10)
const calendarDate = (date: string) => new Date(date + 'T00:00:00Z')

function shiftDays(date: Date, days: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), dayNumber(date) + days))
}

function firstOfMonth(date: Date, offset = 0) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1))
}

function monthCellCount(month: Date) {
  const lastDay = dayNumber(shiftDays(firstOfMonth(month, 1), -1))
  return Math.ceil((month.getUTCDay() + lastDay) / 7) * 7
}

export function outfitRecordDateLabel(value: string) {
  const date = calendarDate(value)
  return `${date.getUTCFullYear()}년 ${monthNumber(date)}월 ${dayNumber(date)}일 (${weekdays[date.getUTCDay()]})`
}

export function OutfitRecordHeading({ record }: { record: OutfitRecord }) {
  const title = outfitDisplayTitle(record)
  if (title) return <h3>{title}</h3>
  if (record.suggested && record.catalogPhoto) return <h3><RecommendationIcon />AI 추천 코디</h3>
  return null
}

function CalendarHoliday({ id, name, day }: { id: string; name: string; day: number }) {
  const label = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const frame = label.current!
    const description = text.current!

    function fitName() {
      description.style.removeProperty('font-size')
      const availableWidth = frame.getBoundingClientRect().width
      const nameWidth = description.getBoundingClientRect().width
      const fontSize = parseFloat(getComputedStyle(description).fontSize)

      if (nameWidth > availableWidth) {
        const fittedSize = Math.max(10, fontSize * (availableWidth - .1) / nameWidth)
        description.style.fontSize = `${fittedSize}px`
      }
      frame.toggleAttribute('data-dot', description.getBoundingClientRect().width > availableWidth)
    }

    fitName()
    const observer = new ResizeObserver(fitName)
    observer.observe(frame)
    document.fonts.addEventListener('loadingdone', fitName)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', fitName)
    }
  }, [name])

  return (
    <span className="outfit-calendar-holiday" id={id} ref={label} data-double-digit={day >= 10 || undefined}>
      <span ref={text}>{name}</span>
    </span>
  )
}

export default function OutfitCalendar({ id, records, onOpen }: {
  id: string
  records: OutfitStore['records']
  onOpen: (date: string) => void
}) {
  const columnsId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const jumpId = useId()
  const jumpTrigger = useRef<HTMLButtonElement>(null)
  const jump = useRef<HTMLDivElement>(null)
  const { dateTime: today } = useOutfitDate()
  const [focus, setFocusDate] = useState(() => calendarDate(today))
  const [view, setView] = useState<'month' | 'week'>('month')
  // 이전·다음으로 넘길 때 새 달(주)이 들어오는 방향입니다(처음 열 때와 보기 전환 때는 움직이지 않음).
  const [slide, setSlide] = useState<'next' | 'prev' | undefined>()
  const [jumpMonth, setJumpMonth] = useState(() => firstOfMonth(focus))
  const [jumpOpen, setJumpOpen] = useState(false)
  const [jumpHighlight, setJumpHighlight] = useState<{ date: string; phase: 'shown' | 'fading' }>()
  const jumpStart = shiftDays(jumpMonth, -jumpMonth.getUTCDay())
  const jumpDays = Array.from({ length: monthCellCount(jumpMonth) }, (_, index) => shiftDays(jumpStart, index))

  useEffect(() => {
    if (!jumpHighlight) return
    const fading = jumpHighlight.phase === 'fading'
    const timer = window.setTimeout(() => {
      setJumpHighlight((current) => {
        if (current !== jumpHighlight) return current
        return fading ? undefined : { date: jumpHighlight.date, phase: 'fading' }
      })
    }, fading ? 450 : 2000)
    return () => window.clearTimeout(timer)
  }, [jumpHighlight])

  useLayoutEffect(() => {
    if (!jumpOpen) return
    const popover = jump.current!
    const trigger = jumpTrigger.current!
    function placeJump() {
      const button = trigger.getBoundingClientRect()
      const edge = 12
      const panelBounds = panel.current!.getBoundingClientRect()
      const desiredLeft = panelBounds.width < 400
        ? panelBounds.left + (panelBounds.width - popover.offsetWidth) / 2
        : button.left
      const left = Math.max(edge, Math.min(desiredLeft, document.documentElement.clientWidth - popover.offsetWidth - edge))
      const top = Math.max(edge, Math.min(button.bottom + 8, window.innerHeight - popover.offsetHeight - edge))
      popover.style.left = `${left}px`
      popover.style.top = `${top}px`
    }
    placeJump()
    const resizeObserver = new ResizeObserver(placeJump)
    resizeObserver.observe(popover)
    window.addEventListener('resize', placeJump)
    window.addEventListener('scroll', placeJump, true)
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', placeJump)
      window.removeEventListener('scroll', placeJump, true)
    }
  }, [jumpOpen])

  const month = firstOfMonth(focus)
  const anchor = view === 'week' ? focus : month
  const start = shiftDays(anchor, -anchor.getUTCDay())
  const end = shiftDays(start, 6)
  const count = view === 'week' ? 7 : monthCellCount(month)
  const days = Array.from({ length: count }, (_, i) => shiftDays(start, i))
  const unit = view === 'week' ? '주' : '월'
  const periodKey = dateKey(start)

  // 이전·다음(버튼·스와이프)으로 넘길 때 누른 곳의 화면 위치를 기억해 두었다가, 넘긴 뒤 같은 자리에 오도록 되돌린다.
  // (휴대폰 Safari에서 달을 넘기면 화면이 위로 밀리는 일이 있었다.)
  const keepPosition = useRef<{ element: HTMLElement; top: number }>(undefined)
  const swipeStart = useRef<{ x: number; y: number }>(undefined)

  useLayoutEffect(() => {
    const kept = keepPosition.current
    if (!kept) return
    keepPosition.current = undefined
    function restore() {
      const shift = kept!.element.getBoundingClientRect().top - kept!.top
      if (Math.abs(shift) >= 1) window.scrollBy(0, shift)
    }
    restore()
    const frame = requestAnimationFrame(restore)
    const timer = window.setTimeout(restore, 350)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [periodKey])

  function move(direction: 1 | -1, keep?: HTMLElement | null) {
    if (keep) keepPosition.current = { element: keep, top: keep.getBoundingClientRect().top }
    setFocus(view === 'week' ? shiftDays(focus, 7 * direction) : firstOfMonth(focus, direction))
  }

  /** 보이는 달(주)이 바뀌면, 앞으로 가는지 뒤로 가는지에 맞춰 넘기는 효과를 줍니다. */
  function setFocus(next: Date) {
    const nextAnchor = view === 'week' ? next : firstOfMonth(next)
    const nextKey = dateKey(shiftDays(nextAnchor, -nextAnchor.getUTCDay()))
    if (nextKey !== periodKey) setSlide(nextKey > periodKey ? 'next' : 'prev')
    setFocusDate(next)
  }

  function showView(nextView: typeof view) {
    if (view === nextView) return
    setSlide(undefined)
    setView(nextView)
    showCalendar()
  }

  /** 월별·주별 전환, 날짜 이동, 오늘 버튼 모두 달력 전체가 화면 위쪽부터 보이도록 같은 방식으로 옮긴다. */
  function showCalendar() {
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start', inline: 'nearest' }))
  }

  function goToDate(date: string) {
    setFocus(calendarDate(date))
    showCalendar()
    // 주별 화면은 휴대폰에서 옆으로 넘기는 줄이므로, 고른 날짜가 보이게 가로로만 옮긴다.
    requestAnimationFrame(() => {
      const day = document.getElementById(`${id}-day-${date}`)
      const track = day?.closest<HTMLElement>('.outfit-carousel')
      if (!day || !track) return
      const dayBounds = day.getBoundingClientRect()
      const trackBounds = track.getBoundingClientRect()
      if (dayBounds.left >= trackBounds.left && dayBounds.right <= trackBounds.right) return
      track.scrollBy({ left: dayBounds.left - trackBounds.left - (trackBounds.width - dayBounds.width) / 2 })
    })
  }

  function goToToday() {
    setJumpHighlight(undefined)
    goToDate(readOutfitDate().dateTime)
  }

  function selectJumpDay(date: string) {
    jump.current?.hidePopover()
    jumpTrigger.current?.focus({ preventScroll: true })
    setJumpHighlight({ date, phase: 'shown' })
    goToDate(date)
  }

  function renderDay(day: Date) {
    const key = dateKey(day)
    const record = records[key]
    const name = outfitRecordDateLabel(key)
    const weekday = day.getUTCDay()
    const holiday = koreanHolidayName(key)
    const holidayId = holiday ? `${id}-holiday-${key}` : undefined
    return (
      <div
        key={key} className="outfit-calendar-day"
        data-weekend={weekday === 0 ? 'sunday' : weekday === 6 ? 'saturday' : undefined}
        data-holiday={Boolean(holiday) || undefined}
        data-outside={view === 'month' && day.getUTCMonth() !== focus.getUTCMonth() || undefined}
        data-today={key === today || undefined}
        data-jump-highlight={key === jumpHighlight?.date ? jumpHighlight.phase : undefined}
      >
        <time className="outfit-calendar-date" dateTime={key} aria-current={key === today ? 'date' : undefined}>{dayNumber(day)}</time>
        {holiday && holidayId && <CalendarHoliday id={holidayId} name={holiday} day={dayNumber(day)} />}
        {record ? (
          <article className={view === 'week' ? 'outfit-calendar-entry outfit-card' : 'outfit-calendar-entry'}>
            {view === 'week' && <header className="outfit-card-heading"><OutfitRecordHeading record={record} /></header>}
            <OutfitPhoto {...record} />
            {view === 'week' && <OutfitPieces pieces={record.pieces} />}
            <button id={`${id}-day-${key}`} type="button" className="outfit-card-select"
              aria-label={`${name} 옷차림 기록 보기`} aria-describedby={holidayId} title={holiday}
              aria-haspopup="dialog" onClick={() => onOpen(key)} />
          </article>
        ) : (
          <button id={`${id}-day-${key}`} type="button" className="outfit-calendar-add"
            aria-label={`${name} 코디 추가`} aria-describedby={holidayId} title={holiday}
            aria-haspopup="dialog" onClick={() => onOpen(key)}>
            <span className="outfit-calendar-plus"><Plus size={17} aria-hidden="true" /></span>
          </button>
        )}
      </div>
    )
  }

  return (
    <section className="outfit-calendar" aria-labelledby={id + '-calendar-heading'}>
      <h2 id={id + '-calendar-heading'} className="outfit-calendar-heading">옷차림 기록하기</h2>
      <div className="outfit-calendar-panel" ref={panel}>
        <div className="outfit-calendar-toolbar">
          <div className="outfit-calendar-primary">
            <h3 aria-live="polite">{focus.getUTCFullYear()}년 {monthNumber(focus)}월</h3>
            <button type="button" className="outfit-calendar-jump" ref={jumpTrigger}
              aria-label="날짜로 이동" title="날짜로 이동" aria-haspopup="dialog" aria-controls={jumpId}
              aria-expanded={jumpOpen} popoverTarget={jumpId} onClick={() => setJumpMonth(month)}>
              <CalendarDays size={18} aria-hidden="true" />
            </button>
            <div className="outfit-calendar-switch" role="group" aria-label="달력 보기">
              <button type="button" aria-pressed={view === 'month'} onClick={() => showView('month')}>월별</button>
              <button type="button" aria-pressed={view === 'week'} onClick={() => showView('week')}>주별</button>
            </div>
          </div>
          {view === 'week' && <p className="outfit-calendar-range">{monthNumber(start)}월 {dayNumber(start)}일 – {monthNumber(start) !== monthNumber(end) && `${monthNumber(end)}월 `}{dayNumber(end)}일</p>}
          <div className="outfit-calendar-nav" role="group" aria-label="달력 기간 이동">
            <button type="button" aria-label={`이전 ${unit}`} onClick={(event) => move(-1, event.currentTarget)}><ChevronLeft size={17} aria-hidden="true" /></button>
            <button type="button" className="outfit-calendar-today" title="오늘 날짜로 이동" onClick={goToToday}>오늘</button>
            <button type="button" aria-label={`다음 ${unit}`} onClick={(event) => move(1, event.currentTarget)}><ChevronRight size={17} aria-hidden="true" /></button>
          </div>
        </div>
        <div popover="auto" id={jumpId} ref={jump} className="outfit-date-popover" role="dialog" aria-label="이동할 날짜 선택"
          onToggle={(event) => setJumpOpen(event.newState === 'open')}>
          <header className="outfit-date-popover-header">
            <button type="button" aria-label="선택 달력의 이전 달" onClick={() => setJumpMonth(firstOfMonth(jumpMonth, -1))}><ChevronLeft size={17} aria-hidden="true" /></button>
            <strong aria-live="polite">
              <button type="button" className="outfit-date-popover-today" title="오늘이 있는 달로 이동"
                onClick={() => setJumpMonth(firstOfMonth(calendarDate(today)))}>
                {jumpMonth.getUTCFullYear()}년 {monthNumber(jumpMonth)}월
              </button>
            </strong>
            <button type="button" aria-label="선택 달력의 다음 달" onClick={() => setJumpMonth(firstOfMonth(jumpMonth, 1))}><ChevronRight size={17} aria-hidden="true" /></button>
          </header>
          <div className="outfit-date-popover-grid">
            {weekdays.map((label) => <span className="outfit-date-popover-weekday" key={label}>{label}</span>)}
            {jumpDays.map((day) => {
              const date = dateKey(day)
              const dayOfWeek = day.getUTCDay()
              const holiday = koreanHolidayName(date)
              return <button type="button" key={date} aria-label={outfitRecordDateLabel(date)}
                title={holiday} aria-pressed={date === dateKey(focus)} aria-current={date === today ? 'date' : undefined}
                data-outside={day.getUTCMonth() !== jumpMonth.getUTCMonth() || undefined}
                data-weekend={dayOfWeek === 0 ? 'sunday' : dayOfWeek === 6 ? 'saturday' : undefined}
                data-holiday={Boolean(holiday) || undefined}
                onClick={() => selectJumpDay(date)}>{dayNumber(day)}</button>
            })}
          </div>
        </div>
        {view === 'month' ? (
          <div key={periodKey} className="outfit-calendar-month" style={{ '--outfit-calendar-rows': count / 7 } as CSSProperties} data-outfit-scroll data-slide={slide}
            // 휴대폰: 달력을 왼쪽으로 밀면 다음 달, 오른쪽으로 밀면 이전 달로 넘긴다(세로 스크롤은 그대로).
            onTouchStart={(event) => {
              const touch = event.touches[0]
              swipeStart.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : undefined
            }}
            onTouchEnd={(event) => {
              const start = swipeStart.current
              swipeStart.current = undefined
              if (!start) return
              const touch = event.changedTouches[0]
              const dx = touch.clientX - start.x
              const dy = touch.clientY - start.y
              if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return
              move(dx < 0 ? 1 : -1, panel.current)
            }}
            onTouchCancel={() => { swipeStart.current = undefined }}>
            {weekdays.map(day => <div className="outfit-calendar-weekday" key={day}>{day}</div>)}
            {days.map(renderDay)}
          </div>
        ) : (
          <OutfitCarousel key={periodKey} id={columnsId} className={slide ? `outfit-calendar-week outfit-calendar-slide-${slide}` : 'outfit-calendar-week'} label="주별 옷차림 날짜 칸" item="날짜 칸 보기">
            {days.map((day, index) => (
              <div className="outfit-calendar-column" key={dateKey(day)}>
                <div className="outfit-calendar-weekday">{weekdays[index]}</div>
                {renderDay(day)}
              </div>
            ))}
          </OutfitCarousel>
        )}
      </div>
    </section>
  )
}
