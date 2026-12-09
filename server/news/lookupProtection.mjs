const capacity = 256
const failureDelay = 4_000
const burst = 8
const timePerRequest = 2_000

export function protectLookup(load, { ttl, now, isFailure, onLimited, cacheKey = query => query }) {
  const cached = new Map()
  const pending = new Map()
  let credits = burst
  let lastRefill = now()

  return async query => {
    const current = now()
    const key = cacheKey(query, current)
    const entry = cached.get(key)
    if (entry && entry.expiresAt > current) {
      return {
        value: entry.value,
        retryAfter: entry.failed ? Math.ceil((entry.expiresAt - current) / 1_000) : 0,
      }
    }
    cached.delete(key)
    if (pending.has(key)) return pending.get(key)

    credits = Math.min(burst, credits + Math.max(0, current - lastRefill) / timePerRequest)
    lastRefill = Math.max(lastRefill, current)
    if (credits < 1) {
      return { value: onLimited(), retryAfter: Math.ceil((1 - credits) * timePerRequest / 1_000), limited: true }
    }
    credits -= 1

    const request = Promise.resolve().then(() => load(query)).then(value => {
      const failed = isFailure(value)
      if (cached.size >= capacity) cached.delete(cached.keys().next().value)
      cached.set(key, { value, failed, expiresAt: now() + (failed ? failureDelay : ttl) })
      return { value, retryAfter: failed ? failureDelay / 1_000 : 0 }
    }).finally(() => pending.delete(key))
    pending.set(key, request)
    return request
  }
}
