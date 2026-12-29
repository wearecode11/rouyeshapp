"use client";

import * as React from "react";
import {
  TreePine,
  Sparkles,
  TrendingUp,
  Flame,
  Star,
  Info,
  Trophy,
  Target,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { toFa } from "@/lib/quran-data";
import type { SessionUser } from "@/hooks/use-session";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

// ─── Types ────────────────────────────────────────────────────────

type Branch = {
  id: string;
  label: string;
  emoji: string;
};

// ─── Static branch definitions ────────────────────────────────────

const BRANCHES: Branch[] = [
  { id: "spirituality", label: "معنویت", emoji: "🕌" },
  { id: "quran", label: "قرآن", emoji: "📖" },
  { id: "knowledge", label: "دانش", emoji: "🧠" },
  { id: "ethics", label: "اخلاق", emoji: "❤️" },
  { id: "social", label: "مسئولیت اجتماعی", emoji: "🤝" },
  { id: "art", label: "هنر", emoji: "🎨" },
  { id: "sports", label: "ورزش", emoji: "🏃" },
  { id: "creativity", label: "خلاقیت", emoji: "💡" },
  { id: "communication", label: "مهارت ارتباطی", emoji: "🗣️" },
  { id: "goal", label: "هدف‌گذاری", emoji: "🎯" },
];

// ─── Helpers ──────────────────────────────────────────────────────

function branchScore(branchId: string, user: SessionUser): number {
  const base = user.growthScore;
  let seed = 0;
  for (let i = 0; i < branchId.length; i++) {
    seed = (seed + branchId.charCodeAt(i)) % 31;
  }
  const streakBias = (user.streak % 7) - 3;
  const v = Math.max(5, Math.min(100, Math.round(base + seed - 14 + streakBias)));
  return v;
}

function rankLabel(score: number): string {
  if (score >= 85) return "درخشان";
  if (score >= 65) return "رویا";
  if (score >= 40) return "در حال رشد";
  if (score >= 20) return "نوپا";
  return "جوانه";
}

// ─── Component ────────────────────────────────────────────────────

export function GrowthTreeView({ user }: { user: SessionUser }) {
  const growthPct = Math.max(0, Math.min(100, Math.round(user.growthScore)));

  const branchesWithScores = React.useMemo(
    () => BRANCHES.map((b) => ({ ...b, score: branchScore(b.id, user) })),
    [user]
  );

  const avgBranch = Math.round(
    branchesWithScores.reduce((s, b) => s + b.score, 0) / branchesWithScores.length
  );

  const topBranches = React.useMemo(
    () => [...branchesWithScores].sort((a, b) => b.score - a.score).slice(0, 3),
    [branchesWithScores]
  );

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-6xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <Card className="p-5 lg:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="grid size-12 lg:size-14 place-items-center rounded-lg bg-secondary">
              <TreePine className="size-6 lg:size-7" />
            </div>
            <div>
              <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">درخت رشد من</h1>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                مسیر رشد همه‌جانبه‌ات را ببین
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 md:gap-3">
            <HeroStat icon={Star} label="امتیاز کل" value={toFa(user.xp)} />
            <HeroStat icon={Trophy} label="سطح" value={toFa(user.level)} />
            <HeroStat icon={Flame} label="روز پیاپی" value={toFa(user.streak)} />
          </div>
        </div>
      </Card>

      {/* Gauge + tree */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Big gauge */}
        <div className="lg:col-span-5">
          <Card className="p-6 h-full">
            <div className="relative flex flex-col items-center text-center gap-3">
              <Gauge value={growthPct} />
              <div>
                <div className="text-xl font-bold">
                  رشد من: {toFa(growthPct)}٪
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  میانگین شاخه‌ها: {toFa(avgBranch)}٪
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-1.5 mt-2">
                {topBranches.map((b) => (
                  <Badge key={b.id} variant="outline" className="gap-1">
                    <span aria-hidden>{b.emoji}</span>
                    {b.label} · {toFa(b.score)}٪
                  </Badge>
                ))}
              </div>

              <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles className="size-3" />
                قوی‌ترین شاخه‌هایت این‌ها هستند
              </div>
            </div>
          </Card>
        </div>

        {/* Tree visualization */}
        <div className="lg:col-span-7">
          <Card className="p-5 lg:p-6 h-full">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="grid size-8 place-items-center rounded-md bg-secondary">
                  <TreePine className="size-4" />
                </div>
                <h2 className="font-bold">شاخه‌های درخت</h2>
              </div>
              <Badge variant="secondary" className="gap-1">
                <Target className="size-3" />
                {toFa(BRANCHES.length)} شاخه
              </Badge>
            </div>

            {/* Mobile / sm: vertical stack with side trunk */}
            <div className="relative space-y-3 sm:hidden">
              <div className="absolute top-2 bottom-2 right-4 w-0.5 bg-border" />
              {branchesWithScores.map((b, i) => (
                <BranchCardMobile key={b.id} branch={b} index={i} />
              ))}
            </div>

            {/* Desktop: grid layout */}
            <div className="hidden sm:grid sm:grid-cols-2 gap-3">
              {branchesWithScores.map((b, i) => (
                <BranchCardDesktop key={b.id} branch={b} index={i} />
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Footer disclaimer */}
      <Card className="p-4">
        <div className="flex items-start gap-3 text-muted-foreground">
          <Info className="size-5 mt-0.5 shrink-0" />
          <p className="text-sm leading-relaxed">
            این شاخص‌ها صرفاً ابزاری برای رشد شخصی هستند — نه ابزار قضاوت.
            مهم‌ترین چیز، تلاش خودت برای بهتر شدن است؛ نه عددِ نهایی.
          </p>
        </div>
      </Card>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────

function HeroStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Star;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2 flex items-center gap-2">
      <div className="grid size-7 place-items-center rounded-md bg-secondary">
        <Icon className="size-4" />
      </div>
      <div className="leading-tight">
        <div className="text-[10px] text-muted-foreground">{label}</div>
        <div className="font-bold tabular-nums">{value}</div>
      </div>
    </div>
  );
}

function Gauge({ value }: { value: number }) {
  const size = 200;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = c * (1 - pct / 100);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        {/* track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-secondary"
        />
        {/* progress */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="text-foreground transition-[stroke-dashoffset] duration-1000 ease-out"
        />
      </svg>
      {/* center label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-5xl font-extrabold tabular-nums">
          {toFa(pct)}٪
        </div>
        <div className="text-xs text-muted-foreground mt-1">رشد کلی</div>
      </div>
    </div>
  );
}

function BranchCardDesktop({ branch, index }: { branch: Branch & { score: number }; index: number }) {
  const rank = rankLabel(branch.score);
  return (
    <div
      className={cn(
        "rounded-lg border bg-card p-3 transition-colors hover:bg-secondary/60",
        "animate-fade-in"
      )}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-center gap-2.5">
        <div className="grid size-9 place-items-center rounded-md bg-secondary text-base leading-none shrink-0">
          <span aria-hidden>{branch.emoji}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm truncate">{branch.label}</span>
            <span className="font-bold tabular-nums text-sm shrink-0">
              {toFa(branch.score)}٪
            </span>
          </div>
          <div className="relative mt-1.5 h-2 rounded-full bg-secondary overflow-hidden">
            <div
              className="absolute inset-y-0 right-0 rounded-full bg-foreground transition-[width] duration-700 ease-out"
              style={{ width: `${branch.score}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
              {rank}
            </Badge>
            {branch.score >= 85 && (
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <TrendingUp className="size-3" />
                درخشان
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function BranchCardMobile({ branch, index }: { branch: Branch & { score: number }; index: number }) {
  const rank = rankLabel(branch.score);
  return (
    <div
      className="relative pr-10 animate-fade-in"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      {/* node on trunk */}
      <div className="absolute right-4 top-3 -translate-y-0 translate-x-1/2 size-3 rounded-full bg-foreground ring-2 ring-background" />
      <div className="rounded-lg border bg-card p-3">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-md bg-secondary text-base leading-none shrink-0">
            <span aria-hidden>{branch.emoji}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm truncate">{branch.label}</span>
              <span className="font-bold tabular-nums text-sm shrink-0">
                {toFa(branch.score)}٪
              </span>
            </div>
            <div className="relative mt-1.5 h-2 rounded-full bg-secondary overflow-hidden">
              <div
                className="absolute inset-y-0 right-0 rounded-full bg-foreground transition-[width] duration-700 ease-out"
                style={{ width: `${branch.score}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">
                {rank}
              </Badge>
              {branch.score >= 85 && (
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <TrendingUp className="size-3" />
                  درخشان
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
