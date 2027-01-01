'use client';

import clsx from 'clsx';
import { useMemo, useEffect, useState, useRef, useCallback } from 'react';
import { usePlayers, useGameState, useViewers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import type { PokerNotificationPayload } from '@/app/lib/socket/events';
import { GameStage } from '@/app/games/poker/lib/definitions/poker';
import { evaluateHand } from '@/app/games/poker/lib/utils/poker';
import CommunalCards from './communal-cards';
import PokerCenterOverlay from './poker-center-overlay';
import PlayerRow, { ACTION_BADGE_MAP } from './player-row';
import { StaleGameModal } from './stale-game-modal';
import { useNotifications } from '@/app/games/poker/lib/providers/notification-provider';
import { usePlayerNotifications } from '@/app/games/poker/lib/providers/player-notification-provider';
import { usePokerEventHandler } from '@/app/games/poker/lib/hooks/use-poker-event-handler';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import GameTitleOverlay from './game-title-overlay';
import { DEAL_INTERVAL_MS } from './player-row';

const ACTION_TYPES = new Set(Object.keys(ACTION_BADGE_MAP));

const MAX_SLOTS = 5;

interface PokerTableListProps {
  theme?: 'default' | 'neumorph';
}

export default function PokerTableList({ theme }: PokerTableListProps) {
  const { players } = usePlayers();
  const { locked, dealerButtonPosition, winner, communalCards, actionTimer, leaveAfterRound, currentPlayerIndex, stage, canPlayerAct } = useGameState();
  const { currentNotification } = useNotifications();
  const { gameId } = useViewers();
  const { user } = useUser();
  const { playSound, leaveGame } = usePokerActions();
  const { socket, isConnected } = useSocket();

  usePokerEventHandler(gameId);

  const isOneHumanGame = useMemo(
    () => players.filter(p => !p.isAI).length === 1,
    [players]
  );
  const isOneHumanGameRef = useRef(isOneHumanGame);
  useEffect(() => { isOneHumanGameRef.current = isOneHumanGame; }, [isOneHumanGame]);

  const isUserInGame = useMemo(
    () => players.some(p => p.id === user?.id),
    [players, user]
  );

  const isLandscape = useScreenOrientation() === 'landscape';
  const { showPlayerNotification, getPlayerNotification, clearAllPlayerNotifications } = usePlayerNotifications();

  const [actionTriggered, setActionTriggered] = useState(false);
  const handleActionTaken = useCallback(() => setActionTriggered(true), []);

  useEffect(() => {
    setActionTriggered(false);
  }, [currentPlayerIndex, stage]);

  // Track which players have acted this betting round via direct socket events,
  // bypassing the notification queue so AI slots shrink before the state update arrives.
  const [actedPlayerIds, setActedPlayerIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setActedPlayerIds(new Set());
  }, [stage]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: PokerNotificationPayload) => {
      if (payload.timerTriggered && payload.playerId === user?.id) setActionTriggered(true);
      if (payload.category === 'action' && payload.playerId) {
        setActedPlayerIds(prev => new Set([...prev, payload.playerId!]));
        // Show badge from the raw socket event (same render cycle as actedPlayerIds update)
        // so the slot shrink and badge appearance are batched into one render.
        if (ACTION_TYPES.has(payload.notificationType)) {
          showPlayerNotification({ playerId: payload.playerId, message: payload.notificationType, timestamp: Date.now(), duration: 2000 });
        }
      }
    };
    socket.on(SOCKET_EVENTS.POKER_NOTIFICATION, handler);
    return () => { socket.off(SOCKET_EVENTS.POKER_NOTIFICATION, handler); };
  }, [socket, user?.id, showPlayerNotification]);

  const showPlayerControls = locked && canPlayerAct && !actionTriggered && !winner && stage < GameStage.Showdown;

  const [showStaleModal, setShowStaleModal] = useState(false);
  const handleStaleReset = useCallback(() => window.location.reload(), []);

  useEffect(() => {
    if (!socket) return;
    const handleStale = () => setShowStaleModal(true);
    socket.on(SOCKET_EVENTS.POKER_GAME_STALE_RESET, handleStale);
    return () => { socket.off(SOCKET_EVENTS.POKER_GAME_STALE_RESET, handleStale); };
  }, [socket]);

  // Only show the winner overlay when a live POKER_NOTIFICATION for the winner
  // has actually arrived.  On page refresh the game state may have winner set
  // but no notification fires — without this gate the overlay would render
  // indefinitely with no dismiss path.
  const [winnerNotificationSeen, setWinnerNotificationSeen] = useState(false);

  // ── Winner notification fallback (page-refresh safety) ───────────────────
  // On page refresh the client loads state with winner set but the POKER_NOTIFICATION
  // event never fires, so the onComplete that emits POKER_WINNER_NOTIFICATION_COMPLETE
  // never runs.  After 1 s, check if a winner notification is actually showing:
  //   - no → refresh case; unblock the server now
  //   - yes → normal flow; onComplete will handle it
  const currentNotificationRef = useRef(currentNotification);
  useEffect(() => { currentNotificationRef.current = currentNotification; }, [currentNotification]);

  useEffect(() => {
    if (!winner || !socket || !gameId) return;
    // Notification arrived — onComplete owns the signal from here; cancel the fallback.
    if (winnerNotificationSeen) return;
    const t = setTimeout(() => {
      // Single-human games always use the Play Again button — never auto-emit.
      if (isOneHumanGameRef.current) return;
      const notif = currentNotificationRef.current;
      const isWinnerNotif =
        notif?.metadata?.notificationType === 'winner_determined' ||
        notif?.metadata?.notificationType === 'game_tied';
      if (!isWinnerNotif) {
        socket.emit(SOCKET_EVENTS.POKER_WINNER_NOTIFICATION_COMPLETE, { gameId });
      }
    }, 1000);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, gameId, winner?.winnerId, winnerNotificationSeen]);

  const winningIds = useMemo(() => {
    if (!winner || winner.isTie || communalCards.length === 0) return undefined;
    const winnerPlayer = players.find(p => p.id === winner.winnerId);
    if (!winnerPlayer || winnerPlayer.hand.length === 0) return undefined;
    const bestHand = evaluateHand([...winnerPlayer.hand, ...communalCards]);
    return new Set(bestHand.cards.map(c => `${c.type}-${c.suit}`));
  }, [winner, players, communalCards]);

  useEffect(() => {
    clearAllPlayerNotifications();
  }, [stage, clearAllPlayerNotifications]);

  useEffect(() => {
    if (!currentNotification) return;
    const { type, metadata } = currentNotification;
    if (type === 'action' && metadata?.playerId) {
      if (ACTION_TYPES.has(metadata.notificationType)) {
        showPlayerNotification({ playerId: metadata.playerId, message: metadata.notificationType, timestamp: Date.now(), duration: 2000 });
      } else if (process.env.NODE_ENV !== 'production') {
        console.warn('[Poker] Unknown action notification type:', metadata.notificationType);
      }
    }
  }, [currentNotification?.id, showPlayerNotification]);

  const isCountingDown = !winner && !locked &&
    currentNotification?.metadata?.notificationType === 'game_starting';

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

  const isWaitingForStart = !winner && !locked && !isCountingDown && hadWinner;

  // Keep winner message alive through the game_starting countdown — server clears `winner`
  // before the countdown finishes, so we pin the text until hadWinner resets (new round locked).
  const [winnerMessage, setWinnerMessage] = useState<string | null>(null);
  // Guard: only set the winner message once per winner. The round-reset state update re-sends
  // the same winner (new object reference) which would restart the 3s display without this.
  const winnerMessageCommittedRef = useRef(false);
  useEffect(() => {
    winnerMessageCommittedRef.current = false;
  }, [winner?.winnerId]);
  useEffect(() => {
    if (leaveAfterRound) { setWinnerMessage(null); return; }
    if (locked && !winner) {
      const t = setTimeout(() => setWinnerMessage(null), 300);
      return () => clearTimeout(t);
    }
    if (winner && winnerNotificationSeen && !winnerMessageCommittedRef.current) {
      winnerMessageCommittedRef.current = true;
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

  // pendingPlayAgain is set once the winner notification has finished displaying.
  // Waiting for the notification to clear (currentNotification no longer winner type)
  // prevents the button from appearing while the winner announcement is still on screen.
  // It persists until the round resets (winner cleared) so the button stays visible
  // after the winner message pill auto-hides.
  const [pendingPlayAgain, setPendingPlayAgain] = useState(false);
  useEffect(() => {
    // hadWinner persists after winnerNotificationSeen resets (winner state update clears it).
    if (!hadWinner || !isOneHumanGame) return;
    const type = currentNotification?.metadata?.notificationType;
    if (type !== 'winner_determined' && type !== 'game_tied') {
      setPendingPlayAgain(true);
    }
  }, [hadWinner, isOneHumanGame, currentNotification?.id]);
  useEffect(() => {
    if (!winner) setPendingPlayAgain(false);
  }, [winner]);

  // When a second human joins mid-winner-wait, unblock the server automatically.
  useEffect(() => {
    if (!pendingPlayAgain || isOneHumanGame || !winner || !socket || !gameId) return;
    socket.emit(SOCKET_EVENTS.POKER_WINNER_NOTIFICATION_COMPLETE, { gameId });
  }, [pendingPlayAgain, isOneHumanGame, winner, socket, gameId]);

  const showPlayAgain = pendingPlayAgain && !!winner && isUserInGame;

  const handlePlayAgain = useCallback(() => {
    if (!socket || !gameId) return;
    const userChips = players.find(p => p.id === user?.id)?.chipCount ?? 0;
    setPendingPlayAgain(false);
    socket.emit(SOCKET_EVENTS.POKER_WINNER_NOTIFICATION_COMPLETE, { gameId });
    if (userChips === 0) leaveGame();
  }, [socket, gameId, players, user, leaveGame]);

  const [blindMessage, setBlindMessage] = useState<string | null>(null);
  useEffect(() => {
    const type = currentNotification?.metadata?.notificationType;
    if (type === 'blinds_posted') {
      const { chipAmount, bigBlindAmount } = currentNotification!.metadata!;
      setBlindMessage(chipAmount != null && bigBlindAmount != null
        ? `Blinds: $${chipAmount} / $${bigBlindAmount}`
        : 'Blinds posted');
    } else if (type === 'blind_posted') {
      const { blindType, chipAmount } = currentNotification!.metadata!;
      const label = blindType === 'small' ? 'Small blind' : 'Big blind';
      setBlindMessage(chipAmount != null ? `${label}: $${chipAmount}` : label);
    }
  }, [currentNotification?.id]);
  useEffect(() => {
    if (!blindMessage) return;
    const t = setTimeout(() => setBlindMessage(null), 2000);
    return () => clearTimeout(t);
  }, [blindMessage]);

  const cardsDealt = useMemo(
    () => players.some(p => p.hand.length > 0),
    [players]
  );

  // 2 rounds × players.length cards, interleaved: seat 0 card 0, seat 1 card 0, seat 0 card 1, ...
  useEffect(() => {
    if (!cardsDealt) return;
    const numPlayers = players.length;
    const timers = Array.from({ length: 2 * numPlayers }, (_, i) =>
      setTimeout(() => playSound('single-card'), i * DEAL_INTERVAL_MS)
    );
    return () => timers.forEach(clearTimeout);
  }, [cardsDealt, players.length, playSound]);

  const slots = useMemo(() =>
    Array.from({ length: MAX_SLOTS }, (_, i) => {
      const player = players[i];
      if (!player) return { type: 'empty' as const, slotIndex: i };
      return { type: 'player' as const, slotIndex: i, player };
    }),
  [players]);

  const humanSlots = useMemo(
    () => slots.filter(s => s.type === 'player' && !s.player.isAI),
    [slots]
  );

  const slotElements = useMemo(() => slots.map(slot => {
    if (slot.type === 'empty') return null;
    const isCurrentUser = user?.id === slot.player.id;
    const stateClasses = clsx({ 'opacity-50': slot.player.isAway || slot.player.folded });
    const actionType = slot.player.isAllIn
      ? null
      : getPlayerNotification(slot.player.id)?.message ?? null;
    const isCurrentTurn = locked && currentPlayerIndex === slot.slotIndex
      && !actedPlayerIds.has(slot.player.id)
      && !(isCurrentUser && actionTriggered);
    const humanRank = humanSlots.findIndex(s => s.type === 'player' && s.player.id === slot.player.id);
    const slotAlign = slot.player.isAI ? 'right' : humanRank === 0 ? 'left' : humanRank === humanSlots.length - 1 ? 'right' : 'center';
    const slotOrigin = slotAlign === 'left' ? 'left top' : slotAlign === 'right' ? 'right top' : 'center top';
    return (
      <div
        key={slot.player.id}
        className={clsx('w-[30%] min-w-0 flex flex-col items-center justify-center transition-transform duration-300 px-2', { 'ml-auto': slot.player.isAI })}
        style={isCurrentTurn ? { transform: 'scale(1.15)', transformOrigin: slotOrigin } : undefined}
      >
        <PlayerRow
          player={slot.player}
          isCurrentUser={isCurrentUser}
          isDealer={slot.slotIndex === dealerButtonPosition}
          className={stateClasses}
          align={slotAlign}
          actionType={actionType}
          reverse={slot.player.isAI || (players.length === 5 && slot.slotIndex === 4)}
          winningIds={winningIds}
          cardsDealt={cardsDealt}
          seatIndex={slot.slotIndex}
          showResult={!!winnerMessage}
        />
      </div>
    );
  }), [slots, humanSlots, user?.id, dealerButtonPosition, winningIds, cardsDealt, getPlayerNotification, winnerMessage, locked, currentPlayerIndex, players.length, actionTriggered, actedPlayerIds]);

  return (
    <div
      data-poker-theme={theme === 'neumorph' ? 'neumorph' : undefined}
      className='relative flex flex-col flex-1 min-h-0'
    >
      {players.length > 0 && (
        <div className={clsx('flex items-start mt-2 gap-2', isLandscape ? 'justify-evenly' : 'justify-between')}>
          {slotElements}
        </div>
      )}

      <div className='flex flex-1 min-h-0 items-end justify-center pb-4'>
        <CommunalCards winningIds={winningIds} showWinnerCards={!!winnerMessage} />
      </div>

      <PokerCenterOverlay
        winnerMessage={winnerMessage}
        blindMessage={blindMessage}
        showPlayerControls={showPlayerControls}
        isWaitingForStart={isWaitingForStart}
        onActionTaken={handleActionTaken}
        showPlayAgain={showPlayAgain}
        onPlayAgain={handlePlayAgain}
      />

      <GameTitleOverlay />

      {showStaleModal && <StaleGameModal onResetTriggered={handleStaleReset} />}
    </div>
  );
}
