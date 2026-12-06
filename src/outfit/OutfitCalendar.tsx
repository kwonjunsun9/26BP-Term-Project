import { useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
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

export default function OutfitCalendar({ id, records, onOpen }: {
  id: string
  records: OutfitStore['records']
  onOpen: (date: string) => void
}) {
  const columnsId = useId()
  const panel = useRef<HTMLDivElement>(null)
  const { dateTime: today } = useOutfitDate()
  const [focus, setFocus] = useState(() => calendarDate(today))
  const [view, setView] = useState<'month' | 'week'>('month')

  const month = firstOfMonth(focus)
  const anchor = view === 'week' ? focus : month
  const start = shiftDays(anchor, -anchor.getUTCDay())
  const end = shiftDays(start, 6)
  const lastDay = dayNumber(shiftDays(firstOfMonth(focus, 1), -1))
  const count = view === 'week' ? 7 : Math.ceil((month.getUTCDay() + lastDay) / 7) * 7
  const days = Array.from({ length: count }, (_, i) => shiftDays(start, i))
  const unit = view === 'week' ? '주' : '월'

  function showMonth() {
    if (view === 'month') return
    setView('month')
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start', inline: 'nearest' }))
  }

  function goToToday() {
    const date = readOutfitDate().dateTime
    setFocus(calendarDate(date))
    requestAnimationFrame(() => document.getElementById(`${id}-day-${date}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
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
      >
        <time className="outfit-calendar-date" dateTime={key} aria-current={key === today ? 'date' : undefined}>{dayNumber(day)}</time>
        {holiday && <span className="outfit-calendar-holiday" id={holidayId}>{holiday}</span>}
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
          <h3 aria-live="polite">{focus.getUTCFullYear()}년 {monthNumber(focus)}월</h3>
          <div className="outfit-calendar-switch" role="group" aria-label="달력 보기">
            <button type="button" aria-pressed={view === 'month'} onClick={showMonth}>월별</button>
            <button type="button" aria-pressed={view === 'week'} onClick={() => setView('week')}>주별</button>
          </div>
          {view === 'week' && <p className="outfit-calendar-range">{monthNumber(start)}월 {dayNumber(start)}일 – {monthNumber(start) !== monthNumber(end) && `${monthNumber(end)}월 `}{dayNumber(end)}일</p>}
          <div className="outfit-calendar-nav" role="group" aria-label="달력 기간 이동">
            <button type="button" aria-label={`이전 ${unit}`} onClick={() => setFocus(view === 'week' ? shiftDays(focus, -7) : firstOfMonth(focus, -1))}><ChevronLeft size={17} aria-hidden="true" /></button>
            <button type="button" className="outfit-calendar-today" title="오늘 날짜로 이동" onClick={goToToday}>오늘</button>
            <button type="button" aria-label={`다음 ${unit}`} onClick={() => setFocus(view === 'week' ? shiftDays(focus, 7) : firstOfMonth(focus, 1))}><ChevronRight size={17} aria-hidden="true" /></button>
          </div>
        </div>
        {view === 'month' ? (
          <div className="outfit-calendar-month" style={{ '--outfit-calendar-rows': count / 7 } as CSSProperties} data-outfit-scroll>
            {weekdays.map(day => <div className="outfit-calendar-weekday" key={day}>{day}</div>)}
            {days.map(renderDay)}
          </div>
        ) : (
          <OutfitCarousel key={dateKey(start)} id={columnsId} className="outfit-calendar-week" label="주별 옷차림 날짜 칸" item="날짜 칸 보기">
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
