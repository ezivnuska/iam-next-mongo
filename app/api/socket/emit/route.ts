import { NextRequest, NextResponse } from 'next/server'
import { emitViaAPI } from '../io'
import { SIGNAL_HANDLERS } from './handlers'

export async function POST(req: NextRequest) {
    const secret = req.headers.get('x-internal-secret')
    if (!secret || secret !== process.env.INTERNAL_SECRET) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { signal, event, data, room, excludeUserId } = body

    if (signal) {
        const { connectToDatabase } = await import('@/app/lib/mongoose')
        await connectToDatabase()

        const handler = SIGNAL_HANDLERS[signal]
        if (!handler) {
            return NextResponse.json({ error: 'Unknown signal' }, { status: 400 })
        }
        return handler(body)
    }

    if (!event) return NextResponse.json({ error: 'event is required' }, { status: 400 })

    try {
        await emitViaAPI(event, data, room, excludeUserId)
        return NextResponse.json({ ok: true })
    } catch {
        return NextResponse.json({ error: 'Socket.IO not initialized' }, { status: 503 })
    }
}
