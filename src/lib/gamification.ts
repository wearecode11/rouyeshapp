import { db } from "./db";

const DAILY_XP_CAP = 200;

/**
 * Award XP to a user, update level + streak, persist a transaction.
 * Server-side only. Returns the new totals.
 */
export async function awardXP(opts: {
  userId: string;
  amount: number;
  reason: string;
  category?: string;
  refType?: string;
  refId?: string;
}): Promise<{ xp: number; level: number; growthScore: number }> {
  const { userId, amount, reason } = opts;
  // anti-abuse: daily cap
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todaysXP = await db.xPTransaction.aggregate({
    where: { userId, createdAt: { gte: todayStart } },
    _sum: { amount: true },
  });
  const todayTotal = todaysXP._sum.amount ?? 0;
  const capped = Math.max(0, Math.min(amount, DAILY_XP_CAP - todayTotal));
  if (capped === 0) {
    return (
      (await db.user.findUnique({ where: { id: userId }, select: { xp: true, level: true, growthScore: true } })) ?? {
        xp: 0,
        level: 1,
        growthScore: 0,
      }
    );
  }

  await db.xPTransaction.create({
    data: {
      userId,
      amount: capped,
      reason,
      category: opts.category ?? "LEARNING",
      refType: opts.refType ?? null,
      refId: opts.refId ?? null,
    },
  });

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { xp: 0, level: 1, growthScore: 0 };

  const newXp = user.xp + capped;
  const newLevel = computeLevel(newXp);
  const growthScore = await computeGrowthScore(user.id, newXp, user.streak);

  const updated = await db.user.update({
    where: { id: userId },
    data: {
      xp: newXp,
      level: newLevel,
      growthScore,
    },
    select: { xp: true, level: true, growthScore: true },
  });

  // streak handling
  await touchStreak(userId);

  return updated;
}

/**
 * XP needed for a level: L1=0, L2=100, L3=250, L4=450, ... exponential.
 */
export function computeLevel(xp: number): number {
  const thresholds = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200, 4000];
  let lvl = 1;
  for (let i = 0; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) lvl = i + 1;
    else break;
  }
  // continue past thresholds
  if (xp >= thresholds[thresholds.length - 1]) {
    const extra = thresholds[thresholds.length - 1];
    const remain = xp - extra;
    lvl = thresholds.length + Math.floor(remain / 1000);
  }
  return lvl;
}

export function levelProgress(xp: number): { current: number; needed: number; pct: number } {
  const thresholds = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200, 4000];
  let currentLvl = 1;
  let nextThreshold = 100;
  for (let i = 0; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) {
      currentLvl = i + 1;
      nextThreshold = thresholds[i + 1] ?? thresholds[i] + 1000;
    } else break;
  }
  const floor = thresholds[currentLvl - 1] ?? 0;
  const span = nextThreshold - floor;
  const cur = xp - floor;
  return { current: cur, needed: span, pct: Math.min(100, Math.round((cur / span) * 100)) };
}

async function computeGrowthScore(_userId: string, xp: number, streak: number): Promise<number> {
  // Simple weighted score (0-100). Real version would aggregate across categories.
  const xpScore = Math.min(60, Math.round(xp / 30));
  const streakScore = Math.min(40, streak * 4);
  return Math.min(100, xpScore + streakScore);
}

export async function touchStreak(userId: string): Promise<{ streak: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const user = await db.user.findUnique({ where: { id: userId }, select: { lastStreakDay: true, streak: true } });
  if (!user) return { streak: 0 };

  if (user.lastStreakDay === today) {
    return { streak: user.streak };
  }
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const isContinuous = user.lastStreakDay === yesterday;

  const newStreak = isContinuous ? user.streak + 1 : 1;
  await db.user.update({
    where: { id: userId },
    data: { streak: newStreak, lastStreakDay: today },
  });

  return { streak: newStreak };
}

export async function getLeaderboard(opts: {
  scope?: "SCHOOL" | "DISTRICT" | "PROVINCE" | "NATIONAL";
  schoolId?: string;
  limit?: number;
}): Promise<{ id: string; name: string; xp: number; level: number; rank: number; avatarUrl: string | null }[]> {
  const where: any = { role: "STUDENT", isActive: true };
  if (opts.scope === "SCHOOL" && opts.schoolId) {
    where.schoolId = opts.schoolId;
  }
  const top = await db.user.findMany({
    where,
    orderBy: { xp: "desc" },
    take: opts.limit ?? 10,
    select: { id: true, name: true, xp: true, level: true, avatarUrl: true },
  });
  // For privacy: hide exact name in national/global scope
  return top.map((u, i) => ({
    id: u.id,
    name: opts.scope === "NATIONAL" || opts.scope === "PROVINCE" ? `${u.name.split(" ")[0]} ${"•".repeat(2)}` : u.name,
    xp: u.xp,
    level: u.level,
    rank: i + 1,
    avatarUrl: u.avatarUrl,
  }));
}
