// app/lib/jwt.ts
// Centralized JWT helpers — single place for all secret access and token ops.

import { SignJWT, jwtVerify } from 'jose'

function requireSecret(value: string | undefined, name: string): Uint8Array {
  if (!value) throw new Error(`${name} is not set`)
  return new TextEncoder().encode(value)
}

// ---- Mobile / NextAuth JWT (NEXTAUTH_SECRET) ----

export function getMobileSecret(): Uint8Array {
  return requireSecret(process.env.NEXTAUTH_SECRET, 'NEXTAUTH_SECRET')
}

export async function signMobileToken(
  payload: Record<string, unknown>,
  expiry = '7d'
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(expiry)
    .sign(getMobileSecret())
}

export async function verifyMobileToken(token: string) {
  const { payload } = await jwtVerify(token, getMobileSecret())
  return payload
}

