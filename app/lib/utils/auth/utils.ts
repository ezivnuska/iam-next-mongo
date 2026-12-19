// app/lib/utils/auth-utils.ts

import { auth } from "@/app/lib/auth";
import { UserRole } from "@/app/lib/definitions/user";

export interface SessionUser {
  id: string;
  username: string;
  role: UserRole;
  email?: string | null;
  name?: string | null;
}

export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

/**
 * Requires authentication and returns the authenticated user
 * @throws Error if user is not authenticated
 * @returns The authenticated user's session data
 */
export async function requireAuth(): Promise<SessionUser> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new UnauthorizedError();
  }
  return session.user as SessionUser;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    return await requireAuth();
  } catch {
    return null;
  }
}

/**
 * Requires authentication with username and returns the authenticated user
 * @throws Error if user is not authenticated or username is missing
 * @returns The authenticated user's session data with username
 */
export async function requireAuthWithUsername() {
  const session = await auth();
  if (!session?.user?.id || !session?.user?.username) {
    throw new UnauthorizedError();
  }
  return session.user as typeof session.user & { username: string };
}

/**
 * Requires authentication and verifies the user has the specified role
 * @param role - The required role (e.g., UserRole.Admin)
 * @throws Error with "Unauthorized" if user is not authenticated
 * @throws Error with "Forbidden" if user does not have the required role
 * @returns The authenticated user's session data
 *
 * @example
 * ```ts
 * // In a server action or API route
 * export async function deleteUser(userId: string) {
 *   const admin = await requireRole(UserRole.Admin);
 *   // Only admins reach this point
 *   await User.findByIdAndDelete(userId);
 * }
 * ```
 */
export async function requireRole(role: UserRole) {
  const user = await requireAuth();
  if (user.role !== role) {
    throw new Error("Forbidden");
  }
  return user;
}

/**
 * Requires authentication and verifies the user has at least one of the specified roles
 * @param roles - Array of acceptable roles
 * @throws Error with "Unauthorized" if user is not authenticated
 * @throws Error with "Forbidden" if user does not have any of the required roles
 * @returns The authenticated user's session data
 *
 * @example
 * ```ts
 * // In a server action or API route
 * export async function moderateContent(contentId: string) {
 *   const user = await requireAnyRole([UserRole.Admin, UserRole.Moderator]);
 *   // Only admins or moderators reach this point
 *   await Content.findByIdAndUpdate(contentId, { moderated: true });
 * }
 * ```
 */
export async function requireAnyRole(roles: UserRole[]) {
  const user = await requireAuth();
  if (!roles.includes(user.role)) {
    throw new Error("Forbidden");
  }
  return user;
}
