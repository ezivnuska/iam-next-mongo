'use client';

import clsx from 'clsx';
import { useMemo, useEffect, useState } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import PokerCenterOverlay from './poker-center-overlay';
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
    const { locked, dealerButtonPosition, winner, communalCards, actionTimer, leaveAfterRound, currentPlayerIndex } = useGameState();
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
    const { playSound } = usePokerActions();

    const timerPercentage = useActionTimerPercentage(actionTimer, user?.id);
    const isLandscape = useScreenOrientation() === 'landscape';
    const { showPlayerNotification, getPlayerNotification } = usePlayerNotifications();

    // Bridge: sync action notifications to per-player state (stores event key for ACTION_MAP lookup)
    useEffect(() => {
        if (!currentNotification) return;
        const { type, metadata } = currentNotification;
        if (type === 'action' && metadata?.playerId) {
            if (ACTION_MAP[metadata.notificationType]) {
                showPlayerNotification({ playerId: metadata.playerId, message: metadata.notificationType, timestamp: Date.now() });
            } else if (process.env.NODE_ENV !== 'production') {
                console.warn('[Poker] Unknown action notification type:', metadata.notificationType);
            }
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

    // Keep winner message alive through the game_starting countdown — server clears `winner`
    // before the countdown finishes, so we pin the text until hadWinner resets (new round locked).
    const [winnerMessage, setWinnerMessage] = useState<string | null>(null);
    useEffect(() => {
      if (leaveAfterRound) { setWinnerMessage(null); return; }
      if (locked && !winner) {
        const t = setTimeout(() => setWinnerMessage(null), 300);
        return () => clearTimeout(t);
      }
      if (winner && winnerNotificationSeen) {
        setWinnerMessage(winner.handRank
          ? `${winner.winnerName} wins with ${winner.handRank}!`
          : `${winner.winnerName} wins!`
        );
      }
    }, [winner, winnerNotificationSeen, leaveAfterRound, locked]);

    useEffect(() => {
      if (!winnerMessage) return;
      const t = setTimeout(() => setWinnerMessage(null), 3000);
      return () => clearTimeout(t);
    }, [winnerMessage]);

    const [blindMessage, setBlindMessage] = useState<string | null>(null);
    useEffect(() => {
      if (currentNotification?.metadata?.notificationType !== 'blind_posted') return;
      const { blindType, chipAmount } = currentNotification.metadata;
      const label = blindType === 'small' ? 'Small blind' : 'Big blind';
      setBlindMessage(chipAmount != null ? `${label}: $${chipAmount}` : label);
    }, [currentNotification?.id]);
    useEffect(() => {
      if (!blindMessage) return;
      const t = setTimeout(() => setBlindMessage(null), 2000);
      return () => clearTimeout(t);
    }, [blindMessage]);

    const pillMessage = winnerMessage ?? blindMessage;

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
        const hasActiveTurn = locked && currentPlayerIndex >= 0 && currentPlayerIndex < players.length;
        const isCurrentTurn = locked && currentPlayerIndex === slot.slotIndex;
        const slotScale = isCurrentTurn ? 1.15 : hasActiveTurn ? 0.85 : 1.0;
        // Visual order: humans left-to-right, AI always on the right (ml-auto).
        // Derive left/center/right origin from visual rank among non-AI slots.
        const humanSlots = slots.filter(s => s.type === 'player' && !s.player.isAI);
        const humanRank = humanSlots.findIndex(s => s.type === 'player' && s.player.id === slot.player.id);
        const slotOrigin = slot.player.isAI
            ? 'right top'
            : humanRank === 0 ? 'left top'
            : humanRank === humanSlots.length - 1 ? 'right top'
            : 'center top';
        return (
            <div
                key={slot.player.id}
                className={clsx('w-[30%] min-w-0 flex flex-col items-center justify-start transition-transform duration-300', { 'ml-auto': slot.player.isAI })}
                style={{ transform: `scale(${slotScale})`, transformOrigin: slotOrigin }}
            >
                <PlayerRow
                    player={slot.player}
                    isCurrentUser={isCurrentUser}
                    isDealer={slot.slotIndex === dealerButtonPosition}
                    className={stateClasses}
                    reverse={slot.player.isAI || (players.length === 5 && slot.slotIndex === 4)}
                    winningIds={winningIds}
                    cardsDealt={cardsDealt}
                    seatIndex={slot.slotIndex}
                    showResult={!!winnerMessage}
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
    }), [slots, user?.id, dealerButtonPosition, winningIds, cardsDealt, getPlayerNotification, winnerMessage, locked, currentPlayerIndex, players.length]);

    return (
        <div
            data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
            className='relative flex flex-col flex-1 min-h-0'
        >
            {/* Player list */}
            {(players.length > 0 || (!locked && canJoin)) && (
                <div className={clsx('flex items-start mt-2 gap-2', isLandscape ? 'justify-evenly' : 'justify-between')}>
                    {!locked && canJoin && !isWaitingForStart && <PreJoinPlayerRow />}
                    {slotElements}
                </div>
            )}

            {/* Game area */}
            <div className='flex flex-1 min-h-0 items-end justify-center px-0 pb-4'>
                <CommunalCards winningIds={winningIds} showWinnerCards={!!winnerMessage} />
            </div>


            <PokerCenterOverlay
              winnerMessage={pillMessage}
              showPlayerControls={showPlayerControls}
              isWaitingForStart={isWaitingForStart}
              onActionTaken={onActionTaken}
            />

            {showStaleModal && <StaleGameModal onResetTriggered={onStaleReset} />}
        </div>
    );
}
