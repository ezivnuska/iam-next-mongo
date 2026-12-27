'use client';

import { memo, useState, useEffect } from 'react';
import {
    ChevronDoubleUpIcon,
    CheckIcon,
    ChevronUpIcon,
    ArrowUpIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';
import clsx from 'clsx';
import { usePlayers, useGameState, usePokerActions, useProcessing } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useTimerActionSync } from '@/app/games/poker/lib/hooks/use-timer-action-sync';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { POKER_GAME_CONFIG } from '@/app/games/poker/lib/config/poker-constants';
import Pot from './pot';

type PokerAction = 'all_in' | 'check' | 'call' | 'bet' | 'fold';

interface PlayerControlsBarProps {
    enabled: boolean;
    onActionTaken: () => void;
}

function PlayerControlsBar({ enabled, onActionTaken }: PlayerControlsBarProps) {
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
    const [betMultiplier, setBetMultiplier] = useState(1);
    const timerPercent = useActionTimerPercentage(actionTimer, user?.id);

    useEffect(() => {
        if (!timerActive) {
            setSelectedAction(canCheck ? 'check' : 'call');
            setBetMultiplier(1);
        }
    }, [canCheck, hasBetToCall, timerActive, stage]);

    // Reset multiplier whenever the betting context shifts (new stage, bet placed, etc.)
    useEffect(() => { setBetMultiplier(1); }, [hasBetToCall, stage]);

    useEffect(() => {
        setTimerActive(!!(actionTimer && actionTimer.targetPlayerId === user?.id));
    }, [actionTimer, user?.id]);

    const betRaiseAmount = hasBetToCall
        ? Math.min((currentBet ?? 0) * (betMultiplier + 1), playerChipCount)
        : Math.min(POKER_GAME_CONFIG.BIG_BLIND * betMultiplier, playerChipCount);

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

    const actions = [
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
    ] as const;

    const activeAction = actions.find(a => a.id === selectedAction) ?? actions[1];
    const ActiveIcon = activeAction.icon;

    const pillColor =
        selectedAction === 'fold' ? 'bg-red-500/25 ring-red-400 text-red-300'
        : selectedAction === 'all_in' ? 'bg-yellow-500/25 ring-yellow-400 text-yellow-300'
        : selectedAction === 'bet' ? 'bg-orange-500/25 ring-orange-400 text-orange-300'
        : 'bg-blue-500/25 ring-blue-400 text-blue-300';

    return (
        <div className='h-12 flex items-center justify-center w-full px-2 py-1'>

            {/* Icon buttons */}
            <div className='flex items-center shrink-0'>
                {actions.map(({ id, icon: Icon, disabled, colorActive, colorInactive }) => (
                    <button
                        key={id}
                        onClick={() => {
                            if (id === 'bet' && selectedAction === 'bet') {
                                setBetMultiplier(m => {
                                    const nextM = m + 1;
                                    const nextAmount = hasBetToCall
                                        ? (currentBet ?? 0) * (nextM + 1)
                                        : POKER_GAME_CONFIG.BIG_BLIND * nextM;
                                    return nextAmount >= playerChipCount ? 1 : nextM;
                                });
                            } else {
                                if (id !== 'bet') setBetMultiplier(1);
                                setSelectedAction(id);
                            }
                        }}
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
                                    'ring-1 mx-1.5',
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
                disabled={!enabled || isActionProcessing}
                style={{
                    transform: (!enabled || isActionProcessing) ? 'scale(0)' : 'scale(1)',
                }}
                className={clsx(
                    'rounded-full flex items-center transition-all duration-300 shrink-0',
                    (!enabled || isActionProcessing)
                        ? 'w-0 h-0 opacity-0'
                        : clsx('h-10 pl-2.5 pr-4 ring-1 mx-2', pillColor),
                )}
            >
                <span className='overflow-hidden whitespace-nowrap text-sm font-medium transition-all duration-300 max-w-xs opacity-100'>
                    {activeAction.label}
                </span>
            </button>

            <Pot timerPercent={timerPercent} />

        </div>
    );
}

export default memo(PlayerControlsBar);
