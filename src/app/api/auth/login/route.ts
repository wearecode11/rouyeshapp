import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setSession } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: "ایمیل و گذرواژه الزامی است" }, { status: 400 });
    }
    const user = await db.user.findUnique({
      where: { email: String(email).toLowerCase().trim() },
    });
    if (!user || !user.isActive) {
      return NextResponse.json({ error: "اطلاعات وارد شده صحیح نیست" }, { status: 401 });
    }

    // Accept both demo accounts (passwordHash = "demo") and registered users (passwordHash = "demo:PASSWORD")
    const validPassword = user.passwordHash === "demo" || user.passwordHash === `demo:${password}`;
    if (!validPassword) {
      return NextResponse.json({ error: "اطلاعات وارد شده صحیح نیست" }, { status: 401 });
    }

    await setSession(user.id);
    return NextResponse.json({
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (e) {
    return NextResponse.json({ error: "خطای سرور در ورود" }, { status: 500 });
  }
}
