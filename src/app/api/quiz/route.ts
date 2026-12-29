import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const where: any = { isPublished: true };
  if (category) where.category = category;
  const quizzes = await db.quiz.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({
    quizzes: quizzes.map((q) => ({
      id: q.id,
      title: q.title,
      description: q.description,
      category: q.category,
      difficulty: q.difficulty,
      questionCount: q.questionCount,
    })),
  });
}

export async function POST(req: NextRequest) {
  // submit quiz attempt
  const { quizId, userId, answers } = await req.json();
  if (!quizId || !userId || !Array.isArray(answers)) {
    return NextResponse.json({ error: "پارامترهای نامعتبر" }, { status: 400 });
  }
  const quiz = await db.quiz.findUnique({ where: { id: quizId } });
  if (!quiz) return NextResponse.json({ error: "آزمون یافت نشد" }, { status: 404 });
  const questions = JSON.parse(quiz.questions) as { q: string; options: string[]; answer: number }[];
  let score = 0;
  answers.forEach((a: number, i: number) => {
    if (questions[i] && a === questions[i].answer) score++;
  });
  const attempt = await db.quizAttempt.create({
    data: {
      userId,
      quizId,
      answers: JSON.stringify(answers),
      score,
      total: questions.length,
      passed: score >= Math.ceil(questions.length * 0.6),
    },
  });
  // award XP
  const { awardXP } = await import("@/lib/gamification");
  const xpResult = await awardXP({
    userId,
    amount: score * 5,
    reason: `نتیجه آزمون: ${quiz.title}`,
    category: quiz.category,
    refType: "quiz",
    refId: attempt.id,
  });
  return NextResponse.json({ ok: true, score, total: questions.length, passed: attempt.passed, xp: xpResult.xp });
}
