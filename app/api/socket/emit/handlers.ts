// Signal handlers for app/api/socket/emit/route.ts
// Each exported function handles one poker signal type.

import { NextResponse } from 'next/server'
import { checkSocketRateLimit, SOCKET_RATE_LIMITS } from '@/app/games/lib/api/socket-rate-limiter'
import { generateGuestUsername, isGuestId } from '@/app/games/poker/lib/utils/guest-utils'

export interface SignalBody {
    signal: string
    gameId?: string
    userId?: string
    username?: string
    chipCount?: number
    timerAction?: string
    betAmount?: number
    isAway?: boolean
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

async function validateUserId(userId: string): Promise<{ valid: boolean; error?: string }> {
    if (isGuestId(userId)) return { valid: true }
    try {
        const UserModel = (await import('@/app/lib/models/user')).default
        const user = await UserModel.findById(userId)
        return user ? { valid: true } : { valid: false, error: 'User not found' }
    } catch {
        return { valid: false, error: 'Invalid user ID' }
    }
}

function isValidObjectId(id: string): boolean {
    return /^[0-9a-fA-F]{24}$/.test(id);
}

function rateLimited(resetTime: number, message: string): NextResponse {
    const retryAfter = Math.ceil((resetTime - Date.now()) / 1000)
    return NextResponse.json(
        { error: message },
        { status: 429, headers: { 'Retry-After': retryAfter.toString() } }
    )
}

// ---------------------------------------------------------------------------
// Signal handlers
// ---------------------------------------------------------------------------

export async function handleJoinGame(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId, username } = body
    if (!gameId || !userId) return NextResponse.json({ error: 'Missing gameId or userId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const joinLimit = checkSocketRateLimit(userId, 'poker:join_game', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (joinLimit.isLimited) return rateLimited(joinLimit.resetTime, 'Too many join requests. Please slow down.')

    let validatedUserId: string
    let validatedUsername: string

    if (isGuestId(userId)) {
        if (username && username.trim()) {
            const trimmed = username.trim()
            if (!/^[a-zA-Z0-9_-]{2,20}$/.test(trimmed)) return NextResponse.json({ error: 'Username must be 2–20 characters (letters, numbers, _ or -)' }, { status: 400 })
            validatedUsername = trimmed
        } else {
            validatedUsername = generateGuestUsername()
        }
        validatedUserId = userId
    } else {
        try {
            const UserModel = (await import('@/app/lib/models/user')).default
            const user = await UserModel.findById(userId)
            if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
            validatedUserId = user._id.toString()
            validatedUsername = user.username || 'Player'
        } catch {
            return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 })
        }
    }

    const { handlePlayerJoin } = await import('@/app/games/poker/lib/server/actions/poker-game-controller')
    const result = await handlePlayerJoin(gameId, validatedUserId, validatedUsername)

    if (!result.success) {
        const msg = result.error || 'Failed to join game'
        if (msg.includes('locked')) return NextResponse.json({ error: 'Game is locked - no new players allowed' }, { status: 409 })
        if (msg.includes('full'))   return NextResponse.json({ error: 'Game is full' }, { status: 409 })
        if (msg.includes('not found')) return NextResponse.json({ error: 'Game not found' }, { status: 404 })
        if (msg.includes('already taken')) return NextResponse.json({ error: msg }, { status: 409 })
        return NextResponse.json({ error: msg }, { status: 500 })
    }

    return NextResponse.json({ success: true, gameState: result.gameState, userId: validatedUserId, username: validatedUsername })
}

export async function handleLeaveGame(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId } = body
    if (!gameId || !userId) return NextResponse.json({ error: 'Missing gameId or userId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const leaveLimit = checkSocketRateLimit(userId, 'poker:leave_game', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (leaveLimit.isLimited) return rateLimited(leaveLimit.resetTime, 'Too many leave requests. Please slow down.')

    const validation = await validateUserId(userId)
    if (!validation.valid) return NextResponse.json({ error: validation.error }, { status: 403 })

    const { handlePlayerLeave } = await import('@/app/games/poker/lib/server/actions/poker-game-controller')
    const result = await handlePlayerLeave(gameId, userId)

    if (!result.success) {
        const msg = result.error || 'Failed to leave game'
        if (msg.includes('not found')) return NextResponse.json({ error: 'Game or player not found' }, { status: 404 })
        return NextResponse.json({ error: msg }, { status: 500 })
    }

    return NextResponse.json({ success: true, gameState: result.gameState })
}

export async function handleReadyForNextTurn(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId } = body
    if (!gameId) return NextResponse.json({ error: 'Missing gameId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const rateLimitKey = userId ?? `game:${gameId}`
    const rateLimit = checkSocketRateLimit(rateLimitKey, 'poker:ready_for_next_turn', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (rateLimit.isLimited) return rateLimited(rateLimit.resetTime, 'Too many requests. Please slow down.')

    const { handleReadyForNextTurn } = await import('@/app/games/poker/lib/server/turn/turn-handler')
    await handleReadyForNextTurn(gameId)
    return NextResponse.json({ success: true })
}

export async function handleBet(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId, chipCount } = body
    if (!gameId || !userId) return NextResponse.json({ error: 'Missing gameId or userId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const validation = await validateUserId(userId)
    if (!validation.valid) return NextResponse.json({ error: validation.error }, { status: 403 })

    const rateLimit = checkSocketRateLimit(userId, 'poker:bet', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (rateLimit.isLimited) return rateLimited(rateLimit.resetTime, 'Too many bet requests. Please slow down.')

    try {
        const { placeBet } = await import('@/app/games/poker/lib/server/actions/poker-game-controller')
        const result = await placeBet(gameId, userId, chipCount ?? 1)
        const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper')
        await PokerSocketEmitter.emitGameActionResults(result.events)
        return NextResponse.json({ success: true })
    } catch {
        return NextResponse.json({ error: 'Failed to place bet' }, { status: 500 })
    }
}

export async function handleFold(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId } = body
    if (!gameId || !userId) return NextResponse.json({ error: 'Missing gameId or userId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const validation = await validateUserId(userId)
    if (!validation.valid) return NextResponse.json({ error: validation.error }, { status: 403 })

    const rateLimit = checkSocketRateLimit(userId, 'poker:fold', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (rateLimit.isLimited) return rateLimited(rateLimit.resetTime, 'Too many fold requests. Please slow down.')

    try {
        const { fold } = await import('@/app/games/poker/lib/server/actions/poker-game-controller')
        await fold(gameId, userId)
        return NextResponse.json({ success: true })
    } catch {
        return NextResponse.json({ error: 'Failed to fold' }, { status: 500 })
    }
}

export async function handleSetTimerAction(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId, timerAction, betAmount } = body
    if (!gameId || !userId) return NextResponse.json({ error: 'Missing gameId or userId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const validation = await validateUserId(userId)
    if (!validation.valid) return NextResponse.json({ error: validation.error }, { status: 403 })

    const rateLimit = checkSocketRateLimit(userId, 'poker:set_timer_action', SOCKET_RATE_LIMITS.TIMER)
    if (rateLimit.isLimited) return rateLimited(rateLimit.resetTime, 'Too many timer action requests. Please slow down.')

    if (!timerAction || !['fold', 'call', 'check', 'bet', 'raise'].includes(timerAction)) {
        return NextResponse.json({ error: 'Invalid timerAction. Must be one of: fold, call, check, bet, raise' }, { status: 400 })
    }

    try {
        const { setTurnTimerAction } = await import('@/app/games/poker/lib/server/actions/poker-game-controller')
        const validAction = timerAction as 'fold' | 'call' | 'check' | 'bet' | 'raise'
        await setTurnTimerAction(gameId, userId, validAction, betAmount)
        return NextResponse.json({ success: true })
    } catch {
        return NextResponse.json({ error: 'Failed to set timer action' }, { status: 500 })
    }
}

export async function handleSetPresence(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId, isAway } = body
    if (!gameId || !userId) return NextResponse.json({ error: 'Missing gameId or userId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const validation = await validateUserId(userId)
    if (!validation.valid) return NextResponse.json({ error: validation.error }, { status: 403 })

    const presenceLimit = checkSocketRateLimit(userId, 'poker:set_presence', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (presenceLimit.isLimited) return rateLimited(presenceLimit.resetTime, 'Too many presence updates. Please slow down.')

    try {
        const { setPlayerPresence } = await import('@/app/games/poker/lib/server/actions/poker-game-controller')
        await setPlayerPresence(gameId, userId, isAway ?? false)
        return NextResponse.json({ success: true })
    } catch {
        return NextResponse.json({ error: 'Failed to set presence' }, { status: 500 })
    }
}

export async function handleWinnerNotificationComplete(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId } = body
    if (!gameId) return NextResponse.json({ error: 'Missing gameId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const rateLimitKey = userId ?? `game:${gameId}`
    const rateLimit = checkSocketRateLimit(rateLimitKey, 'poker:winner_notification_complete', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (rateLimit.isLimited) return rateLimited(rateLimit.resetTime, 'Too many requests. Please slow down.')

    const { StageManager } = await import('@/app/games/poker/lib/server/flow/stage-manager')
    const { PokerGame } = await import('@/app/games/poker/lib/models/poker-game')

    const game = await PokerGame.findById(gameId)
    if (!game) return NextResponse.json({ error: 'Game not found' }, { status: 404 })

    // If the winner was already cleared (e.g. player left and resetGameForSinglePlayer ran
    // concurrently), or fewer than 2 players remain, there is nothing to reset — a restart
    // here would start a 1-player game and loop endlessly.
    if (!game.winner || game.players.length < 2) {
        return NextResponse.json({ success: true })
    }

    try {
        await StageManager.resetGameForNextRound(game)
    } catch (error: unknown) {
        if (error instanceof Error && error.name === 'VersionError') {
            // Concurrent call already processed the reset — expected when both clients ack
            return NextResponse.json({ success: true })
        }
        return NextResponse.json({ error: 'Failed to reset game' }, { status: 500 })
    }
    return NextResponse.json({ success: true })
}

export async function handlePlayerReconnected(body: SignalBody): Promise<NextResponse> {
    const { userId } = body
    if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

    const reconnectLimit = checkSocketRateLimit(userId, 'poker:player_reconnected', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (reconnectLimit.isLimited) return rateLimited(reconnectLimit.resetTime, 'Too many reconnection requests.')

    const validation = await validateUserId(userId)
    if (!validation.valid) return NextResponse.json({ error: validation.error }, { status: 403 })

    const { PokerGame } = await import('@/app/games/poker/lib/models/poker-game')
    const game = await PokerGame.findOne({ code: 'MAIN' })
    if (!game) return NextResponse.json({ error: 'No active game' }, { status: 404 })

    const playerIndex = game.players.findIndex((p: { id: string }) => p.id === userId)
    if (playerIndex === -1) {
        // Player was removed (e.g. filtered out during game reset after disconnect).
        // Still send a state update so the client clears any stale winner overlay.
        const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper')
        await PokerSocketEmitter.emitStateUpdateToUser(game, userId)
        return NextResponse.json({ success: true, message: 'Player not in game' })
    }

    const wasAway = game.players[playerIndex].isAway

    if (wasAway) {
        const updatedGame = await PokerGame.findOneAndUpdate(
            { code: 'MAIN', 'players.id': userId, 'players.isAway': true },
            { $set: { 'players.$.isAway': false } },
            { new: true }
        )
        if (updatedGame) {
            const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper')
            await PokerSocketEmitter.emitPlayerPresenceUpdated({ playerId: userId, isAway: false })
            await PokerSocketEmitter.emitStateUpdateToUser(updatedGame, userId)
            return NextResponse.json({ success: true, wasAway })
        }
    }

    // Always push a full state sync to the reconnecting client so it catches
    // up on any updates missed while the socket was disconnected.
    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper')
    await PokerSocketEmitter.emitStateUpdateToUser(game, userId)

    return NextResponse.json({ success: true, wasAway })
}

export async function handlePlayerDisconnected(body: SignalBody): Promise<NextResponse> {
    const { userId } = body
    if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

    const disconnectLimit = checkSocketRateLimit(userId, 'poker:player_disconnected', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (disconnectLimit.isLimited) return rateLimited(disconnectLimit.resetTime, 'Too many disconnection requests.')

    const validation = await validateUserId(userId)
    if (!validation.valid) return NextResponse.json({ error: validation.error }, { status: 403 })

    if (isGuestId(userId)) {
        // Guests have no persistent session — remove them from the game on disconnect
        const { PokerGame } = await import('@/app/games/poker/lib/models/poker-game')
        const game = await PokerGame.findOne({ code: 'MAIN', 'players.id': userId })
        if (game) {
            const { handlePlayerLeave } = await import('@/app/games/poker/lib/server/actions/poker-game-controller')
            await handlePlayerLeave(game._id.toString(), userId)
        }
        return NextResponse.json({ success: true })
    }

    // Authenticated users: mark as away so they can reconnect and resume their hand
    const { PokerGame } = await import('@/app/games/poker/lib/models/poker-game')
    const updated = await PokerGame.findOneAndUpdate(
        { code: 'MAIN', 'players.id': userId, 'players.isAway': false },
        { $set: { 'players.$.isAway': true } },
    )
    if (!updated) return NextResponse.json({ success: true, message: 'Already away or not in game' })

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper')
    await PokerSocketEmitter.emitPlayerPresenceUpdated({ playerId: userId, isAway: true })

    return NextResponse.json({ success: true })
}

export async function handleStartGame(body: SignalBody): Promise<NextResponse> {
    const { gameId, userId } = body
    if (!gameId) return NextResponse.json({ error: 'Missing gameId' }, { status: 400 })
    if (!isValidObjectId(gameId)) return NextResponse.json({ error: 'Invalid game ID' }, { status: 400 })

    const rateLimit = checkSocketRateLimit(userId ?? `game:${gameId}`, 'poker:start_game', SOCKET_RATE_LIMITS.GAME_ACTION)
    if (rateLimit.isLimited) return rateLimited(rateLimit.resetTime, 'Too many requests. Please slow down.')

    const { PokerGame } = await import('@/app/games/poker/lib/models/poker-game')
    const game = await PokerGame.findById(gameId)
    if (!game) return NextResponse.json({ error: 'Game not found' }, { status: 404 })
    if (game.locked) return NextResponse.json({ success: true }) // already running

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper')
    await PokerSocketEmitter.emitNotificationCanceled()

    const { queueGameStartingNotification } = await import('@/app/games/poker/lib/server/notifications/notification-queue-manager')
    await queueGameStartingNotification(gameId)

    return NextResponse.json({ success: true })
}

// ---------------------------------------------------------------------------
// Dispatch table
// ---------------------------------------------------------------------------

export const SIGNAL_HANDLERS: Record<string, (body: SignalBody) => Promise<NextResponse>> = {
    'poker:join_game':                    handleJoinGame,
    'poker:leave_game':                   handleLeaveGame,
    'poker:ready_for_next_turn':          handleReadyForNextTurn,
    'poker:bet':                          handleBet,
    'poker:fold':                         handleFold,
    'poker:set_timer_action':             handleSetTimerAction,
    'poker:set_presence':                 handleSetPresence,
    'poker:winner_notification_complete': handleWinnerNotificationComplete,
    'poker:start_game':                   handleStartGame,
    'poker:player_reconnected':           handlePlayerReconnected,
    'poker:player_disconnected':          handlePlayerDisconnected,
}
