import { XMLParser, XMLValidator } from 'fast-xml-parser'
import { parse, parseFragment } from 'parse5'

const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
})

export const asList = value => value == null ? [] : Array.isArray(value) ? value : [value]
export const valueText = value => typeof value === 'string' ? value : value?.['#text'] ?? ''

export function parseFeed(xml) {
  if (/<!DOCTYPE/i.test(xml) || XMLValidator.validate(xml) !== true) throw new Error('Invalid feed XML')
  return parser.parse(xml)
}

export function rssItems(xml) {
  const channel = parseFeed(xml).rss?.channel
  if (!channel) throw new Error('Missing RSS channel')
  return asList(channel.item)
}

export function elements(node, matches) {
  const result = []
  function visit(parent) {
    for (const child of parent.childNodes ?? []) {
      if (matches(child)) result.push(child)
      visit(child)
    }
  }
  visit(node)
  return result
}

export const attr = (node, name) => node?.attrs?.find(item => item.name === name)?.value ?? ''
export const textOf = node => node?.nodeName === '#text'
  ? node.value : (node?.childNodes ?? []).map(textOf).join('')
export const html = parse
export const plainText = text => textOf(parseFragment(text)).trim()

export function articleDate(value) {
  const raw = valueText(value)
  if (!raw) return null
  const dot = /^(\d{4})\.(\d{2})\.(\d{2}) (\d{2}:\d{2})$/.exec(raw)
  const date = dot ? `${dot[1]}-${dot[2]}-${dot[3]}T${dot[4]}:00+09:00`
    : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(raw) ? raw + '+09:00' : raw
  const stamp = Date.parse(date)
  return Number.isFinite(stamp) ? new Date(stamp).toISOString() : null
}

export function webAddress(value, base) {
  if (!value) return null
  try {
    const address = new URL(value, base)
    return ['http:', 'https:'].includes(address.protocol) && !address.username && !address.password ? address : null
  } catch {
    return null
  }
}

export async function fetchText(fetchImpl, url, init = {}) {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(8000), ...init })
  if (!response.ok) throw new Error('Upstream status ' + response.status)
  return response.text()
}
