'use client';

import { memo, useState, useEffect, useCallback, useMemo } from 'react';
import {
    ChevronDoubleUpIcon,
    CheckIcon,
    ChevronUpIcon,
    ArrowUpIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';
import clsx from 'clsx';
import { usePlayers, useGameState, usePokerActions, useProcessing, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { useTimerActionSync } from '@/app/games/poker/lib/hooks/use-timer-action-sync';
import { POKER_GAME_CONFIG } from '@/app/games/poker/lib/config/poker-constants';
import Pot from './pot';
import TimerRing from './timer-ring';
import MessagePill from './message-pill';
import GuestUsernameModal from './guest-username-modal';
import { createGuestUser, saveGuestCredentials } from '@/app/games/poker/lib/utils/guest-utils';

type PokerAction = 'all_in' | 'check' | 'call' | 'bet' | 'fold';

interface PlayerControlsBarProps {
    enabled: boolean;
    onActionTaken: () => void;
    message?: string;
    potEnabled?: boolean;
}

function PlayerControlsBar({ enabled, onActionTaken, message, potEnabled = true }: PlayerControlsBarProps) {
    const { players } = usePlayers();
    const { currentBet, actionTimer, currentPlayerIndex, stage, locked } = useGameState();
    const { placeBet, fold, setTurnTimerAction, clearTimerOptimistically, playSound, joinGame } = usePokerActions();
    const { user, setUser } = useUser();
    const { isActionProcessing } = useProcessing();
    const { gameId } = useViewers();
    const { isConnected, isRegistered } = useSocket();

    const isUserInGame = players.some(p => p.id === user?.id);
    const socketReady = user ? isRegistered : isConnected;
    const canJoin = !isUserInGame && !!gameId && players.length < 5 && socketReady && !locked;

    const [showGuestModal, setShowGuestModal] = useState(false);

    const handleJoin = useCallback(() => {
        if (!gameId) return;
        if (!user) { setShowGuestModal(true); return; }
        if (user.isGuest) joinGame(gameId, user.username);
        else joinGame(gameId);
    }, [gameId, user, joinGame]);

    const handleGuestSubmit = useCallback(async (username: string) => {
        if (!gameId) return;
        const guestUser = createGuestUser();
        guestUser.username = username;
        saveGuestCredentials(guestUser.id, username);
        setUser(guestUser);
        await new Promise(resolve => setTimeout(resolve, 100));
        joinGame(gameId, username);
        setShowGuestModal(false);
    }, [gameId, setUser, joinGame]);

    const hasBetToCall = currentBet !== undefined && currentBet > 0;
    const canCheck = currentBet === undefined || currentBet === 0;

    const isMyTurn = user && players[currentPlayerIndex]?.id === user.id;
    const currentPlayer = isMyTurn ? players[currentPlayerIndex] : null;
    const playerChipCount = currentPlayer?.chipCount ?? 0;
    const isPlayerAllIn = currentPlayer?.isAllIn ?? false;

    const [selectedAction, setSelectedAction] = useState<PokerAction>(canCheck ? 'check' : 'call');
    const [timerActive, setTimerActive] = useState(false);

    useEffect(() => {
        if (!timerActive) {
            setSelectedAction(canCheck ? 'check' : 'call');
        }
    }, [canCheck, hasBetToCall, timerActive, stage]);

    useEffect(() => {
        setTimerActive(!!(actionTimer && actionTimer.targetPlayerId === user?.id));
    }, [actionTimer, user?.id]);

    const betRaiseAmount = hasBetToCall
        ? Math.min((currentBet ?? 0) * 2, playerChipCount)
        : Math.min(POKER_GAME_CONFIG.BIG_BLIND, playerChipCount);

    const betAmount =
        selectedAction === 'all_in' ? playerChipCount
        : selectedAction === 'call' ? Math.min(currentBet ?? 0, playerChipCount)
        : selectedAction === 'bet' ? betRaiseAmount
        : 0;

    useTimerActionSync({
        timerActive,
        selectedAction,
        betAmount,
        currentBet: currentBet ?? 0,
        hasBetToCall,
        setTurnTimerAction,
    });

    const handleGo = () => {
        onActionTaken();
        clearTimerOptimistically();
        if (selectedAction === 'fold') {
            playSound('fold');
            fold();
        } else if (selectedAction === 'all_in') {
            playSound('raise');
            placeBet(playerChipCount);
        } else if (selectedAction === 'call') {
            playSound('call');
            placeBet(Math.min(currentBet ?? 0, playerChipCount));
        } else if (selectedAction === 'bet') {
            playSound('raise');
            placeBet(betRaiseAmount);
        } else {
            playSound('check');
            placeBet(0);
        }
    };

    const actions = useMemo(() => [
        {
            id: 'all_in' as PokerAction,
            icon: ChevronDoubleUpIcon,
            label: 'All In',
            disabled: !enabled || isActionProcessing || isPlayerAllIn || playerChipCount === 0,
            colorActive: 'bg-yellow-500/25 ring-yellow-400 text-yellow-300',
            colorInactive: 'bg-yellow-500/15 ring-yellow-500/30 text-yellow-300/70 hover:bg-yellow-500/25 hover:text-yellow-300',
        },
        {
            id: 'check' as PokerAction,
            icon: CheckIcon,
            label: 'Check',
            disabled: !enabled || isActionProcessing || hasBetToCall,
            colorActive: 'bg-blue-500/25 ring-blue-400 text-blue-300',
            colorInactive: 'bg-blue-500/15 ring-blue-500/30 text-blue-300/70 hover:bg-blue-500/25 hover:text-blue-300',
        },
        {
            id: 'call' as PokerAction,
            icon: ChevronUpIcon,
            label: currentBet ? `Call ${currentBet}` : 'Call',
            disabled: !enabled || isActionProcessing || canCheck,
            colorActive: 'bg-blue-500/25 ring-blue-400 text-blue-300',
            colorInactive: 'bg-blue-500/15 ring-blue-500/30 text-blue-300/70 hover:bg-blue-500/25 hover:text-blue-300',
        },
        {
            id: 'bet' as PokerAction,
            icon: ArrowUpIcon,
            label: hasBetToCall ? `Raise ${betRaiseAmount}` : `Bet ${betRaiseAmount}`,
            disabled: !enabled || isActionProcessing || isPlayerAllIn || playerChipCount === 0,
            colorActive: 'bg-orange-500/25 ring-orange-400 text-orange-300',
            colorInactive: 'bg-orange-500/20 ring-orange-400/50 text-orange-300 hover:bg-orange-500/30 hover:text-orange-200',
        },
        {
            id: 'fold' as PokerAction,
            icon: XMarkIcon,
            label: 'Fold',
            disabled: !enabled || isActionProcessing,
            colorActive: 'bg-red-500/25 ring-red-400 text-red-300',
            colorInactive: 'bg-red-500/15 ring-red-500/30 text-red-300/70 hover:bg-red-500/25 hover:text-red-300',
        },
    ] as const, [enabled, isActionProcessing, hasBetToCall, canCheck, currentBet, betRaiseAmount, playerChipCount, isPlayerAllIn]);

    return (
        <div className='flex flex-col items-center justify-center w-full px-2 py-1 gap-1'>

            <div className='flex items-center justify-center gap-3'>
                {/* Expandable action pills */}
                <div className='flex items-center'>
                    {actions.map(({ id, icon: Icon, label, disabled, colorActive, colorInactive }) => {
                        const isSelected = selectedAction === id;
                        return (
                            <button
                                key={id}
                                onClick={() => isSelected ? handleGo() : setSelectedAction(id)}
                                disabled={disabled}
                                style={{
                                    transform: disabled ? 'scale(0)' : 'scale(1)',
                                }}
                                className={clsx(
                                    'rounded-full flex items-center justify-center transition-all duration-300 shrink-0',
                                    disabled
                                        ? 'w-0 h-0 opacity-0 mx-0'
                                        : clsx(
                                            'ring-1 mx-1.5',
                                            isSelected
                                                ? clsx('h-10 pl-2.5 pr-3', colorActive)
                                                : clsx('w-9 h-9', colorInactive),
                                        ),
                                )}
                            >
                                <Icon className='size-5 shrink-0' />
                                <span className={clsx(
                                    'overflow-hidden whitespace-nowrap text-sm font-medium transition-all duration-300',
                                    isSelected ? 'max-w-xs ml-2 opacity-100' : 'max-w-0 opacity-0',
                                )}>
                                    {label}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div
                    style={{ transform: potEnabled ? 'scale(1)' : 'scale(0)' }}
                    className={clsx(
                        'transition-all duration-300 shrink-0',
                        !potEnabled && 'w-0 h-0 overflow-hidden',
                    )}
                >
                    {canJoin ? (
                        <TimerRing onClick={handleJoin}>
                            <span className='text-white text-sm font-semibold'>Play</span>
                        </TimerRing>
                    ) : (
                        <Pot />
                    )}
                </div>
                <MessagePill message={message} />
            </div>

            <GuestUsernameModal
                isOpen={showGuestModal}
                onClose={() => setShowGuestModal(false)}
                onSubmit={handleGuestSubmit}
                isGameLocked={locked}
            />
        </div>
    );
}

export default memo(PlayerControlsBar);
