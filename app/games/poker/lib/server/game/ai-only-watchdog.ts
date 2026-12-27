// Watchdog that detects and resets orphaned locked games.
// Runs every 30 seconds and covers four orphan conditions:
//   1. Locked game with no human players (AI-only), locked > 5 min
//   2. Locked game where all human players have disconnected, locked > 5 min
//   3. Locked game with an expired action timer (lost on server restart), expired > 3 min
//   4. Unlocked game with players present but no activity for > 10 min (stranded lobby)

import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import { connectToDatabase } from '@/app/lib/mongoose';
import { resetSingletonGame } from './singleton-game';
import { PokerSocketEmitter, isPlayerConnected } from '@/app/games/lib/utils/socket-helper';

const INTERVAL_MS = 30 * 1000;
const STALE_THRESHOLD_MS = 5 * 60 * 1000;
const STUCK_TIMER_THRESHOLD_MS = 3 * 60 * 1000;
const STRANDED_LOBBY_THRESHOLD_MS = 10 * 60 * 1000;

async function checkForOrphanedGames(): Promise<void> {
    try {
        await connectToDatabase();

        const staleCutoff = new Date(Date.now() - STALE_THRESHOLD_MS);
        const stuckTimerCutoff = new Date(Date.now() - STUCK_TIMER_THRESHOLD_MS);
        const strandedLobbyCutoff = new Date(Date.now() - STRANDED_LOBBY_THRESHOLD_MS);

        const candidates = await PokerGame.find(
            {
                $or: [
                    // Locked games stale > 5 min
                    { locked: true, lockedAt: { $lt: staleCutoff } },
                    // Locked games with stuck action timer (lost on restart) > 3 min
                    // Exclude paused timers — they are intentionally not firing
                    { locked: true, 'actionTimer.startTime': { $lt: stuckTimerCutoff }, 'actionTimer.isPaused': { $ne: true } },
                    // Unlocked games with winner still set (safety reset timer was lost on restart)
                    { locked: false, 'winner.winnerId': { $exists: true } },
                    // Unlocked games with players present but no activity > 10 min (stranded lobby)
                    { locked: false, 'players.0': { $exists: true }, updatedAt: { $lt: strandedLobbyCutoff } },
                ],
            },
            { _id: 1, players: 1, lockedAt: 1, actionTimer: 1, locked: 1, winner: 1, processing: 1, updatedAt: 1 }
        ).lean();

        for (const game of candidates) {
            // Skip games currently held by an active player action — reset would interleave
            if ((game as { processing?: boolean }).processing) continue;

            const players = game.players as Array<{ isAI?: boolean; id?: string; username?: string }>;
            const humans = players.filter(p => !p.isAI);

            const isStale = game.locked && game.lockedAt && game.lockedAt < staleCutoff;
            const hasStuckTimer = game.locked && game.actionTimer?.startTime && game.actionTimer.startTime < stuckTimerCutoff && !game.actionTimer.isPaused;
            const gameUpdatedAt = (game as unknown as { updatedAt?: Date }).updatedAt;
            const isStrandedLobby = !game.locked && players.length > 0 && gameUpdatedAt && gameUpdatedAt < strandedLobbyCutoff;

            const noHumans = humans.length === 0;
            const allDisconnected = humans.length > 0 && humans.every(p =>
                !isPlayerConnected(p.id ?? '', p.username)
            );

            // Only stale if winner is stuck AND no humans are connected — during a normal
            // post-round countdown winner is intentionally kept in DB while humans watch.
            const hasStaleWinner = !game.locked && (game.winner as { winnerId?: string } | undefined)?.winnerId && (noHumans || allDisconnected);

            const isOrphaned =
                hasStaleWinner ||
                isStrandedLobby ||
                (isStale && (noHumans || allDisconnected)) ||
                hasStuckTimer;

            if (isOrphaned) {
                const reason = hasStaleWinner ? 'stale-winner' : isStrandedLobby ? 'stranded-lobby' : noHumans ? 'no-humans' : allDisconnected ? 'all-disconnected' : 'stuck-timer';
                console.log(`[OrphanWatchdog] Resetting orphaned game ${game._id} (${reason})`);
                await resetSingletonGame(String(game._id));
                await PokerSocketEmitter.emitGameStaleReset();
            }
        }
    } catch (err) {
        console.error('[OrphanWatchdog] Error during check:', err);
    }
}

export function startAiOnlyWatchdog(): void {
    setInterval(checkForOrphanedGames, INTERVAL_MS);
}
