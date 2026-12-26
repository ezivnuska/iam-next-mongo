'use client';

import clsx from 'clsx';
import { useMemo, useEffect, useState, useRef } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import PokerCenterOverlay from './poker-center-overlay';
import PlayerControlsBar from './player-controls-bar';
import PlayerRow from './player-row';
import { StaleGameModal } from './stale-game-modal';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import PreJoinPlayerRow from './pre-join-player-row';
import { DEAL_INTERVAL_MS } from './player-row';

const ACTION_MAP: Partial<Record<string, { label: string; badge: string }>> = {
  player_bet:   { label: 'Bet',     badge: 'bg-orange-500/20 text-orange-300' },
  player_raise: { label: 'Raised',  badge: 'bg-orange-500/20 text-orange-300' },
  player_call:  { label: 'Called',  badge: 'bg-blue-500/20 text-blue-300' },
  player_check: { label: 'Checked', badge: 'bg-green-500/20 text-green-300' },
  player_fold:  { label: 'Folded',  badge: 'bg-red-500/20 text-red-400' },
  player_all_in: { label: 'All-In', badge: 'bg-red-500/20 text-red-300' },
};

const MAX_SLOTS = 5;

interface PokerTableListProps {
    showPlayerControls: boolean;
    onActionTaken: () => void;
    showStaleModal: boolean;
    onStaleReset: () => void;
    canJoin: boolean;
    onJoin: () => void;
    theme?: 'default' | 'neumorph';
}

export default function PokerTableList({
    showPlayerControls,
    onActionTaken,
    showStaleModal,
    onStaleReset,
    canJoin,
    onJoin,
    theme,
}: PokerTableListProps) {
    const { players } = usePlayers();
    const { locked, dealerButtonPosition, winner, communalCards, actionTimer } = useGameState();
    const { currentNotification } = useNotifications();

    const winningIds = useMemo(() => {
        if (!winner || winner.isTie || communalCards.length === 0) return undefined;
        const winnerPlayer = players.find(p => p.id === winner.winnerId);
        if (!winnerPlayer || winnerPlayer.hand.length === 0) return undefined;
        const bestHand = evaluateHand([...winnerPlayer.hand, ...communalCards]);
        return new Set(bestHand.cards.map(c => `${c.type}-${c.suit}`));
    }, [winner, players, communalCards]);
    const { gameId } = useViewers();
    usePokerEventHandler(gameId);
    const { user } = useUser();
    const { playSound, leaveGame } = usePokerActions();
    const isUserInGame = useMemo(() => players.some(p => p.id === user?.id && !p.isAI), [players, user?.id]);

    // "Leave after game" toggle: auto-fires leaveGame when the current round ends.
    const [leaveAfterGame, setLeaveAfterGame] = useState(false);
    const prevHadWinnerRef = useRef(false);
    useEffect(() => {
      if (winner) {
        prevHadWinnerRef.current = true;
      } else if (prevHadWinnerRef.current && !locked && isUserInGame) {
        prevHadWinnerRef.current = false;
        if (leaveAfterGame) {
          setLeaveAfterGame(false);
          leaveGame();
        }
      }
    }, [winner, locked, isUserInGame, leaveAfterGame, leaveGame]);
    // Clear intent when player leaves by another path
    useEffect(() => { if (!isUserInGame) setLeaveAfterGame(false); }, [isUserInGame]);

    const timerPercentage = useActionTimerPercentage(actionTimer, user?.id);
    const isLandscape = useScreenOrientation() === 'landscape';
    const { showPlayerNotification, getPlayerNotification } = usePlayerNotifications();

    // Bridge: sync action notifications to per-player state (stores event key for ACTION_MAP lookup)
    useEffect(() => {
        if (!currentNotification) return;
        const { type, metadata } = currentNotification;
        if (type === 'action' && metadata?.playerId && ACTION_MAP[metadata.notificationType]) {
            showPlayerNotification({ playerId: metadata.playerId, message: metadata.notificationType, timestamp: Date.now() });
        }
    }, [currentNotification?.id, showPlayerNotification]);

    const isCountingDown = !winner && !locked &&
      currentNotification?.metadata?.notificationType === 'game_starting';

    // Only show the winner overlay when a live POKER_NOTIFICATION for the winner
    // has actually arrived.  On page refresh the game state may have winner set
    // but no notification fires — without this gate the overlay would render
    // indefinitely with no dismiss path.
    const [winnerNotificationSeen, setWinnerNotificationSeen] = useState(false);
    useEffect(() => {
      setWinnerNotificationSeen(false);
    }, [winner?.winnerId]);
    useEffect(() => {
      const type = currentNotification?.metadata?.notificationType;
      if (type === 'winner_determined' || type === 'game_tied') {
        setWinnerNotificationSeen(true);
        playSound('winner');
      }
    }, [currentNotification?.id, playSound]);

    // Track that a winner was seen so the Play Again button can appear after game reset
    // even if the waiting_for_start notification hasn't yet reached currentNotification.
    const [hadWinner, setHadWinner] = useState(false);
    useEffect(() => {
      if (locked && !winner) setHadWinner(false);
      else if (winnerNotificationSeen) setHadWinner(true);
    }, [winnerNotificationSeen, locked, winner]);

    const isWaitingForStart = !winner && !locked && !isCountingDown && (
      currentNotification?.metadata?.notificationType === 'waiting_for_start' ||
      hadWinner
    );

    const winnerMessage = winner && winnerNotificationSeen
      ? winner.handRank
        ? `${winner.winnerName} wins with ${winner.handRank}!`
        : `${winner.winnerName} wins!`
      : null;

    const countdown = isCountingDown ? {
        duration: currentNotification!.duration,
        start: currentNotification!.timestamp,
        message: currentNotification!.message,
    } : undefined;

    const cardsDealt = useMemo(
        () => (players.find(p => p.id === user?.id)?.hand.length ?? 0) > 0,
        [players, user?.id]
    );

    // Play one sound per card in seat-order, matching the deal animation timing.
    // 2 rounds × players.length cards, interleaved: seat 0 card 0, seat 1 card 0, seat 0 card 1, ...
    useEffect(() => {
        if (!cardsDealt) return;
        const numPlayers = players.length;
        const timers = Array.from({ length: 2 * numPlayers }, (_, i) =>
            setTimeout(() => playSound('single-card'), i * DEAL_INTERVAL_MS)
        );
        return () => timers.forEach(clearTimeout);
    }, [cardsDealt, players.length, playSound]);

    const slots = useMemo(() => Array.from({ length: MAX_SLOTS }, (_, i) => {
        const player = players[i];
        if (!player) return { type: 'empty' as const, slotIndex: i };
        return { type: 'player' as const, slotIndex: i, player };
    }), [players]);

    const slotElements = useMemo(() => slots.map(slot => {
        if (slot.type === 'empty') return null;
        const isCurrentUser = user?.id === slot.player.id;
        const stateClasses = clsx({ 'opacity-50': slot.player.isAway || slot.player.folded });
        const actionEntry = isCurrentUser || slot.player.isAllIn
            ? undefined
            : ACTION_MAP[getPlayerNotification(slot.player.id)?.message ?? ''];
        return (
            <div key={slot.player.id} className={clsx('min-w-0 flex flex-col items-center justify-center', { 'ml-auto': slot.player.isAI })}>
                <PlayerRow
                    player={slot.player}
                    isCurrentUser={isCurrentUser}
                    isDealer={slot.slotIndex === dealerButtonPosition}
                    className={stateClasses}
                    reverse={slot.player.isAI}
                    winningIds={winningIds}
                    cardsDealt={cardsDealt}
                    seatIndex={slot.slotIndex}
                />
                <div className='h-5 flex items-center justify-center'>
                    {actionEntry && (
                        <span className={clsx('text-[10px] font-medium px-1.5 py-0.5 rounded', actionEntry.badge)}>
                            {actionEntry.label}
                        </span>
                    )}
                </div>
            </div>
        );
    }), [slots, user?.id, dealerButtonPosition, winningIds, cardsDealt, getPlayerNotification]);

    const showGameHeader = !canJoin && !isWaitingForStart && !winnerMessage;

    return (
        <div
            data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
            className='relative flex flex-col flex-1 min-h-0 pt-12'
        >
            {/* Fixed header: player controls (active game) */}
            {showGameHeader && (
                <div className={clsx('fixed z-20 flex items-center justify-center h-12', isLandscape
                    ? 'top-0 left-[var(--aside-width)] right-[var(--aside-width)] max-w-[var(--max-width-content)]'
                    : 'top-[var(--chrome-height)] left-0 right-0'
                )}>
                    <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={onActionTaken} />
                    {isUserInGame && locked && (
                        <button
                            onClick={() => setLeaveAfterGame(p => !p)}
                            className={clsx(
                                'absolute right-2 text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors',
                                leaveAfterGame
                                    ? 'bg-red-900/40 border-red-500/50 text-red-300'
                                    : 'bg-white/5 border-white/15 text-white/40 hover:text-white/70 hover:border-white/30'
                            )}
                        >
                            {leaveAfterGame ? 'Leaving…' : 'Leave after game'}
                        </button>
                    )}
                </div>
            )}

            {/* Player list */}
            {(players.length > 0 || (!locked && canJoin)) && (
                <div className={clsx('flex mt-2 gap-2', isLandscape ? 'justify-evenly' : 'justify-between')}>
                    {!locked && canJoin && !isWaitingForStart && <PreJoinPlayerRow />}
                    {slotElements}
                </div>
            )}

            {/* Game area */}
            <div className='flex flex-1 min-h-0 items-center justify-center px-4 py-2'>
                <CommunalCards winningIds={winningIds} />
            </div>


            <PokerCenterOverlay
              canJoin={canJoin}
              onJoin={onJoin}
              onLeave={isWaitingForStart && isUserInGame ? leaveGame : undefined}
              countdown={countdown}
              timerPercent={timerPercentage}
              winnerMessage={winnerMessage}
            />

            {showStaleModal && <StaleGameModal onResetTriggered={onStaleReset} />}
        </div>
    );
}
