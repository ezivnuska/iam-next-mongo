// api/middleware/auth.ts
// Hono auth middleware — replaces Next.js withAuth + verifyToken

import { createMiddleware } from 'hono/factory'
import { jwtVerify } from 'jose'
import { getMobileSecret } from '@/app/lib/jwt'

export type TokenPayload = { id: string; role?: string }

export const authMiddleware = createMiddleware<{ Variables: { token: TokenPayload } }>(
  async (c, next) => {
    const auth = c.req.header('authorization')
    if (!auth?.startsWith('Bearer ')) return c.json({ error: 'Unauthorized' }, 401)
    const token = auth.slice(7)
    try {
      const { payload } = await jwtVerify(token, getMobileSecret())
      c.set('token', payload as TokenPayload)
      await next()
      return
    } catch { /* invalid token */ }
    return c.json({ error: 'Unauthorized' }, 401)
  }
)
