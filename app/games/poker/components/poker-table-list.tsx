'use client';

import clsx from 'clsx';
import { useMemo, useEffect, useState } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import Pot from './pot';
import PlayerControlsBar from './player-controls-bar';
import PlayerRow from './player-row';
import { StaleGameModal } from './stale-game-modal';
import GameCenterDisplay from './game-center-display';
import Lobby from './lobby';
import CountdownDisplay from './countdown-display';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';

const ACTION_LABELS: Partial<Record<string, string>> = {
  player_bet: 'Bet',
  player_raise: 'Raised',
  player_call: 'Called',
  player_check: 'Checked',
  player_fold: 'Folded',
  player_all_in: 'All-In',
};

const ACTION_BADGE: Record<string, string> = {
  'Bet':     'bg-orange-500/20 text-orange-300',
  'Raised':  'bg-orange-500/20 text-orange-300',
  'Called':  'bg-blue-500/20 text-blue-300',
  'Checked': 'bg-green-500/20 text-green-300',
  'Folded':  'bg-red-500/20 text-red-400',
  'All-In':  'bg-red-500/20 text-red-300',
};

const MAX_SLOTS = 5;

interface PokerTableListProps {
    showPlayerControls: boolean;
    handleActionTaken: () => void;
    showStaleModal: boolean;
    handleStaleReset: () => void;
    canJoin: boolean;
    onJoin: () => void;
    onLeave?: () => void;
    theme?: 'default' | 'neumorph';
    spectators?: Array<{ userId: string; username: string }>;
}

export default function PokerTableList({
    showPlayerControls,
    handleActionTaken,
    showStaleModal,
    handleStaleReset,
    canJoin,
    onJoin,
    onLeave,
    theme,
    spectators = [],
}: PokerTableListProps) {
    const { players } = usePlayers();
    const { locked, currentPlayerIndex, dealerButtonPosition, winner, communalCards, actionTimer } = useGameState();
    const { startGame } = usePokerActions();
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
    const timerPercentage = useActionTimerPercentage(actionTimer, user?.id);
    const isLandscape = useScreenOrientation() === 'landscape';
    const { showPlayerNotification, getPlayerNotification } = usePlayerNotifications();

    // Bridge: sync action/blind notifications to per-player state
    useEffect(() => {
        if (!currentNotification) return;
        const { type, metadata } = currentNotification;
        if (metadata?.playerId) {
            let label: string | undefined;
            if (type === 'action') {
                label = ACTION_LABELS[metadata.notificationType];
            }
            if (label) {
                showPlayerNotification({ playerId: metadata.playerId, message: label, timestamp: Date.now() });
            }
        }
    }, [currentNotification?.id, showPlayerNotification]);

    const isCountingDown = !winner && !locked && (
      currentNotification?.metadata?.notificationType === 'game_starting' ||
      currentNotification?.metadata?.notificationType === 'waiting_for_humans'
    );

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
      }
    }, [currentNotification?.id]);

    // Track that a winner was seen so the Play Again button can appear after game reset
    // even if the waiting_for_start notification hasn't yet reached currentNotification.
    const [hadWinner, setHadWinner] = useState(false);
    useEffect(() => {
      if (winnerNotificationSeen) setHadWinner(true);
    }, [winnerNotificationSeen]);
    useEffect(() => {
      // Clear when a new game begins locking (locked=true, no winner = new round starting)
      if (locked && !winner) setHadWinner(false);
    }, [locked, winner]);

    const isWaitingForStart = !winner && !locked && !isCountingDown && (
      currentNotification?.metadata?.notificationType === 'waiting_for_start' ||
      hadWinner
    );

    const winnerMessage = winner && winnerNotificationSeen
      ? winner.handRank
        ? `${winner.winnerName} wins with ${winner.handRank}!`
        : `${winner.winnerName} wins!`
      : null;

    const countdownMessage = isCountingDown ? currentNotification!.message : null;
    const countdownDuration = isCountingDown ? currentNotification!.duration : undefined;
    const countdownStart = isCountingDown ? currentNotification!.timestamp : undefined;
    const countdownPercent = useCountdownPercentage(countdownDuration, countdownStart);
    const headerBarPercent = isCountingDown ? countdownPercent : timerPercentage;

    const blindPostingPlayerId = currentNotification?.metadata?.notificationType === 'blind_posted'
      ? currentNotification.metadata.playerId
      : undefined;

    const slots = Array.from({ length: MAX_SLOTS }, (_, i) => {
        const player = players[i];
        if (!player) return { type: 'empty' as const, slotIndex: i };
        return { type: 'player' as const, slotIndex: i, player };
    });

    const hasHumanPlayers = players.some(p => !p.isAI);

    const lastVisibleSlotIndex = slots.reduce<number>((last, slot) => {
        if (slot.type === 'empty') return last;
        if (slot.player.isAI && !locked && !hasHumanPlayers) return last;
        return slot.slotIndex;
    }, -1);

    const renderSlots = () => slots.map(slot => {
        if (slot.type === 'empty') return null;
        if (slot.player.isAI && !locked && !hasHumanPlayers) return null;
        const isCurrentUser = user?.id === slot.player.id;
        const isCurrentPlayer = slot.slotIndex === currentPlayerIndex;
        const isWinner = slot.player.id === winner?.winnerId;
        const isActive = isCurrentPlayer && !slot.player.folded;
        const isBlindPosting = blindPostingPlayerId === slot.player.id;
        const stateClasses = clsx({
            'opacity-50': slot.player.isAway || slot.player.folded,
            'nm-active bg-black/30 shadow-[0_0_16px_rgba(74,222,128,0.65)] ring-1 ring-green-400': isActive && !isWinner,
            'nm-blind bg-green-900 ring-1 ring-blue-300': !isActive && !isWinner && isBlindPosting,
            'bg-green-900 ring-1 ring-white/15': !isActive && !isWinner && !isBlindPosting,
            'nm-winner ring-2 ring-yellow-400': isWinner,
        });
        const actionLabel = isCurrentUser || slot.player.isAllIn
            ? undefined
            : getPlayerNotification(slot.player.id)?.message;
        return (
            <div key={slot.player.id} className='min-w-0 flex flex-col items-center justify-center border border-white'>
                <PlayerRow
                    player={slot.player}
                    isCurrentUser={isCurrentUser}
                    isDealer={slot.slotIndex === dealerButtonPosition}
                    className={stateClasses}
                    reverse={slot.slotIndex === lastVisibleSlotIndex}
                    winningIds={winningIds}
                />
                <div className='h-5 flex items-center justify-center'>
                    {actionLabel && (
                        <span className={clsx('text-[10px] font-medium px-1.5 py-0.5 rounded', ACTION_BADGE[actionLabel] ?? 'bg-white/10 text-white/50')}>
                            {actionLabel}
                        </span>
                    )}
                </div>
            </div>
        );
    });

    const showGameHeader = isCountingDown || isWaitingForStart || !canJoin || !!winnerMessage;

    return (
        <div
            data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
            className={clsx('relative flex flex-col flex-1 min-h-0', { 'pt-12': showGameHeader })}
        >
            {/* Fixed header: countdown (pre-game) or player controls (active game) */}
            {showGameHeader && (
                <div className={`fixed z-20 flex items-center h-12 ${
                    isLandscape
                        ? 'top-0 left-[var(--aside-width)] right-[var(--aside-width)] max-w-[var(--max-width-content)]'
                        : 'top-[var(--chrome-height)] left-0 right-0'
                }`}>
                    {headerBarPercent > 0 && (
                        <div
                            className='absolute top-0 left-0 h-0.5 bg-yellow-400 transition-all duration-100'
                            style={{ width: `${headerBarPercent}%` }}
                        />
                    )}
                    <div className='flex-1 flex items-center justify-center'>
                        {winnerMessage
                            ? <span className='text-white text-sm font-semibold text-center px-4'>{winnerMessage}</span>
                            : isCountingDown
                                ? <CountdownDisplay message={countdownMessage} />
                                : !isWaitingForStart
                                    ? <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
                                    : null
                        }
                    </div>
                    <div className='flex items-center shrink-0 gap-1'>
                        {isWaitingForStart && !canJoin && (
                            <button
                                onClick={startGame}
                                className='px-3 py-1 rounded-full bg-green-500 hover:bg-green-400 active:bg-green-600 text-white text-xs font-semibold transition-colors'
                            >
                                New Game
                            </button>
                        )}
                        {!locked && onLeave && (
                            <button
                                onClick={onLeave}
                                className='text-xs text-white/50 hover:text-white transition-colors px-2 py-1'
                            >
                                Leave
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Player list */}
            {(hasHumanPlayers || locked) && players.length > 0 && (
                <div className={clsx('flex flex-row mt-2 rounded-lg gap-2 p-0.5 border border-dashed border-white', isLandscape ? 'justify-evenly' : 'justify-between')}>
                    {renderSlots()}
                </div>
            )}

            {/* Game area */}
            <div className='relative flex flex-1 min-h-0 flex-col gap-4 px-4 py-2'>
                <GameCenterDisplay canJoin={canJoin && !winnerMessage} onJoin={onJoin} />

                {isLandscape ? (
                    /* Landscape: two columns */
                    <div className='flex flex-row flex-1 min-h-0 gap-4'>
                        {/* Col 1 (fixed): pot */}
                        <div className='w-24 flex items-center justify-center'>
                            <Pot />
                        </div>
                        {/* Col 2 (expand): communal cards */}
                        <div className='flex-1 flex items-center justify-center min-h-0'>
                            <CommunalCards winningIds={winningIds} />
                        </div>
                    </div>
                ) : (
                    /* Portrait: stacked, vertically centered */
                    <div className='flex flex-1 flex-col items-center justify-center gap-4'>
                        <Pot />
                        <CommunalCards winningIds={winningIds} />
                    </div>
                )}
            </div>

            {spectators.length > 0 && (
                <div className='px-4 pb-2'>
                    <Lobby spectators={spectators} />
                </div>
            )}

            {showStaleModal && <StaleGameModal onResetTriggered={handleStaleReset} />}
        </div>
    );
}
