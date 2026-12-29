import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { awardXP } from "@/lib/gamification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/prayer
 * Returns the full catalog of prayer lessons with their steps,
 * plus the current user's per-lesson progress (completed step indices + completion flag).
 */
export async function GET() {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const [lessons, progressRows] = await Promise.all([
    db.prayerLesson.findMany({
      orderBy: { order: "asc" },
      include: { steps: { orderBy: { order: "asc" } } },
    }),
    db.prayerProgress.findMany({ where: { userId: user.id } }),
  ]);

  const progressMap = new Map(
    progressRows.map((p) => [
      p.lessonId,
      {
        completedSteps: parseStepIndices(p.completedSteps),
        completed: p.completed,
      },
    ]),
  );

  return NextResponse.json({
    lessons: lessons.map((l) => ({
      id: l.id,
      slug: l.slug,
      title: l.title,
      description: l.description,
      category: l.category,
      prayerName: l.prayerName,
      rakatCount: l.rakatCount,
      timeOfDay: l.timeOfDay,
      order: l.order,
      iconName: l.iconName,
      imageUrl: l.imageUrl,
      steps: l.steps.map((s) => ({
        id: s.id,
        order: s.order,
        title: s.title,
        description: s.description,
        arabicText: s.arabicText,
        translit: s.translit,
        translation: s.translation,
        tip: s.tip,
      })),
      progress: progressMap.get(l.id) ?? { completedSteps: [], completed: false },
    })),
  });
}

/**
 * POST /api/prayer { lessonId, completedSteps }
 * Records the user's progress for a lesson. If all steps are completed,
 * marks the lesson as completed and awards XP (once per lesson).
 */
export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const lessonId = typeof body.lessonId === "string" ? body.lessonId : null;
  const completedStepsRaw = Array.isArray(body.completedSteps)
    ? body.completedSteps
    : [];

  if (!lessonId) {
    return NextResponse.json(
      { error: "شناسهٔ درس الزامی است" },
      { status: 400 },
    );
  }

  // Normalize step indices (dedup + int)
  const completedSteps = Array.from(
    new Set(completedStepsRaw.map((n: any) => Math.max(0, parseInt(n, 10)).toString())),
  ).sort((a, b) => Number(a) - Number(b));

  const lesson = await db.prayerLesson.findUnique({
    where: { id: lessonId },
    include: { steps: { orderBy: { order: "asc" } } },
  });

  if (!lesson) {
    return NextResponse.json({ error: "درس یافت نشد" }, { status: 404 });
  }

  const totalSteps = lesson.steps.length;
  const justCompleted = totalSteps > 0 && completedSteps.length >= totalSteps;

  const existing = await db.prayerProgress.findUnique({
    where: { userId_lessonId: { userId: user.id, lessonId } },
  });

  const wasAlreadyCompleted = existing?.completed ?? false;

  const data = {
    completedSteps: JSON.stringify(completedSteps),
    completed: justCompleted || wasAlreadyCompleted,
  };

  const upserted = await db.prayerProgress.upsert({
    where: { userId_lessonId: { userId: user.id, lessonId } },
    update: data,
    create: { userId: user.id, lessonId, ...data },
  });

  // Award XP only on the transition into "just completed" state.
  let xpAwarded = 0;
  if (justCompleted && !wasAlreadyCompleted) {
    xpAwarded = 25;
    try {
      await awardXP({
        userId: user.id,
        amount: xpAwarded,
        reason: `تکمیل درس نماز: ${lesson.title}`,
        category: "PRAYER",
        refType: "prayer_lesson",
        refId: lesson.id,
      });
    } catch {
      // Don't fail the request if XP awarding fails.
      xpAwarded = 0;
    }
  }

  return NextResponse.json({
    ok: true,
    lessonId,
    completed: upserted.completed,
    completedSteps,
    totalSteps,
    xpAwarded,
  });
}

function parseStepIndices(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((n) => String(n));
  } catch {
    return [];
  }
}
