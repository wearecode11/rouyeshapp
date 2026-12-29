import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const settings = await db.systemSetting.findMany();
  const flags = await db.featureFlag.findMany();
  return NextResponse.json({
    settings: settings.reduce(
      (acc, s) => ({ ...acc, [s.key]: s.value }),
      {} as Record<string, string>
    ),
    flags: flags.map((f) => ({ key: f.key, label: f.label, description: f.description, enabled: f.enabled })),
  });
}
