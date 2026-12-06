import { useEffect, useState } from 'react'
import { CalendarDays } from 'lucide-react'

const dateFormatter = new Intl.DateTimeFormat('ko-KR-u-nu-latn', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
})
const millisecondsPerDay = 24 * 60 * 60 * 1000

export function readOutfitDate(now = Date.now()) {
  const { year, month, day, weekday } = Object.fromEntries(
    dateFormatter.formatToParts(now).map(({ type, value }) => [type, value]),
  )
  return {
    dateTime: `${year}-${month}-${day}`,
    label: `${year.slice(-2)}.${month}.${day}`,
    weekday,
  }
}

export function useOutfitDate() {
  const [date, setDate] = useState(readOutfitDate)

  useEffect(() => {
    let timer: number | undefined

    function refresh() {
      const today = readOutfitDate()
      setDate(today)
      const midnight = Date.parse(`${today.dateTime}T00:00:00+09:00`)
      window.clearTimeout(timer)
      timer = window.setTimeout(refresh, midnight + millisecondsPerDay - Date.now())
    }

    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return date
}

export default function OutfitDate() {
  const date = useOutfitDate()
  return (
    <time className="outfit-date" dateTime={date.dateTime}>
      <CalendarDays className="outfit-date-calendar" size="1rem" aria-hidden="true" />
      <span>{date.label} <span className="outfit-date-weekday">({date.weekday})</span></span>
    </time>
  )
}
