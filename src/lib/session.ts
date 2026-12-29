import { cookies } from "next/headers";
import { db } from "./db";
import type { Role, User } from "@prisma/client";

export const SESSION_COOKIE = "rouyesh_session";

export type SessionUser = Pick<
  User,
  "id" | "name" | "email" | "role" | "xp" | "level" | "streak" | "growthScore" | "avatarUrl" | "schoolId" | "classId" | "grade"
>;

/**
 * Demo session: stores the user ID in a signed cookie.
 * In production this would be replaced by NextAuth + JWT + secure httpOnly cookie.
 */
export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const userId = cookieStore.get(SESSION_COOKIE)?.value;
  if (!userId) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      xp: true,
      level: true,
      streak: true,
      growthScore: true,
      avatarUrl: true,
      schoolId: true,
      classId: true,
      grade: true,
    },
  });
  return user ?? null;
}

export async function setSession(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, userId, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 1 week
    path: "/",
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/**
 * Require a session, optionally with a specific role or one of several roles.
 * Throws a 401/403-like error object that route handlers can return.
 */
export async function requireSession(): Promise<SessionUser>;
export async function requireSession(roles: Role[]): Promise<SessionUser>;
export async function requireSession(roles?: Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) {
    const err = new Error("UNAUTHORIZED") as Error & { status: number };
    err.status = 401;
    throw err;
  }
  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    const err = new Error("FORBIDDEN") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  return user;
}

export function isStaff(role: Role): boolean {
  return (
    role !== "STUDENT" && role !== "PARENT"
  );
}

export function isAdmin(role: Role): boolean {
  return [
    "SUPER_ADMIN",
    "NATIONAL_ADMIN",
    "PROVINCE_ADMIN",
    "DISTRICT_ADMIN",
    "SCHOOL_ADMIN",
    "AI_ADMIN",
    "RAG_ADMIN",
    "SUPPORT_ADMIN",
  ].includes(role);
}
