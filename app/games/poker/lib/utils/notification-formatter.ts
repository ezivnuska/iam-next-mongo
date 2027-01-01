import type { PokerNotificationPayload } from '@/app/lib/socket/events';

export function formatNotificationMessage(payload: PokerNotificationPayload): string {
  switch (payload.notificationType) {
    case 'player_bet':
      return payload.chipAmount === 0
        ? `${payload.playerName} checked`
        : `${payload.playerName} bet $${payload.chipAmount}`;

    case 'player_raise':
      return `${payload.playerName} raised to $${payload.chipAmount}`;

    case 'player_call':
      return `${payload.playerName} called`;

    case 'player_check':
      return `${payload.playerName} checked`;

    case 'player_fold':
      return `${payload.playerName} folded`;

    case 'player_all_in':
      return `${payload.playerName} went all-in!`;

    case 'player_thinking':
      return `${payload.playerName} thinking...`;

    case 'player_away':
      return `${payload.playerName} is away`;

    case 'winner_determined':
      return payload.handRank
        ? `${payload.winnerName} wins with ${payload.handRank}!`
        : `${payload.winnerName} wins!`;

    case 'game_tied':
      return payload.tiedPlayers
        ? `It's a tie! ${payload.tiedPlayers.join(', ')}`
        : `It's a tie!`;

    case 'game_starting':
      return 'Game starting!';

    case 'waiting_for_humans':
      return 'Waiting for players...';

    case 'blinds_posted':
      return payload.bigBlindAmount != null
        ? `Blinds: $${payload.chipAmount} / $${payload.bigBlindAmount}`
        : 'Blinds posted';

    case 'blind_posted': {
      const label = payload.blindType === 'small' ? 'small' : 'big';
      return payload.chipAmount
        ? `${payload.playerName} posted ${label} blind ($${payload.chipAmount})`
        : `${payload.playerName} posted ${label} blind`;
    }

    case 'all_in_runout':
      return 'All-in — running it out!';

    case 'cards_dealt':
      if (payload.stageName === 'FLOP') {
        return 'Dealing the flop...';
      } else if (payload.stageName === 'TURN') {
        return 'Dealing the turn...';
      } else if (payload.stageName === 'RIVER') {
        return 'Dealing the river...';
      } else {
        return 'Dealing hole cards...';
      }

    default:
      console.warn('[NotificationFormatter] Unknown notification type:', payload.notificationType);
      return 'Game event';
  }
}
