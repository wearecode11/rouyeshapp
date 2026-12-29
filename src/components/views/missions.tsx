"use client";

import * as React from "react";
import { Target, Check, Plus, RotateCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";

type Mission = {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  xpReward: number;
  type: string;
  proofRequired: boolean;
};

type UserMission = {
  id: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  xpAwarded: number;
  mission: Mission;
};

export function MissionsView({ user }: { user: SessionUser }) {
  const [active, setActive] = React.useState<UserMission[]>([]);
  const [completed, setCompleted] = React.useState<UserMission[]>([]);
  const [available, setAvailable] = React.useState<Mission[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState<"active" | "completed" | "available">("active");
  const [completing, setCompleting] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      const res = await fetch("/api/missions", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setActive(d.active ?? []);
        setCompleted(d.completed ?? []);
        setAvailable(d.available ?? []);
      }
    } catch {}
    setLoading(false);
  }, []);

  React.useEffect(() => { refresh(); }, [refresh]);

  const assign = async (m: Mission) => {
    try {
      const res = await fetch("/api/missions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "assign", missionId: m.id }),
      });
      if (!res.ok) {
        const e = await res.json();
        toast.error(e.error ?? "خطا");
        return;
      }
      toast.success(`مأموریت شروع شد: ${m.title}`);
      refresh();
    } catch {
      toast.error("خطای شبکه");
    }
  };

  const complete = async (um: UserMission) => {
    setCompleting(um.id);
    try {
      const res = await fetch("/api/missions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "complete", missionId: um.mission.id }),
      });
      if (!res.ok) {
        const e = await res.json();
        toast.error(e.error ?? "خطا");
        return;
      }
      const data = await res.json();
      toast.success(`🎉 ${toFa(um.mission.xpReward)} امتیاز! سطح: ${toFa(data.level)}`);
      refresh();
    } catch {
      toast.error("خطای شبکه");
    } finally {
      setCompleting(null);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-3">
        <Skeleton className="h-8 w-48" />
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">مأموریت‌ها</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              با یک کلیک، مأموریت را تکمیل کن و امتیاز بگیر.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={refresh} className="h-8 w-8 p-0">
            <RotateCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Tabs — minimal */}
      <div className="flex items-center gap-1 mb-4 border-b">
        {([
          { k: "active", label: "امروز", count: active.length },
          { k: "completed", label: "انجام‌شده", count: completed.length },
          { k: "available", label: "همه", count: available.length },
        ] as const).map((t) => (
          <button
            key={t.k}
            onClick={() => setTab(t.k)}
            className={cn(
              "px-3 py-2 text-sm border-b-2 -mb-px transition-colors",
              tab === t.k
                ? "border-foreground text-foreground font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
            <span className="mr-1.5 text-[10px] text-muted-foreground">{toFa(t.count)}</span>
          </button>
        ))}
      </div>

      {/* Active missions — checklist style */}
      {tab === "active" && (
        active.length === 0 ? (
          <EmptyState
            text="مأموریت فعالی نداری"
            desc="از تب «همه» یک مأموریت جدید شروع کن."
            action={() => setTab("available")}
            actionLabel="انتخاب مأموریت"
          />
        ) : (
          <div className="space-y-2">
            {active.map((um) => (
              <MissionChecklistItem
                key={um.id}
                um={um}
                onComplete={() => complete(um)}
                completing={completing === um.id}
              />
            ))}
          </div>
        )
      )}

      {/* Completed missions */}
      {tab === "completed" && (
        completed.length === 0 ? (
          <EmptyState text="هنوز مأموریتی کامل نکرده‌ای" />
        ) : (
          <div className="space-y-2">
            {completed.map((um) => (
              <Card key={um.id} className="p-3 flex items-center gap-3 opacity-60">
                <div className="w-5 h-5 rounded-md bg-foreground text-background flex items-center justify-center shrink-0">
                  <Check className="h-3 w-3" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm line-through">{um.mission.title}</div>
                  <div className="text-[11px] text-muted-foreground">
                    +{toFa(um.xpAwarded || um.mission.xpReward)} امتیاز
                    {um.completedAt && ` • ${new Date(um.completedAt).toLocaleDateString("fa-IR")}`}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {/* Available missions */}
      {tab === "available" && (
        available.length === 0 ? (
          <EmptyState text="مأموریت جدیدی موجود نیست" />
        ) : (
          <div className="space-y-2">
            {available.map((m) => {
              const isActive = active.some((a) => a.mission.id === m.id);
              const isDone = completed.some((c) => c.mission.id === m.id);
              return (
                <Card key={m.id} className="p-3 flex items-center gap-3">
                  <div className={cn(
                    "w-5 h-5 rounded-md border flex items-center justify-center shrink-0",
                    isDone && "bg-foreground text-background border-foreground",
                    isActive && "border-dashed border-foreground/50"
                  )}>
                    {isDone && <Check className="h-3 w-3" />}
                    {isActive && !isDone && <div className="w-1.5 h-1.5 rounded-full bg-foreground/50" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium">{m.title}</div>
                    <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{m.description}</div>
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                      <span>+{toFa(m.xpReward)} امتیاز</span>
                      <span>•</span>
                      <span>{missionTypeLabel(m.type)}</span>
                      <span>•</span>
                      <span>{difficultyLabel(m.difficulty)}</span>
                    </div>
                  </div>
                  {!isActive && !isDone && (
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => assign(m)}>
                      <Plus className="h-3 w-3 ml-1" />
                      شروع
                    </Button>
                  )}
                  {isActive && !isDone && (
                    <span className="text-[10px] text-muted-foreground">در حال انجام</span>
                  )}
                </Card>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}

function MissionChecklistItem({
  um,
  onComplete,
  completing,
}: {
  um: UserMission;
  onComplete: () => void;
  completing: boolean;
}) {
  const [checked, setChecked] = React.useState(false);

  const handleCheck = () => {
    if (completing) return;
    setChecked(true);
    // Small delay for the visual feedback
    setTimeout(() => onComplete(), 200);
  };

  return (
    <Card className={cn("p-3 flex items-center gap-3 transition-all", checked && "bg-secondary/60")}>
      <button
        onClick={handleCheck}
        disabled={completing}
        className={cn(
          "w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-all",
          checked
            ? "bg-foreground border-foreground text-background"
            : "border-border hover:border-foreground",
          completing && "opacity-50"
        )}
        aria-label="تکمیل مأموریت"
      >
        {checked && <Check className="h-4 w-4 animate-fade-in" />}
        {completing && !checked && (
          <div className="h-3 w-3 rounded-full border-2 border-foreground border-t-transparent animate-spin" />
        )}
      </button>
      <div className="flex-1 min-w-0">
        <div className={cn("text-sm font-medium", checked && "line-through text-muted-foreground")}>
          {um.mission.title}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">{um.mission.description}</div>
        <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
          <span>+{toFa(um.mission.xpReward)} امتیاز</span>
          <span>•</span>
          <span>{missionTypeLabel(um.mission.type)}</span>
        </div>
      </div>
    </Card>
  );
}

function EmptyState({
  text,
  desc,
  action,
  actionLabel,
}: {
  text: string;
  desc?: string;
  action?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="text-center py-12">
      <div className="inline-flex w-12 h-12 rounded-full bg-secondary items-center justify-center mb-3 text-muted-foreground">
        <Target className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium">{text}</p>
      {desc && <p className="text-xs text-muted-foreground mt-1">{desc}</p>}
      {action && actionLabel && (
        <Button size="sm" variant="outline" className="mt-4" onClick={action}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

function missionTypeLabel(type: string): string {
  const map: Record<string, string> = {
    DAILY: "روزانه",
    WEEKLY: "هفتگی",
    MONTHLY: "ماهانه",
    SEASONAL: "فصلی",
    SCHOOL: "مدرسه‌ای",
    NATIONAL: "ملی",
  };
  return map[type] ?? type;
}

function difficultyLabel(d: string): string {
  const map: Record<string, string> = {
    EASY: "آسان",
    MEDIUM: "متوسط",
    HARD: "سخت",
  };
  return map[d] ?? d;
}
