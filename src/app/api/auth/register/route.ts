import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { setSession } from "@/lib/session";
import type { Role } from "@prisma/client";

export async function POST(req: NextRequest) {
  try {
    const { name, email, password, role, grade, schoolCode } = await req.json();

    // Validation
    if (!name || typeof name !== "string" || name.trim().length < 3) {
      return NextResponse.json({ error: "نام باید حداقل ۳ کاراکتر باشد" }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "ایمیل معتبر وارد کنید" }, { status: 400 });
    }
    if (!password || password.length < 6) {
      return NextResponse.json({ error: "گذرواژه باید حداقل ۶ کاراکتر باشد" }, { status: 400 });
    }

    // Allowable roles for self-registration: STUDENT, PARENT, TEACHER
    const allowedRoles: Role[] = ["STUDENT", "PARENT", "TEACHER"];
    const userRole: Role = (allowedRoles.includes(role as Role) ? role : "STUDENT") as Role;

    // Check duplicate
    const existing = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (existing) {
      return NextResponse.json({ error: "این ایمیل قبلاً ثبت شده. وارد شوید." }, { status: 409 });
    }

    // Find school by code (optional)
    let schoolId: string | null = null;
    let classId: string | null = null;
    if (schoolCode && userRole === "STUDENT") {
      const school = await db.school.findUnique({ where: { code: String(schoolCode) } });
      if (school) {
        schoolId = school.id;
        // try to find a class with matching grade
        if (grade) {
          const cls = await db.class.findFirst({
            where: { schoolId: school.id, grade: Number(grade) },
          });
          if (cls) classId = cls.id;
        }
      }
    }

    // Hash password (simple hash for demo — in production use bcrypt/argon2)
    const passwordHash = `demo:${password}`;

    const user = await db.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        passwordHash,
        role: userRole,
        schoolId,
        classId,
        grade: grade ? Number(grade) : null,
        isActive: true,
        onboardedAt: new Date(),
      },
    });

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
    console.error("register error", e);
    return NextResponse.json({ error: "خطا در ثبت‌نام. دوباره تلاش کنید." }, { status: 500 });
  }
}
