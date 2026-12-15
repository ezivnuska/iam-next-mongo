// Server-side socket emit utility shared across all three apps.
// Prefers a direct global.io call when available (same process as server.ts)
// and falls back to the HTTP bridge otherwise.

interface SocketEmitOptions {
    room?: string
    excludeUserId?: string
}

export async function socketEmit(
    bridgeUrl: string,
    internalSecret: string,
    event: string,
    data: unknown,
    options: SocketEmitOptions = {}
): Promise<void> {
    const { room, excludeUserId } = options
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const io = (global as any).io

    if (io) {
        if (excludeUserId) {
            const sockets = await io.fetchSockets()
            for (const socket of sockets) {
                const uid: string | undefined = socket.data?.userId ?? socket.userId
                if (uid !== excludeUserId) {
                    if (!room || socket.rooms.has(room)) socket.emit(event, data)
                }
            }
        } else if (room) {
            io.to(room).emit(event, data)
        } else {
            io.emit(event, data)
        }
        return
    }

    const response = await fetch(bridgeUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-internal-secret': internalSecret,
        },
        body: JSON.stringify({ event, data, room, excludeUserId }, (_, v) =>
            v instanceof Date ? v.toISOString() : v
        ),
    })

    if (!response.ok) {
        throw new Error(`Socket bridge error: ${await response.text()}`)
    }
}
