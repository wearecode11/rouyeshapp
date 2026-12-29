"use client";

import * as React from "react";
import {
  Flame, Star, TreePine, Trophy, RefreshCw,
  Award, Target, ShieldCheck, Globe, Lock as LockIcon,
  Heart, Shield,
  Palette, Calendar, Inbox, Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useHashRoute } from "@/hooks/use-hash-route";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

type DashboardData = {
  user: SessionUser;
  levelProgress: { current: number; needed: number; pct: number };
  missions: any[];
  badges: any[];
  recentXp: any[];
  notifications: any[];
  ayahOfTheDay: any;
  quranProgress: any[];
  announcements: any[];
  leaderboard: any[];
  weeklyXp: { day: string; xp: number }[];
  prayerCompletedCount: number;
  isStaff: boolean;
};

type PortfolioItem = {
  id: string;
  type: string;
  title: string;
  description: string | null;
  content: string | null;
  imageUrl: string | null;
  isPublic: boolean;
  createdAt: string;
};

const TYPE_META: Record<string, { label: string; emoji: string }> = {
  POEM: { label: "شعر", emoji: "📝" },
  PAINTING: { label: "نقاشی", emoji: "🎨" },
  VIDEO: { label: "ویدیو", emoji: "🎬" },
  ESSAY: { label: "انشا", emoji: "📄" },
  RECITATION: { label: "قرائت", emoji: "🎙" },
  PHOTO: { label: "عکس", emoji: "📷" },
  PROJECT: { label: "پروژه", emoji: "🔧" },
  SOCIAL: { label: "اجتماعی", emoji: "🤝" },
};

const ROLE_LABEL: Record<string, string> = {
  STUDENT: "دانش‌آموز",
  TEACHER: "معلم",
  PARENT: "والدین",
  ADMIN: "مدیر سیستم",
  DEPUTY: "معاون پرورشی",
  PRINCIPAL: "مدیر مدرسه",
};

function typeMeta(t: string) {
  return TYPE_META[t] ?? { label: t, emoji: "✨" };
}

function formatJalali(dateStr: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
}

function badgeIcon(iconName: string): string {
  const map: Record<string, string> = {
    "footprints": "👣",
    "book-open": "📖",
    "sparkles": "✨",
    "flame": "🔥",
    "palette": "🎨",
    "graduation-cap": "🎓",
    "award": "🏆",
    "heart-handshake": "🤝",
    "trophy": "🏆",
    "star": "⭐",
    "tree-pine": "🌳",
    "target": "🎯",
    "brain": "🧠",
    "heart": "❤️",
  };
  return map[iconName] ?? "🏅";
}

export function ProfileView({ user }: { user: SessionUser }) {
  const { navigate } = useHashRoute();
  const [dash, setDash] = React.useState<DashboardData | null>(null);
  const [portfolio, setPortfolio] = React.useState<PortfolioItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState("portfolio");

  const [privacy, setPrivacy] = React.useState({
    publicProfile: true,
    showInLeaderboard: true,
    parentAccess: false,
  });

  React.useEffect(() => {
    const saved = localStorage.getItem("rouyesh:profile:privacy");
    if (saved) {
      try { setPrivacy(JSON.parse(saved)); } catch {}
    }
  }, []);

  const updatePrivacy = (key: keyof typeof privacy, value: boolean) => {
    const next = { ...privacy, [key]: value };
    setPrivacy(next);
    localStorage.setItem("rouyesh:profile:privacy", JSON.stringify(next));
    toast({ title: "تنظیمات ذخیره شد" });
  };

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, pRes] = await Promise.all([
        fetch("/api/dashboard", { cache: "no-store" }),
        fetch("/api/portfolio", { cache: "no-store" }),
      ]);
      if (dRes.ok) setDash(await dRes.json());
      if (pRes.ok) {
        const pdata = await pRes.json();
        setPortfolio(pdata.items ?? []);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { refresh(); }, [refresh]);

  if (loading || !dash) {
    return (
      <div className="p-4 lg:p-6 space-y-4">
        <Skeleton className="h-44 rounded-lg" />
        <Skeleton className="h-12" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  const lp = dash.levelProgress;
  const totalBadges = dash.badges.length;
  const initials = user.name.split(" ").slice(0, 2).map((p) => p[0]).join("");

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-5xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex flex-col md:flex-row gap-4 md:items-end">
          <div className="relative shrink-0">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl bg-secondary flex items-center justify-center text-3xl font-bold ring-4 ring-background">
              {initials || "؟"}
            </div>
            <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-foreground text-background flex items-center justify-center text-[10px] font-bold border-2 border-background">
              {toFa(user.level)}
            </div>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold">{user.name}</h1>
              <Badge variant="secondary">{ROLE_LABEL[user.role] ?? user.role}</Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1" dir="ltr">{user.email}</p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={refresh}>
            <RefreshCw className="h-3.5 w-3.5" />
            به‌روزرسانی
          </Button>
        </div>

        {/* Stats */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={<Star className="h-4 w-4" />} label="امتیاز رشد" value={toFa(user.xp)} />
          <StatCard icon={<Trophy className="h-4 w-4" />} label="سطح" value={toFa(user.level)} />
          <StatCard icon={<Flame className="h-4 w-4" />} label="روز پیاپی" value={toFa(user.streak)} />
          <StatCard icon={<TreePine className="h-4 w-4" />} label="رشد من" value={`${toFa(user.growthScore)}٪`} />
        </div>

        {/* Level progress */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
            <span>پیشرفت تا سطح بعد</span>
            <span>{toFa(lp.current)} / {toFa(lp.needed)} امتیاز</span>
          </div>
          <Progress value={lp.pct} className="h-2" />
        </div>
      </Card>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full max-w-2xl overflow-x-auto">
          <TabsTrigger value="portfolio" className="gap-1.5">
            <Palette className="h-4 w-4" />
            نمونه‌کارها
          </TabsTrigger>
          <TabsTrigger value="badges" className="gap-1.5">
            <Award className="h-4 w-4" />
            نشان‌ها
          </TabsTrigger>
          <TabsTrigger value="activities" className="gap-1.5">
            <Target className="h-4 w-4" />
            فعالیت‌ها
          </TabsTrigger>
          <TabsTrigger value="privacy" className="gap-1.5">
            <ShieldCheck className="h-4 w-4" />
            حریم خصوصی
          </TabsTrigger>
        </TabsList>

        {/* Portfolio tab */}
        <TabsContent value="portfolio" className="mt-4">
          {portfolio.length === 0 ? (
            <Card className="p-10 text-center">
              <div className="inline-flex w-14 h-14 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-3">
                <Inbox className="h-7 w-7" />
              </div>
              <p className="text-sm font-medium">هنوز نمونه‌کاری ثبت نکرده‌ای.</p>
              <Button size="sm" className="mt-3" onClick={() => navigate("portfolio")}>
                افزودن اولین نمونه‌کار
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {portfolio.map((item) => {
                const tm = typeMeta(item.type);
                return (
                  <Card key={item.id} className="p-3 flex items-start gap-3 hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate("portfolio")}>
                    <div className="w-12 h-12 rounded-lg bg-secondary flex items-center justify-center text-2xl shrink-0">
                      {tm.emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px]">{tm.label}</Badge>
                        {item.isPublic ? (
                          <Globe className="h-3 w-3 text-muted-foreground" />
                        ) : (
                          <LockIcon className="h-3 w-3 text-muted-foreground" />
                        )}
                      </div>
                      <p className="font-semibold text-sm mt-1 line-clamp-1">{item.title}</p>
                      {item.description && (
                        <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{item.description}</p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1 inline-flex items-center gap-0.5">
                        <Calendar className="h-2.5 w-2.5" />
                        {formatJalali(item.createdAt)}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Badges tab */}
        <TabsContent value="badges" className="mt-4">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-muted-foreground" />
                <h3 className="font-bold">نشان‌های من</h3>
                <Badge variant="secondary">{toFa(totalBadges)} نشان</Badge>
              </div>
            </div>
            {totalBadges === 0 ? (
              <div className="text-center py-8">
                <div className="inline-flex w-14 h-14 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-3">
                  <Award className="h-7 w-7" />
                </div>
                <p className="text-sm font-medium">هنوز نشان‌ای نگرفته‌ای.</p>
                <p className="text-xs text-muted-foreground mt-1">با انجام مأموریت‌ها نشان جمع‌کن!</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {dash.badges.map((ub: any) => {
                  const b = ub.badge ?? ub;
                  return (
                    <div
                      key={ub.id ?? b.id}
                      className="relative rounded-lg border bg-card p-3 text-center hover:shadow-md transition-shadow"
                    >
                      <div className="w-14 h-14 mx-auto rounded-full bg-secondary flex items-center justify-center text-2xl">
                        {badgeIcon(b.icon ?? "")}
                      </div>
                      <p className="font-semibold text-xs mt-2 line-clamp-1">{b.name}</p>
                      <p className="text-[10px] text-muted-foreground line-clamp-2 mt-0.5">{b.description}</p>
                      {ub.awardedAt && (
                        <p className="text-[9px] text-muted-foreground mt-1 inline-flex items-center gap-0.5 justify-center">
                          <Sparkles className="h-2.5 w-2.5" />
                          {formatJalali(ub.awardedAt)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Activities tab */}
        <TabsContent value="activities" className="mt-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Target className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-bold">فعالیت‌های اخیر</h3>
            </div>
            {dash.recentXp.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">هنوز فعالیتی ثبت نشده.</p>
            ) : (
              <div className="space-y-1.5">
                {dash.recentXp.map((tx: any) => (
                  <div key={tx.id} className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-secondary">
                    <div className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold",
                      tx.amount > 0 ? "bg-foreground text-background" : "bg-destructive/15 text-destructive"
                    )}>
                      {tx.amount > 0 ? "+" : ""}{toFa(tx.amount)}
                    </div>
                    <div className="flex-1 text-sm">{tx.reason}</div>
                    <Badge variant="outline" className="text-[10px]">{tx.category}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Privacy tab */}
        <TabsContent value="privacy" className="mt-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-bold">تنظیمات حریم خصوصی</h3>
            </div>
            <div className="space-y-3">
              <PrivacyRow
                icon={<Globe className="h-4 w-4" />}
                title="نمایش پروفایل عمومی"
                desc="سایر دانش‌آموزان می‌توانند پروفایل و نمونه‌کارهای عمومی تو را ببینند."
                checked={privacy.publicProfile}
                onChange={(v) => updatePrivacy("publicProfile", v)}
              />
              <PrivacyRow
                icon={<Trophy className="h-4 w-4" />}
                title="نمایش در رتبه‌بندی"
                desc="نامت در رتبه‌بندی مدرسه، استان و کشور نمایش داده شود."
                checked={privacy.showInLeaderboard}
                onChange={(v) => updatePrivacy("showInLeaderboard", v)}
              />
              <PrivacyRow
                icon={<Heart className="h-4 w-4" />}
                title="دسترسی والدین"
                desc="پدر یا مادرت می‌توانند پیشرفت تحصیلی و پرورشی تو را ببینند."
                checked={privacy.parentAccess}
                onChange={(v) => updatePrivacy("parentAccess", v)}
              />
            </div>
            <div className="mt-4 rounded-lg bg-secondary border p-3 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                اطلاعات شما طبق سیاست حریم خصوصی رویش نگهداری می‌شود و در اختیار اشخاص ثالث قرار نمی‌گیرد.
              </p>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mb-1">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}

function PrivacyRow({ icon, title, desc, checked, onChange }: {
  icon: React.ReactNode; title: string; desc: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border p-3">
      <div className="flex items-start gap-2">
        <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground shrink-0">
          {icon}
        </div>
        <div>
          <p className="font-medium text-sm">{title}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 max-w-md">{desc}</p>
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
