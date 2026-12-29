import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    name: "رویش",
    version: "1.0.0",
    description: "پلتفرم هوشمند رشد دانش‌آموز",
    docs: "/api/health",
  });
}
