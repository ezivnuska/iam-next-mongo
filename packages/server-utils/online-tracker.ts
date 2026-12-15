interface TrackerSocket {
  id: string
  data: { userId?: string; username?: string }
  join(room: string): void | Promise<void>
  emit(event: string, data: unknown): boolean
  broadcast: { emit(event: string, data: unknown): boolean }
}

interface TrackerServer {
  emit(event: string, data: unknown): boolean
}

export type OnlineTracker = ReturnType<typeof createOnlineTracker>

export function createOnlineTracker(io: TrackerServer) {
  const users = new Map<string, Set<string>>()  // userId → Set<socketId>
  const names = new Map<string, string>()        // userId → username

  function register(socket: TrackerSocket, userId: string, username?: string): boolean {
    socket.data.userId = userId
    socket.data.username = username
    socket.join(`user:${userId}`)

    const isNew = !users.has(userId)
    if (isNew) users.set(userId, new Set())
    users.get(userId)!.add(socket.id)
    names.set(userId, username || userId)

    setImmediate(() => {
      socket.emit('users:online', {
        users: Array.from(users.keys()).map(id => ({ id, username: names.get(id) || id })),
      })
      if (isNew) socket.broadcast.emit('user:online', { userId, username: username || userId })
    })

    return isNew
  }

  // Returns the userId if this was the last socket for that user (fully disconnected),
  // null if the user still has other active sockets or was not registered.
  function disconnect(socket: TrackerSocket): string | null {
    const userId = socket.data.userId
    if (!userId) return null

    const sockets = users.get(userId)
    if (!sockets) return null

    sockets.delete(socket.id)
    if (sockets.size === 0) {
      users.delete(userId)
      names.delete(userId)
      io.emit('user:offline', { userId })
      return userId
    }
    return null
  }

  return { register, disconnect }
}
