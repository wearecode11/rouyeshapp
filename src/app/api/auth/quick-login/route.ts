import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setSession } from "@/lib/session";
import { touchStreak } from "@/lib/gamification";

const QUICK_ACCOUNTS: Record<string, { email: string; label: string }> = {
  admin: { email: "admin@rouyesh.ir", label: "مدیر ارشد" },
  deputy: { email: "deputy@rouyesh.ir", label: "معاون پرورشی" },
  teacher: { email: "teacher@rouyesh.ir", label: "معلم" },
  student: { email: "ali@rouyesh.ir", label: "دانش‌آموز (علی)" },
  sara: { email: "sara@rouyesh.ir", label: "دانش‌آموز (سارا)" },
};

export async function POST(req: NextRequest) {
  try {
    const { role } = await req.json();
    const account = QUICK_ACCOUNTS[role as string];
    if (!account) {
      return NextResponse.json({ error: "نقش نامعتبر" }, { status: 400 });
    }
    const user = await db.user.findUnique({ where: { email: account.email } });
    if (!user) return NextResponse.json({ error: "حساب یافت نشد" }, { status: 404 });
    await setSession(user.id);
    await touchStreak(user.id);
    return NextResponse.json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch {
    return NextResponse.json({ error: "خطا" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ accounts: QUICK_ACCOUNTS });
}
