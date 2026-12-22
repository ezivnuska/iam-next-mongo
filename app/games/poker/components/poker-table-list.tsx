'use client';

import { useMemo, useEffect, useState } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import Hand from './player-hand';
import Pot from './pot';
import PlayerControlsBar from './player-controls-bar';
import PlayerRow from './player-row';
import { StaleGameModal } from './stale-game-modal';
import GameCenterDisplay from './game-center-display';
import WinnerOverlay from './winner-overlay';
import CountdownDisplay from './countdown-display';
import type { WinnerCards } from './winner-overlay';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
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
}: PokerTableListProps) {
    const { players } = usePlayers();
    const { stage, locked, currentPlayerIndex, dealerButtonPosition, winner, communalCards, actionTimer } = useGameState();
    const { currentNotification } = useNotifications();

    const winnerCards = useMemo(() => {
        if (!winner || winner.isTie || communalCards.length === 0) return undefined;
        const winnerPlayer = players.find(p => p.id === winner.winnerId);
        if (!winnerPlayer || winnerPlayer.hand.length === 0) return undefined;
        const bestHand = evaluateHand([...winnerPlayer.hand, ...communalCards]);
        const winningIds = new Set(bestHand.cards.map(c => `${c.type}-${c.suit}`));
        return { communal: communalCards, hole: winnerPlayer.hand, winningIds };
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

    const winnerMessage = winner && winnerNotificationSeen
      ? winner.handRank
        ? `${winner.winnerName} wins with ${winner.handRank}!`
        : `${winner.winnerName} wins!`
      : null;

    const countdownMessage = isCountingDown ? currentNotification!.message : null;
    const countdownDuration = isCountingDown ? currentNotification!.duration : undefined;
    const countdownStart = isCountingDown ? currentNotification!.timestamp : undefined;

    const blindPostingPlayerId = currentNotification?.metadata?.notificationType === 'blind_posted'
      ? currentNotification.metadata.playerId
      : undefined;

    const slots = Array.from({ length: MAX_SLOTS }, (_, i) => {
        const player = players[i];
        if (!player) return { type: 'empty' as const, slotIndex: i };
        return { type: 'player' as const, slotIndex: i, player };
    });

    const hasHumanPlayers = players.some(p => !p.isAI);

    const currentUserPlayer = user ? players.find(p => p.id === user.id) : undefined;
    const winnerPlayer = winner ? players.find(p => p.id === winner.winnerId) : undefined;
    const showUserHand = !!currentUserPlayer && currentUserPlayer.hand.length > 0 && !currentUserPlayer.folded;
    const showWinnerHand = !!winnerPlayer && winnerPlayer.hand.length > 0 && winnerPlayer.id !== user?.id;

    const renderSlots = (vertical: boolean) => slots.map(slot => {
        if (slot.type === 'empty') return null;
        if (slot.player.isAI && !locked && !hasHumanPlayers) return null;
        const isCurrentUser = user?.id === slot.player.id;
        const actionLabel = isCurrentUser || slot.player.isAllIn
            ? undefined
            : getPlayerNotification(slot.player.id)?.message;
        return (
            <div key={slot.player.id} className='flex flex-col items-center'>
                <PlayerRow
                    player={slot.player}
                    index={slot.slotIndex}
                    currentPlayerIndex={currentPlayerIndex}
                    isCurrentUser={isCurrentUser}
                    isDealer={slot.slotIndex === dealerButtonPosition}
                    isPendingLeave={false}
                    isBlindPosting={blindPostingPlayerId === slot.player.id}
                    vertical={vertical}
                />
                <div className='h-5 flex items-center justify-center'>
                    {actionLabel && (
                        <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${ACTION_BADGE[actionLabel] ?? 'bg-white/10 text-white/50'}`}>
                            {actionLabel}
                        </span>
                    )}
                </div>
            </div>
        );
    });

    return (
        <div
            data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
            className='relative flex flex-col flex-1 min-h-0'
        >
            {/* Player list */}
            {(hasHumanPlayers || locked) && players.length > 0 && (
                <div className='flex flex-row items-center gap-2 flex-none mx-2 mt-2'>
                    <div className='relative flex-1 min-w-0'>
                        <div className='flex flex-row overflow-x-auto overflow-y-hidden rounded-lg gap-2 p-0.5'>
                            {renderSlots(true)}
                        </div>
                        {timerPercentage > 0 && (
                            <div
                                className='absolute bottom-0 left-0 h-0.5 bg-yellow-400 transition-all duration-100'
                                style={{ width: `${timerPercentage}%` }}
                            />
                        )}
                    </div>
                    {!locked && onLeave && (
                        <button
                            onClick={onLeave}
                            className='shrink-0 text-xs text-white/50 hover:text-white transition-colors px-2 py-1'
                        >
                            Leave
                        </button>
                    )}
                </div>
            )}

            {/* Game area */}
            <div className='relative flex flex-1 min-h-0 flex-col gap-4 px-4 py-4'>
                <WinnerOverlay message={winnerMessage} winnerCards={winnerCards} />
                <GameCenterDisplay canJoin={canJoin && !winnerMessage} onJoin={onJoin} />

                {isLandscape ? (
                    /* Landscape: three columns */
                    <>
                        {isCountingDown && (
                            <div className='absolute inset-0 z-10 flex items-center justify-center'>
                                <CountdownDisplay message={countdownMessage} duration={countdownDuration} start={countdownStart} />
                            </div>
                        )}
                        <div className='flex flex-row flex-1 min-h-0 gap-4'>
                            {/* Col 1 (fixed): user hand + pot */}
                            <div className='w-24 flex flex-col items-center gap-4'>
                                {showUserHand && <div className='shrink-0'><Hand cards={currentUserPlayer!.hand} hidden={false} /></div>}
                                <div className='flex-1 flex items-center justify-center min-h-0'><Pot /></div>
                            </div>
                            {/* Col 2 (expand): controls + communal cards */}
                            <div className='flex-1 flex flex-col min-h-0'>
                                {!canJoin && (
                                    <div className='shrink-0'>
                                        <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} compact />
                                    </div>
                                )}
                                {!winner && (
                                    <div className='flex-1 flex items-center justify-center min-h-0'>
                                        <CommunalCards />
                                    </div>
                                )}
                            </div>
                            {/* Col 3 (fixed): winner hand */}
                            <div className='w-24 flex flex-col items-center justify-center'>
                                {showWinnerHand && <Hand cards={winnerPlayer!.hand} hidden={false} />}
                            </div>
                        </div>
                    </>
                ) : (
                    /* Portrait: top row + controls strip + communal cards */
                    <>
                        {/* Top row: user hand | pot or countdown | winner hand */}
                        <div className='flex flex-row w-full items-center'>
                            <div className='w-20 flex items-center justify-center'>
                                {showUserHand && <Hand cards={currentUserPlayer!.hand} hidden={false} />}
                            </div>
                            <div className='flex-1 flex items-center justify-center'>
                                {isCountingDown
                                    ? <CountdownDisplay message={countdownMessage} duration={countdownDuration} start={countdownStart} />
                                    : <Pot />
                                }
                            </div>
                            <div className='w-20 flex items-center justify-center'>
                                {showWinnerHand && <Hand cards={winnerPlayer!.hand} hidden={false} />}
                            </div>
                        </div>
                        {/* Controls strip */}
                        <div className='w-full flex items-center justify-center shrink-0'>
                            {!canJoin && (
                                <PlayerControlsBar showPlayerControls={showPlayerControls} onActionTaken={handleActionTaken} />
                            )}
                        </div>
                        {/* Communal cards */}
                        {!winner && (
                            <div className='flex justify-center w-full'>
                                <CommunalCards />
                            </div>
                        )}
                    </>
                )}
            </div>

            {showStaleModal && <StaleGameModal onResetTriggered={handleStaleReset} />}
        </div>
    );
}
