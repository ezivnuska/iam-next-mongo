// server.ts
// Custom Next.js server with Socket.IO and Hono mobile API support.
// Run via: tsx server.ts

import { loadEnv } from '@iam/server-utils'
loadEnv({ staging: true })

// Auth.js v5 makes internal server-to-server session fetches using AUTH_URL /
// NEXTAUTH_URL.  On a server behind an SSL-terminating proxy those env vars are
// https://, but the Node.js process only speaks HTTP, causing ERR_SSL_WRONG_VERSION_NUMBER.
// Override both to localhost so all internal auth fetches bypass the proxy.
// trustHost: true in authOptions means the public URL is derived from
// x-forwarded-* headers instead, so cookies and CSRF are unaffected.
// (NEXTAUTH_URL_INTERNAL / AUTH_URL_INTERNAL are NextAuth v4 only — not read by v5.)
const internalPort = process.env.PORT || '3000'
const internalAuthUrl = `http://localhost:${internalPort}`
process.env.AUTH_URL = internalAuthUrl
process.env.NEXTAUTH_URL = internalAuthUrl

import { createServer } from 'http'
import { parse } from 'url'
import next from 'next'
import { Server, Socket } from 'socket.io'
import { getRequestListener } from '@hono/node-server'
import honoApp from './api/app'
import { verifyMobileToken } from './app/lib/jwt'
import { isValidObjectId } from '@iam/shared-types'
import { createOnlineTracker } from '@iam/server-utils'

interface SocketData {
  userId: string
  username?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AppSocket = Socket<Record<string, any>, Record<string, any>, Record<string, any>, SocketData>

const dev = process.env.NODE_ENV !== 'production'
const hostname = 'localhost'
const port = parseInt(process.env.PORT || '3000', 10)

const app = next({ dev, hostname, port })
const handle = app.getRequestHandler()
const honoHandler = getRequestListener(honoApp.fetch)

function makeSignalBridge(emitUrl: string) {
  const secret = process.env.INTERNAL_SECRET
  if (!secret) throw new Error('[server] INTERNAL_SECRET is not configured')
  const headers = { 'Content-Type': 'application/json', 'x-internal-secret': secret }
  return async (signal: string, body: Record<string, unknown> = {}) => {
    let lastErr: unknown
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(emitUrl, {
          method: 'POST', headers,
          body: JSON.stringify({ signal, ...body }),
        })
        return { ok: res.ok, data: await res.json() as Record<string, unknown> }
      } catch (err) {
        lastErr = err
        // Only retry on network-level failures (ECONNREFUSED etc.), not HTTP errors
        await new Promise(r => setTimeout(r, 150 * (attempt + 1)))
      }
    }
    throw lastErr
  }
}

function registerPokerHandlers(socket: AppSocket, postSignal: ReturnType<typeof makeSignalBridge>) {
  socket.on('poker:join_game', async ({ gameId, username }: { gameId: string; username?: string }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:join_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:join_game', { gameId, userId: socket.data.userId, username: username || 'Guest' })
      if (!ok) socket.emit('poker:join_error', { error: data.error })
      else socket.emit('poker:join_success', { gameState: data.gameState, userId: data.userId, username: data.username })
    } catch (err) {
      socket.emit('poker:join_error', { error: err instanceof Error ? err.message : 'Failed to join' })
    }
  })

  socket.on('poker:leave_game', async ({ gameId }: { gameId: string }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:leave_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:leave_game', { gameId, userId: socket.data.userId })
      if (!ok) socket.emit('poker:leave_error', { error: data.error })
      else socket.emit('poker:leave_success', { gameState: data.gameState })
    } catch (err) {
      socket.emit('poker:leave_error', { error: err instanceof Error ? err.message : 'Failed to leave' })
    }
  })

  socket.on('poker:ready_for_next_turn', async ({ gameId }: { gameId: string }) => {
    try {
      await postSignal('poker:ready_for_next_turn', { gameId })
    } catch { /* fire-and-forget */ }
  })

  socket.on('poker:bet', async ({ gameId, chipCount }: { gameId: string; chipCount: number }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:bet_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:bet', { gameId, userId: socket.data.userId, chipCount })
      if (!ok) socket.emit('poker:bet_error', { error: data.error })
      else socket.emit('poker:bet_success', { success: true })
    } catch (err) {
      socket.emit('poker:bet_error', { error: err instanceof Error ? err.message : 'Failed to bet' })
    }
  })

  socket.on('poker:fold', async ({ gameId }: { gameId: string }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:fold_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:fold', { gameId, userId: socket.data.userId })
      if (!ok) socket.emit('poker:fold_error', { error: data.error })
      else socket.emit('poker:fold_success', { success: true })
    } catch (err) {
      socket.emit('poker:fold_error', { error: err instanceof Error ? err.message : 'Failed to fold' })
    }
  })

  socket.on('poker:set_timer_action', async ({ gameId, timerAction, betAmount }: { gameId: string; timerAction: string; betAmount?: number }) => {
    try {
      if (!socket.data.userId) { socket.emit('poker:timer_error', { error: 'Not authenticated' }); return }
      const { ok, data } = await postSignal('poker:set_timer_action', { gameId, userId: socket.data.userId, timerAction, betAmount })
      if (!ok) socket.emit('poker:timer_error', { error: data.error })
      else socket.emit('poker:timer_success', { success: true })
    } catch (err) {
      socket.emit('poker:timer_error', { error: err instanceof Error ? err.message : 'Failed to set timer action' })
    }
  })

  socket.on('poker:set_presence', async ({ gameId, isAway }: { gameId: string; isAway: boolean }) => {
    try {
      if (!socket.data.userId) return
      await postSignal('poker:set_presence', { gameId, userId: socket.data.userId, isAway })
    } catch { /* fire-and-forget */ }
  })

  socket.on('poker:winner_notification_complete', async ({ gameId }: { gameId: string }) => {
    try {
      await postSignal('poker:winner_notification_complete', { gameId })
    } catch { /* fire-and-forget */ }
  })
}

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    try {
      if (req.url?.startsWith('/api/mobile/')) return await honoHandler(req, res)
      await handle(req, res, parse(req.url ?? '/', true))
    } catch (err) {
      console.error('Error handling', req.url, err)
      res.statusCode = 500
      res.end('internal server error')
    }
  })

  const io = new Server(httpServer, {
    path: '/api/socket/io',
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL || `http://${hostname}:${port}`,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  })

  global.io = io

  const postSignal = makeSignalBridge(`http://localhost:${port}/api/socket/emit`)
  const tracker = createOnlineTracker(io)

  // Grace-period timers for guest disconnect: cancel if the guest re-registers within the window.
  // This avoids false removals from React StrictMode double-invoke in dev mode.
  const pendingGuestDisconnects = new Map<string, ReturnType<typeof setTimeout>>()

  io.on('connection', (socket: AppSocket) => {
    socket.on('register', async (data: unknown) => {
      if (!data || typeof data !== 'object') return
      const { userId, token, username } = data as Record<string, string | undefined>
      if (!userId) return

      if (userId.startsWith('guest-')) {
        if (!/^guest-[a-zA-Z0-9_-]{8,64}$/.test(userId)) return
      } else {
        if (!isValidObjectId(userId)) return
        if (!token) return
        try {
          const payload = await verifyMobileToken(token)
          if (payload.id !== userId) return
        } catch {
          return
        }
      }

      tracker.register(socket, userId, username)

      // If this guest was about to be removed, they reconnected in time — cancel removal.
      if (userId.startsWith('guest-')) {
        const pending = pendingGuestDisconnects.get(userId)
        if (pending !== undefined) {
          clearTimeout(pending)
          pendingGuestDisconnects.delete(userId)
        }
      }

      postSignal('poker:player_reconnected', { userId, username }).catch(() => {})
    })

    socket.on('issue:join', ({ issueId }: { issueId?: string }) => {
      if (issueId) socket.join(`issue:${issueId}`)
    })

    socket.on('issue:leave', ({ issueId }: { issueId?: string }) => {
      if (issueId) socket.leave(`issue:${issueId}`)
    })

    socket.on('order:subscribe', async ({ orderId }: { orderId: string }) => {
      if (!orderId || !socket.data.userId) return
      try {
        const { connectToDatabase } = await import('./app/lib/mongoose')
        const { OrderModel } = await import('@iam/db')
        await connectToDatabase()
        const order = await OrderModel.findById(orderId).select('customer vendor driver').lean() as Record<string, unknown>
        if (!order) return
        const uid = socket.data.userId
        const allowed = [String(order.customer), String(order.vendor), String(order.driver)].includes(uid)
        if (allowed) socket.join(`order:${orderId}`)
      } catch { /* deny subscription on any error */ }
    })

    socket.on('order:unsubscribe', ({ orderId }: { orderId: string }) => {
      if (orderId) socket.leave(`order:${orderId}`)
    })

    socket.on('driver:watch', async () => {
      if (!socket.data.userId) return
      try {
        const { connectToDatabase } = await import('./app/lib/mongoose')
        const { UserModel } = await import('@iam/db')
        await connectToDatabase()
        const user = await UserModel.findById(socket.data.userId).select('role').lean() as any
        if (user?.role === 'driver') socket.join('role:driver')
      } catch { /* deny on error */ }
    })

    socket.on('driver:unwatch', () => {
      socket.leave('role:driver')
    })

    registerPokerHandlers(socket, postSignal)

    socket.on('disconnect', () => {
      const userId = tracker.disconnect(socket)
      if (userId?.startsWith('guest-')) {
        // Don't reset an already-pending grace period — keep the original deadline so
        // a flapping client can't extend the window indefinitely.
        if (pendingGuestDisconnects.has(userId)) return
        const timer = setTimeout(() => {
          pendingGuestDisconnects.delete(userId)
          postSignal('poker:player_disconnected', { userId }).catch(() => {})
        }, 10_000)
        pendingGuestDisconnects.set(userId, timer)
      }
    })
  })

  httpServer
    .once('error', (err) => { console.error(err); process.exit(1) })
    .listen(port, hostname, () => {
      console.log(`> Ready on http://${hostname}:${port}`)
      console.log(`> Socket.IO server running on path: /api/socket/io`)
      console.log(`> Mobile API handled by Hono at /api/mobile/**`)
    })
})
