import { UserRole } from '@iam/shared-types';
import type { User } from '@/app/lib/definitions/user';

function generateUUID(): string {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  if (typeof require !== 'undefined') {
    const { randomUUID } = require('crypto');
    return randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function generateGuestId(): string {
  return `guest-${generateUUID()}`;
}

export function generateGuestUsername(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `Guest_${chars[Math.floor(Math.random() * chars.length)]}`;
}

const GUEST_KEYS = {
  id: 'poker_guest_id',
  username: 'poker_guest_username',
  createdAt: 'poker_guest_created_at',
} as const;

export function saveGuestCredentials(id: string, username: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUEST_KEYS.id, id);
    localStorage.setItem(GUEST_KEYS.username, username);
    localStorage.setItem(GUEST_KEYS.createdAt, new Date().toISOString());
  } catch (e) {
    console.warn('Failed to save guest credentials:', e);
  }
}

export function loadGuestCredentials(): { id: string; username: string; createdAt: string | null } | null {
  if (typeof window === 'undefined') return null;
  try {
    const id = localStorage.getItem(GUEST_KEYS.id);
    const username = localStorage.getItem(GUEST_KEYS.username);
    if (!id || !username) return null;
    return { id, username, createdAt: localStorage.getItem(GUEST_KEYS.createdAt) };
  } catch {
    return null;
  }
}

export function clearGuestCredentials(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GUEST_KEYS.id);
    localStorage.removeItem(GUEST_KEYS.username);
    localStorage.removeItem(GUEST_KEYS.createdAt);
  } catch (e) {
    console.warn('Failed to clear guest credentials:', e);
  }
}

export function isGuestId(userId: string): boolean {
  return userId.startsWith('guest-');
}

export function isGuestUser(user: { id: string; isGuest?: boolean }): boolean {
  return user.isGuest === true || isGuestId(user.id);
}

export function createGuestUser(): User {
  return {
    id: generateGuestId(),
    username: 'Guest',
    email: '',
    role: UserRole.User,
    bio: '',
    avatar: null,
    verified: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isGuest: true,
  };
}
