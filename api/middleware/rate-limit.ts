// api/middleware/rate-limit.ts
import { createMiddleware } from 'hono/factory'
import { getConnInfo } from '@hono/node-server/conninfo'

interface RateEntry { count: number; resetAt: number }

function makeRateLimiter(maxRequests: number, windowMs: number) {
  const store = new Map<string, RateEntry>()

  // Sweep expired entries once per window to prevent unbounded growth.
  setInterval(() => {
    const now = Date.now()
    for (const [ip, entry] of store) {
      if (now > entry.resetAt) store.delete(ip)
    }
  }, windowMs).unref()

  return createMiddleware(async (c, next) => {
    let ip: string
    try {
      ip = getConnInfo(c).remote.address ?? 'unknown'
    } catch {
      const xff = c.req.header('x-forwarded-for')
      const xffIp = xff ? xff.split(',')[xff.split(',').length - 1].trim() : undefined
      ip = c.req.header('x-real-ip') ?? xffIp ?? 'unknown'
    }

    const now = Date.now()
    const entry = store.get(ip)

    if (!entry || now > entry.resetAt) {
      store.set(ip, { count: 1, resetAt: now + windowMs })
    } else {
      entry.count++
      if (entry.count > maxRequests) {
        return c.json({ error: 'Too many requests' }, 429)
      }
    }

    await next()
  })
}

export const globalRateLimit    = makeRateLimiter(120, 60_000)    // 120 req/min per IP
export const mutationRateLimit  = makeRateLimiter(30,  60_000)    // 30 req/min per IP
export const uploadRateLimit    = makeRateLimiter(10,  60_000)    // 10 req/min per IP
export const loginRateLimit     = makeRateLimiter(5,   60_000)    // 5 req/min per IP
export const registerRateLimit  = makeRateLimiter(3,   3_600_000) // 3 req/hr per IP
