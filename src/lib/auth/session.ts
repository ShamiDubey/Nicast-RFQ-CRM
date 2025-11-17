import { getServerSession } from "next-auth";
import type { Session } from "next-auth";
import { authOptions } from "./options";

export type AuthSession = Session & {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
};

/**
 * Get the current server session with proper typing.
 * Returns null if the user is not authenticated.
 */
export async function getAuthSession(): Promise<AuthSession | null> {
  const session = await getServerSession(authOptions);
  return session as AuthSession | null;
}

/**
 * Get the current server session, throwing if not authenticated.
 * Use in API routes and server actions where auth is required.
 */
export async function requireAuthSession(): Promise<AuthSession> {
  const session = await getAuthSession();

  if (!session) {
    throw new Error("Unauthorized: No active session");
  }

  return session;
}
