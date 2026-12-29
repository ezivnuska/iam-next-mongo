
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

export async function requireAuthWithUsername() {
  const session = await auth();
  if (!session?.user?.id || !session?.user?.username) {
    throw new UnauthorizedError();
  }
  return session.user as typeof session.user & { username: string };
}

export async function requireRole(role: UserRole) {
  const user = await requireAuth();
  if (user.role !== role) {
    throw new Error("Forbidden");
  }
  return user;
}

export async function requireAnyRole(roles: UserRole[]) {
  const user = await requireAuth();
  if (!roles.includes(user.role)) {
    throw new Error("Forbidden");
  }
  return user;
}
