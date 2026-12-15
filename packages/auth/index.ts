import { cookies } from 'next/headers';
import { decodeNextAuthCookie } from './nextauth';
import type { UserRole } from '@iam/shared-types';

export { getNextAuthCookieName, decodeNextAuthCookie, encodeNextAuthCookie } from './nextauth';

export interface SessionUser {
    id: string;
    username: string;
    role: UserRole;
}

export async function requireAuth(): Promise<SessionUser> {
    const cookieStore = await cookies();
    const user = await decodeNextAuthCookie(cookieStore);
    if (user) return user;
    throw new Error('Unauthorized');
}

export async function getSessionUser(): Promise<SessionUser | null> {
    try {
        return await requireAuth();
    } catch {
        return null;
    }
}

export async function requireAuthWithUsername(): Promise<SessionUser & { username: string }> {
    const user = await requireAuth();
    if (!user.username) throw new Error('Unauthorized');
    return user as SessionUser & { username: string };
}
