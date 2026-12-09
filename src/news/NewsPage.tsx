import { useEffect, useRef } from 'react'
import { mountNews } from './mountNews.mjs'
import markup from './newsView.html?raw'
import styles from './newsView.css?raw'

export default function NewsPage() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!host.current) return
    const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' })
    const sheet = document.createElement('style')
    sheet.textContent = styles
    const view = document.createElement('template')
    view.innerHTML = markup
    root.replaceChildren(sheet, view.content.cloneNode(true))
    return mountNews(root)
  }, [])
  return <div className="won-news" ref={host} />
}
