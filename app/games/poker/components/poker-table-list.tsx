'use client';

import clsx from 'clsx';
import { useMemo, useEffect, useState } from 'react';
import { usePlayers, useGameState, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import PokerCenterOverlay from './poker-center-overlay';
import PlayerControlsBar from './player-controls-bar';
import PlayerRow from './player-row';
import { StaleGameModal } from './stale-game-modal';
import Lobby from './lobby';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import PreJoinPlayerRow from './pre-join-player-row';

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
    spectators?: Array<{ userId: string; username: string }>;
}

export default function PokerTableList({
    showPlayerControls,
    onActionTaken,
    showStaleModal,
    onStaleReset,
    canJoin,
    onJoin,
    theme,
    spectators = [],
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
      }
    }, [currentNotification?.id]);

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
    const countdownPercent = useCountdownPercentage(countdown?.duration, countdown?.start);
    const headerBarPercent = countdown ? countdownPercent : timerPercentage;

    const cardsDealt = useMemo(
        () => (players.find(p => p.id === user?.id)?.hand.length ?? 0) > 0,
        [players, user?.id]
    );

    const slots = useMemo(() => Array.from({ length: MAX_SLOTS }, (_, i) => {
        const player = players[i];
        if (!player) return { type: 'empty' as const, slotIndex: i };
        return { type: 'player' as const, slotIndex: i, player };
    }), [players]);

    const lastVisibleSlotIndex = useMemo(
        () => slots.reduce<number>((last, slot) => slot.type === 'empty' ? last : slot.slotIndex, -1),
        [slots]
    );

    const slotElements = useMemo(() => slots.map(slot => {
        if (slot.type === 'empty') return null;
        const isCurrentUser = user?.id === slot.player.id;
        const stateClasses = clsx({ 'opacity-50': slot.player.isAway || slot.player.folded });
        const actionEntry = isCurrentUser || slot.player.isAllIn
            ? undefined
            : ACTION_MAP[getPlayerNotification(slot.player.id)?.message ?? ''];
        return (
            <div key={slot.player.id} className='min-w-0 flex flex-col items-center justify-center'>
                <PlayerRow
                    player={slot.player}
                    isCurrentUser={isCurrentUser}
                    isDealer={slot.slotIndex === dealerButtonPosition}
                    className={stateClasses}
                    reverse={slot.slotIndex === lastVisibleSlotIndex}
                    winningIds={winningIds}
                    cardsDealt={cardsDealt}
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
    }), [slots, user?.id, dealerButtonPosition, lastVisibleSlotIndex, winningIds, getPlayerNotification]);

    const showGameHeader = !!winnerMessage || (!canJoin && !isWaitingForStart);

    return (
        <div
            data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
            className='relative flex flex-col flex-1 min-h-0 pt-12'
        >
            {/* Fixed header: countdown (pre-game) or player controls (active game) */}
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
                {showGameHeader && (
                    <div className='flex-1 flex items-center justify-center'>
                        {winnerMessage
                            ? <span className='text-white text-sm font-semibold text-center px-4'>{winnerMessage}</span>
                            : !isWaitingForStart
                                ? <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={onActionTaken} />
                                : null
                        }
                    </div>
                )}
            </div>

            {/* Player list */}
            {(players.length > 0 || (!locked && canJoin)) && (
                <div className={clsx('flex flex-row mt-2 gap-2', isLandscape ? 'justify-evenly' : 'justify-between')}>
                    {!locked && canJoin && <PreJoinPlayerRow />}
                    {slotElements}
                </div>
            )}

            {/* Game area */}
            <div className='flex flex-1 min-h-0 items-center justify-center px-4 py-2'>
                <CommunalCards winningIds={winningIds} />
            </div>

            <div className='px-4 pb-2'>
                <Lobby spectators={spectators} />
            </div>

            <PokerCenterOverlay canJoin={canJoin} onJoin={onJoin} countdown={countdown} timerPercent={timerPercentage} />

            {showStaleModal && <StaleGameModal onResetTriggered={onStaleReset} />}
        </div>
    );
}
