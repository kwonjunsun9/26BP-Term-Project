export function createRequestCache(now, ttl, capacity) {
  const entries = new Map()
  return (key, load) => {
    const cached = entries.get(key)
    if (cached && cached.expiresAt > now()) return { promise: cached.promise, hit: cached.ready }
    entries.delete(key)
    if (entries.size >= capacity) entries.delete(entries.keys().next().value)

    const entry = { ready: false, expiresAt: Infinity }
    entry.promise = Promise.resolve().then(load).then((value) => {
      entry.expiresAt = now() + ttl
      entry.ready = true
      return value
    }).catch((error) => {
      if (entries.get(key) === entry) entries.delete(key)
      throw error
    })
    entries.set(key, entry)
    return { promise: entry.promise, hit: false }
  }
}
