'use client';

import { memo, useState, useEffect } from 'react';
import {
    ChevronDoubleUpIcon,
    CheckIcon,
    ChevronUpIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';
import clsx from 'clsx';
import { usePlayers, useGameState, usePokerActions, useProcessing } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useTimerActionSync } from '@/app/games/poker/lib/hooks/use-timer-action-sync';

type PokerAction = 'all_in' | 'check' | 'call' | 'fold';

interface PlayerControlsBarProps {
    showPlayerControls: boolean;
    onActionTaken: () => void;
}

function PlayerControlsBar({ showPlayerControls, onActionTaken }: PlayerControlsBarProps) {
    const { players } = usePlayers();
    const { currentBet, actionTimer, currentPlayerIndex, stage } = useGameState();
    const { placeBet, fold, setTurnTimerAction, clearTimerOptimistically, playSound } = usePokerActions();
    const { user } = useUser();
    const { isActionProcessing } = useProcessing();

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

    const betAmount =
        selectedAction === 'all_in' ? playerChipCount
        : selectedAction === 'call' ? Math.min(currentBet ?? 0, playerChipCount)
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
        } else {
            playSound('check');
            placeBet(0);
        }
    };

    const actions = [
        {
            id: 'all_in' as PokerAction,
            icon: ChevronDoubleUpIcon,
            label: 'All In',
            disabled: isActionProcessing || isPlayerAllIn || playerChipCount === 0,
            colorActive: 'bg-yellow-500/25 ring-yellow-400 text-yellow-300',
            colorInactive: 'bg-yellow-500/15 ring-yellow-500/30 text-yellow-300/70 hover:bg-yellow-500/25 hover:text-yellow-300',
        },
        {
            id: 'check' as PokerAction,
            icon: CheckIcon,
            label: 'Check',
            disabled: isActionProcessing || hasBetToCall,
            colorActive: 'bg-blue-500/25 ring-blue-400 text-blue-300',
            colorInactive: 'bg-blue-500/15 ring-blue-500/30 text-blue-300/70 hover:bg-blue-500/25 hover:text-blue-300',
        },
        {
            id: 'call' as PokerAction,
            icon: ChevronUpIcon,
            label: currentBet ? `Call ${currentBet}` : 'Call',
            disabled: isActionProcessing || canCheck,
            colorActive: 'bg-blue-500/25 ring-blue-400 text-blue-300',
            colorInactive: 'bg-blue-500/15 ring-blue-500/30 text-blue-300/70 hover:bg-blue-500/25 hover:text-blue-300',
        },
        {
            id: 'fold' as PokerAction,
            icon: XMarkIcon,
            label: 'Fold',
            disabled: isActionProcessing,
            colorActive: 'bg-red-500/25 ring-red-400 text-red-300',
            colorInactive: 'bg-red-500/15 ring-red-500/30 text-red-300/70 hover:bg-red-500/25 hover:text-red-300',
        },
    ] as const;

    const activeAction = actions.find(a => a.id === selectedAction) ?? actions[1];
    const ActiveIcon = activeAction.icon;

    const pillColor =
        selectedAction === 'fold' ? 'bg-red-500/25 ring-red-400 text-red-300'
        : selectedAction === 'all_in' ? 'bg-yellow-500/25 ring-yellow-400 text-yellow-300'
        : 'bg-blue-500/25 ring-blue-400 text-blue-300';

    if (!showPlayerControls) return null;

    return (
        <div className='h-12 flex items-center w-full gap-2 px-2 py-1'>

            {/* Icon buttons */}
            <div className='flex items-center gap-1.5 shrink-0'>
                {actions.map(({ id, icon: Icon, disabled, colorActive, colorInactive }) => (
                    <button
                        key={id}
                        onClick={() => setSelectedAction(id)}
                        disabled={disabled}
                        style={{
                            transform: disabled
                                ? 'scale(0) rotate(-360deg)'
                                : 'scale(1) rotate(0deg)',
                        }}
                        className={clsx(
                            'rounded-full flex items-center justify-center transition-all duration-300 shrink-0',
                            disabled
                                ? 'w-0 h-0 opacity-0'
                                : clsx(
                                    'ring-1',
                                    selectedAction === id
                                        ? clsx('w-12 h-12', colorActive)
                                        : clsx('w-9 h-9', colorInactive),
                                ),
                        )}
                    >
                        <Icon className='size-5' />
                    </button>
                ))}
            </div>

            {/* Pill — always expanded, click to submit */}
            <button
                onClick={handleGo}
                disabled={isActionProcessing}
                className={clsx(
                    'h-10 rounded-full flex items-center pl-2.5 pr-4 ring-1 transition-all duration-300 disabled:opacity-30',
                    pillColor,
                )}
            >
                <ActiveIcon className='size-5 shrink-0 transition-all duration-300' />
                <span className='overflow-hidden whitespace-nowrap text-sm font-medium transition-all duration-300 max-w-xs ml-2 opacity-100'>
                    {activeAction.label}
                </span>
            </button>

        </div>
    );
}

export default memo(PlayerControlsBar);
