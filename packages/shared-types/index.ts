// @iam/shared-types
// Wire-format types shared between iam-next-mongo and iam-games.
// No mongoose, no Next.js — pure TypeScript interfaces safe for any runtime.
//
// These are hand-written interfaces that mirror the shapes produced by the
// Zod schemas in api/lib/schemas/. Keep them in sync when schemas change.

// ---------------------------------------------------------------------------
// API contract — auth
// ---------------------------------------------------------------------------

export interface TokenResponse {
  token: string;
}

// JWT payload for the cross-app SSO handoff between iameric.me and games.iameric.me.
// Signed with GAMES_TOKEN_SECRET on the iam-next-mongo side; verified on the iam-games side.
export interface CrossAppTokenPayload {
  id: string;
  username: string;
  role: UserRole;
}

export interface MeResponse {
  id: string;
  username: string;
  email: string;
  role: string;
  bio?: string;
  avatar: ApiAvatar | null;
  reputation: { approved: number; total: number } | null;
}

// ---------------------------------------------------------------------------
// API contract — users
// ---------------------------------------------------------------------------

export interface UserFriendship {
  id: string;
  status: 'accepted' | 'pending_sent' | 'pending_received';
}

export interface PublicUser {
  id: string;
  username: string;
  bio: string;
  avatar: ApiAvatar | null;
  friendship: UserFriendship | null;
}

export interface UserDetail extends PublicUser {
  reputation: { approved: number; total: number } | null;
}

export interface UsersListResponse { users: PublicUser[]; }
export interface UserDetailResponse { user: UserDetail; }

// ---------------------------------------------------------------------------
// API contract — scores
// ---------------------------------------------------------------------------

export interface TileScoreRequest { score: string; }
export interface TetrisScoreRequest { score: number; }

export interface TileScoreEntry {
  _id: string;
  score: string;
  user: { id: string; username: string; avatar: ApiAvatar | null };
  createdAt: string | Date;
}

export interface TetrisScoreEntry {
  _id: string;
  score: number;
  user: { id: string; username: string; avatar: ApiAvatar | null };
  createdAt: string;
}

// ---------------------------------------------------------------------------
// API contract — leaderboard
// ---------------------------------------------------------------------------

export interface TilePuzzleEntry {
  userId: string;
  username: string;
  bestTime: string;
  timesPlayed: number;
  game: 'tile-puzzle';
  rank: number;
  avatar: ApiAvatar | null;
}

export interface TetrisEntry {
  userId: string;
  username: string;
  bestScore: number;
  gamesPlayed: number;
  game: 'tetris';
  rank: number;
  avatar: ApiAvatar | null;
}

export interface LeaderboardResponse {
  tileEntries: TilePuzzleEntry[];
  tetrisEntries: TetrisEntry[];
}

// ---------------------------------------------------------------------------
// API contract — membership
// ---------------------------------------------------------------------------

export type MembershipTier = 'free' | 'basic' | 'pro';

export interface MembershipResponse {
  tier: MembershipTier;
  creditsTotal: number;
  creditsAllocated: number;
  creditsRemaining: number;
  renewalDate: string | null;
}

// ---------------------------------------------------------------------------
// Shared primitives — image variant and avatar
// ---------------------------------------------------------------------------

export interface ImageVariant {
  size: string;
  filename: string;
  width: number;
  height: number;
  url: string;
}

export interface ApiAvatar {
  id: string;
  variants: ImageVariant[];
}

// ---------------------------------------------------------------------------
// Image
// ---------------------------------------------------------------------------

export interface ImageUsage {
  type: 'post' | 'memory';
  id: string;
  title?: string;
}

export interface Image {
  id: string;
  userId: string;
  username: string;
  alt?: string;
  variants: {
    url: string;
    size: string;
    width: number;
    height: number;
  }[];
  createdAt?: string;
  likes?: string[];
  likedByCurrentUser?: boolean;
  commentCount?: number;
  usages?: ImageUsage[];
}

export interface UploadedImage {
  id: string;
  userId: string;
  username: string;
  alt: string;
  variants: {
    url: string;
    size: string;
    width: number;
    height: number;
  }[];
  createdAt: string;
  updatedAt: string;
}

export type SanitizedImage = {
  id: string;
  userId: string;
  username: string;
  variants: ImageVariant[];
  url: string;
  alt?: string;
};

export type SocketImage = {
  id: string;
  userId: string;
  username: string;
  variants: ImageVariant[];
  alt?: string;
};

export interface GalleryImage {
  id: string;
  url: string;
  title?: string;
  createdAt?: string;
}

// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------

export enum UserRole {
  User = 'user',
  Admin = 'admin',
  Vendor = 'vendor',
  Driver = 'driver',
}

export interface AppUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  emailVerified?: Date | null;
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  emailVerified?: Date | null;
  bio: string;
  avatar: Image | null;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
  isGuest?: boolean;
}

export interface PartialUser {
  id: string;
  username: string;
  avatar?: Image;
}

export interface Author {
  id: string;
  username: string;
  avatar?: Image;
}

export interface AuthResponseType {
  accessToken: string;
  refreshToken?: string;
  user: AppUser;
}

export interface RefreshTokenResponse {
  accessToken: string;
  user: AppUser;
}

// ---------------------------------------------------------------------------
// Friendship
// ---------------------------------------------------------------------------

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected';

export interface Friendship {
  id: string;
  requester: {
    id: string;
    username: string;
    avatar?: {
      id: string;
      variants: Array<{
        size: string;
        url: string;
        width: number;
        height: number;
      }>;
    } | null;
  };
  recipient: {
    id: string;
    username: string;
    avatar?: {
      id: string;
      variants: Array<{
        size: string;
        url: string;
        width: number;
        height: number;
      }>;
    } | null;
  };
  status: FriendshipStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Friend {
  id: string;
  username: string;
  avatar?: {
    id: string;
    variants: Array<{
      size: string;
      url: string;
      width: number;
      height: number;
    }>;
  } | null;
  friendshipId: string;
  friendsSince: string;
}

// ---------------------------------------------------------------------------
// Tiles / game
// ---------------------------------------------------------------------------

export enum Direction {
  UP = 'up',
  DOWN = 'down',
  LEFT = 'left',
  RIGHT = 'right',
  NONE = 'none',
}

export type TileType = {
  id: number;
  col: number;
  row: number;
  direction: Direction;
};

export enum GameStatus {
  IDLE = 'idle',
  START = 'start',
  PLAYING = 'playing',
  PAUSED = 'paused',
  RESOLVED = 'resolved',
}

export type EmptyPosition = {
  col: number;
  row: number;
};

export interface Score {
  _id: string;
  user: User;
  score: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Image utilities
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Auth constants
// ---------------------------------------------------------------------------

// Accounts created on or after this date must verify their email before signing in.
export const VERIFICATION_CUTOFF = new Date('2026-10-24T00:00:00.000Z');

// ---------------------------------------------------------------------------
// Rate limiting
// ---------------------------------------------------------------------------

export * from './rate-limiter';
export { socketEmit } from './socket-emit';

// ---------------------------------------------------------------------------
// Validation utilities
// ---------------------------------------------------------------------------

export function isValidObjectId(id: string): boolean {
  return /^[a-f\d]{24}$/i.test(id)
}

// ---------------------------------------------------------------------------
// Image utilities
// ---------------------------------------------------------------------------

export function getBestVariant(
  image: Image | null | undefined,
  desiredWidth: number
): { url: string; width: number; height: number } | null {
  if (!image?.variants?.length) return null;
  return image.variants.reduce((closest, current) => {
    if (!current.width) return closest;
    return Math.abs(current.width - desiredWidth) < Math.abs((closest.width ?? 0) - desiredWidth)
      ? current
      : closest;
  }, image.variants[0]);
}

export function getVariantBySize(
  image: Image | null | undefined,
  sizeName: string
): { url: string; width: number; height: number; size?: string } | null {
  if (!image?.variants?.length) return null;
  return image.variants.find(v => v.size === sizeName) || image.variants[0];
}

export const IMAGE_SIZES = {
  AVATAR_SMALL: 40,
  AVATAR_MEDIUM: 80,
  AVATAR_LARGE: 120,
  THUMBNAIL: 200,
  CARD: 400,
  CONTENT: 800,
  FULL: 1200,
} as const;

// ---------------------------------------------------------------------------
// Messaging
// ---------------------------------------------------------------------------

export interface MessageParticipant {
  id: string;
  username: string;
  avatar: ApiAvatar | null;
}

export interface Message {
  id: string;
  threadId: string;
  from: MessageParticipant;
  to: MessageParticipant;
  text: string;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MessageThread {
  threadId: string;
  unreadCount: number;
  lastMessage: Message;
}

export interface SendMessageRequest {
  toId: string;
  text: string;
}

export interface SendMessageResponse { message: Message; }
export interface MessageThreadsResponse { threads: MessageThread[]; }
export interface MessageThreadResponse { messages: Message[]; total: number; }

// ---------------------------------------------------------------------------
// Poker primitives (wire-format — no Mongoose, no game-engine deps)
// ---------------------------------------------------------------------------

export type PokerSuit = 'hearts' | 'clubs' | 'diamonds' | 'spades'

export interface PokerCard {
	id: string
	type: number
	suit: PokerSuit
	color: string
	label: string
	symbol: string
}

export interface PokerBet {
	player: string
	chipCount: number
}

export interface PokerPlayer {
	id: string
	username: string
	hand: PokerCard[]
	chipCount: number
	lastHeartbeat?: Date | string
	folded?: boolean
	isAllIn?: boolean
	allInAmount?: number
	isAI?: boolean
	isAway?: boolean
	isGuest?: boolean
}

export interface PokerWinner {
	winnerId: string
	winnerName: string
	handRank: string
	isTie: boolean
	tiedPlayers?: string[]
}

// ---------------------------------------------------------------------------
// Poker socket payloads
// ---------------------------------------------------------------------------

export interface PokerStateUpdatePayload {
	_id?: string
	players: PokerPlayer[]
	deck: PokerCard[]
	communalCards: PokerCard[]
	pot: PokerBet[]
	stage: number
	locked: boolean
	lockTime?: string
	currentPlayerIndex: number
	dealerButtonPosition?: number
	playerBets: number[]
	winner?: PokerWinner
	// Extended fields emitted by server but not in the base schema
	stages?: unknown[]
	actionHistory?: unknown[]
	actionTimer?: unknown
	autoAdvanceMode?: boolean
}

export interface PokerGameDeletedPayload {
	gameId: string
}

// Player management event payloads
export interface PokerJoinGamePayload {
	gameId: string
	username?: string
}

export interface PokerJoinSuccessPayload {
	gameState: unknown
}

export interface PokerJoinErrorPayload {
	error: string
}

export interface PokerPlayerJoinedPayload {
	player: {
		id: string
		username: string
		chipCount: number
		hand: PokerCard[]
	}
	players: PokerPlayer[]
	playerCount: number
	actionHistory?: unknown[]
	lockTime?: string
}

export interface PokerPlayerLeftPayload {
	playerId: string
	players: PokerPlayer[]
	playerCount: number
	gameReset?: boolean
	actionHistory?: unknown[]
}

export interface PokerSetPresencePayload {
	gameId: string
	isAway: boolean
}

export interface PokerPlayerPresenceUpdatedPayload {
	playerId: string
	isAway: boolean
	username?: string
}

export interface PokerGameLockedPayload {
	locked: true
	stage: number
	players: PokerPlayer[]
	currentPlayerIndex: number
	lockTime?: string
	actionHistory?: unknown[]
}

// Granular event payloads
export interface PokerBetPlacedPayload {
	playerIndex: number
	chipCount: number
	pot: PokerBet[]
	playerBets: number[]
	currentPlayerIndex: number
	players?: PokerPlayer[]
	actionHistory?: unknown[]
}

export interface PokerCardsDealtPayload {
	stage: number
	communalCards: PokerCard[]
	deck: PokerCard[]
	players?: PokerPlayer[]
	currentPlayerIndex?: number
	stages?: unknown[]
}

export interface PokerRoundCompletePayload {
	winner: PokerWinner
	players: PokerPlayer[]
}

// Timer event payloads
export interface PokerActionTimerStartedPayload {
	startTime: string          // ISO timestamp when action started
	duration: number           // Duration in seconds
	currentActionIndex: number
	totalActions: number
	actionType: string         // e.g., 'PLAYER_BET', 'DEAL_CARDS'
	targetPlayerId?: string    // Player whose turn it is
}

export interface PokerActionTimerPausedPayload {
	pausedAt: string           // ISO timestamp when paused
	remainingSeconds: number   // How many seconds were left
}

export interface PokerActionTimerResumedPayload {
	resumedAt: string          // ISO timestamp when resumed
	duration: number           // New duration from this point
	currentActionIndex: number
	totalActions: number
	actionType: string
	targetPlayerId?: string
}

export interface PokerActionTimerActionSetPayload {
	playerId: string           // Player who set the action
	action: 'fold' | 'call' | 'check' | 'bet' | 'raise'  // Selected action
}

// Game action payloads (Client -> Server)
export interface PokerBetPayload {
	gameId: string
	chipCount: number
}

export interface PokerFoldPayload {
	gameId: string
}

export interface PokerSetTimerActionPayload {
	gameId: string
	timerAction: 'fold' | 'call' | 'check' | 'bet' | 'raise'
	betAmount?: number
}

// Game action success payloads (Server -> Client)
export interface PokerBetSuccessPayload {
	success: true
}

export interface PokerFoldSuccessPayload {
	success: true
}

export interface PokerTimerSuccessPayload {
	success: true
}

// Game action error payloads (Server -> Client)
export interface PokerBetErrorPayload {
	error: string
}

export interface PokerFoldErrorPayload {
	error: string
}

export interface PokerTimerErrorPayload {
	error: string
}

export interface PokerGameNotificationPayload {
	message: string
	type: 'blind' | 'deal' | 'action' | 'info'
	duration?: number  // Duration in milliseconds (default 2000)
}

/**
 * New event-based notification system
 * Notifications are typed events with specific payloads
 */
export type PokerNotificationType =
	| 'player_bet'
	| 'player_raise'
	| 'player_call'
	| 'player_check'
	| 'player_fold'
	| 'player_all_in'
	| 'player_thinking'
	| 'player_queued'
	| 'blind_posted'
	| 'cards_dealt'
	| 'winner_determined'
	| 'game_tied'
	| 'game_starting'
	| 'waiting_for_humans'
	| 'game_shuffling';

export interface PokerNotificationPayload {
	notificationType: PokerNotificationType;
	category: 'action' | 'info' | 'blind' | 'deal';

	// Player action notifications
	playerId?: string;
	playerName?: string;
	chipAmount?: number;
	isAI?: boolean;  // Indicates if the action was taken by an AI player
	timerTriggered?: boolean;  // Indicates if the action was triggered by timer expiration

	// Blind notifications
	blindType?: 'small' | 'big';

	// Winner notifications
	winnerId?: string;
	winnerName?: string;
	handRank?: string;

	// Tie notifications
	isTie?: boolean;
	tiedPlayers?: string[];

	// Stage notifications
	stage?: number;
	stageName?: string;

	// Game starting countdown
	countdownSeconds?: number;

	// Pot synchronization data (included with betting actions and blinds)
	pot?: PokerBet[];
	playerBets?: number[];
	currentPlayerIndex?: number;
}

// ---------------------------------------------------------------------------
// Commerce — Product
// ---------------------------------------------------------------------------

export interface ApiProduct {
  id: string;
  vendor: { id: string; username: string };
  title: string;
  blurb?: string;
  desc?: string;
  price: number;
  category?: string;
  image: ApiAvatar | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductsListResponse { products: ApiProduct[]; }
export interface ProductResponse { product: ApiProduct; }

// ---------------------------------------------------------------------------
// Commerce — Order
// ---------------------------------------------------------------------------

export interface OrderAddress {
  address1: string;
  city: string;
  state: string;
  zip: string;
}

export interface ApiOrderItem {
  product: ApiProduct;
  quantity: number;
}

export type OrderStatus = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ApiOrder {
  id: string;
  customer: { id: string; username: string };
  vendor: { id: string; username: string };
  driver?: { id: string; username: string } | null;
  items: ApiOrderItem[];
  address: OrderAddress;
  total: number;
  status: OrderStatus;
  confirmed?: string | null;
  pickup?: string | null;
  accepted?: string | null;
  ready?: string | null;
  arrived?: string | null;
  received?: string | null;
  delivered?: string | null;
  closed?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrdersListResponse { orders: ApiOrder[]; }
export interface OrderResponse { order: ApiOrder; }

// ---------------------------------------------------------------------------
// Commerce — utilities
// ---------------------------------------------------------------------------

export function getOrderTotal(items: Array<{ product: { price: number }; quantity: number }>): number {
  return items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0)
}

export function getOrderStatusMessage(status: OrderStatus, driverUsername?: string): string {
  switch (status) {
    case 0: return 'Waiting on vendor confirmation...'
    case 1: return 'Vendor confirmed. Looking for driver...'
    case 2: return `${driverUsername ?? 'Driver'} is headed to pick-up location...`
    case 3: return `${driverUsername ?? 'Driver'} is at pick-up location.`
    case 4: return `${driverUsername ?? 'Driver'} is on the way.`
    case 5: return 'Order delivered!'
    case 6: return 'Order received.'
  }
}
