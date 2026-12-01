import crypto from 'crypto';

const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 32 chars, no ambiguous (0/O, 1/I/L)

export function generateVerificationCode(): string {
  const bytes = crypto.randomBytes(8);
  return Array.from(bytes).map(b => CHARS[b % CHARS.length]).join('');
}
