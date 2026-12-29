"use client";

import * as React from "react";
import {
  Shield,
  Users,
  School,
  Activity,
  Brain,
  Server,
  AlertTriangle,
  RefreshCw,
  Plus,
  BookOpen,
  FileText,
  Database,
  CheckCircle2,
  XCircle,
  KeyRound,
  Cpu,
  MessageSquare,
  Sparkles,
  ChevronLeft,
  Hash,
  Zap,
  TrendingUp,
  TrendingDown,
  Clock,
  ScrollText,
  Layers,
  Info,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { toFa } from "@/lib/quran-data";
import type { SessionUser } from "@/hooks/use-session";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
type ProviderKind = "OPENAI_COMPATIBLE" | "ANTHROPIC" | "GOOGLE" | "OLLAMA" | "CUSTOM";

interface AdminProvider {
  id: string;
  name: string;
  kind: string;
  model: string;
  isActive: boolean;
  priority: number;
  agentsCount: number;
  requestsCount: number;
  hasKey: boolean;
}

interface AdminAgent {
  id: string;
  name: string;
  slug: string;
  model: string | null;
  temperature: number;
  isActive: boolean;
  version: number;
  conversationsCount: number;
  requestsCount: number;
}

interface AuditLog {
  id: string;
  action: string;
  target: string | null;
  actor: string | null;
  createdAt: string;
}

interface WeeklyPoint {
  day: string;
  requests: number;
  tokensIn: number;
  tokensOut: number;
}

interface AdminData {
  metrics: {
    totalStudents: number;
    totalTeachers: number;
    totalSchools: number;
    totalConversations: number;
    totalAiRequests: number;
    aiRequestsToday: number;
    aiErrors: number;
    totalMissions: number;
    totalBadges: number;
    totalQuizzes: number;
    totalActivities: number;
    totalDocuments: number;
    totalKbs: number;
  };
  providers: AdminProvider[];
  agents: AdminAgent[];
  recentAudit: AuditLog[];
  weeklyData: WeeklyPoint[];
  errorRate: number;
}

interface SettingsData {
  settings: Record<string, string>;
  flags: { key: string; label: string; description: string | null; enabled: boolean }[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return "همین الان";
  if (minutes < 60) return `${toFa(minutes)} دقیقه پیش`;
  if (hours < 24) return `${toFa(hours)} ساعت پیش`;
  return `${toFa(days)} روز پیش`;
}

function actionLabel(action: string): { label: string; tone: "neutral" | "info" | "warn" | "danger" } {
  const map: Record<string, { label: string; tone: "neutral" | "info" | "warn" | "danger" }> = {
    AI_PROVIDER_CREATE: { label: "ایجاد پروایدر هوش مصنوعی", tone: "info" },
    AI_PROVIDER_UPDATE: { label: "ویرایش پروایدر هوش مصنوعی", tone: "info" },
    AI_PROVIDER_DELETE: { label: "حذف پروایدر هوش مصنوعی", tone: "danger" },
    USER_LOGIN: { label: "ورود کاربر", tone: "neutral" },
    USER_LOGOUT: { label: "خروج کاربر", tone: "neutral" },
    USER_CREATE: { label: "ایجاد کاربر", tone: "info" },
    USER_UPDATE: { label: "ویرایش کاربر", tone: "info" },
    MISSION_COMPLETE: { label: "تکمیل مأموریت", tone: "info" },
    BADGE_AWARD: { label: "اعطای نشان", tone: "info" },
    SETTINGS_UPDATE: { label: "به‌روزرسانی تنظیمات", tone: "warn" },
  };
  return map[action] ?? { label: action, tone: "neutral" };
}

const PROVIDER_KIND_LABEL: Record<string, string> = {
  OPENAI_COMPATIBLE: "سازگار با OpenAI",
  ANTHROPIC: "Anthropic",
  GOOGLE: "Google AI",
  OLLAMA: "Ollama (محلی)",
  CUSTOM: "سفارشی",
};

const CAPABILITY_OPTIONS = [
  { value: "chat", label: "گفت‌وگو (Chat)" },
  { value: "vision", label: "تصویر (Vision)" },
  { value: "embeddings", label: "تعبیه (Embeddings)" },
  { value: "tools", label: "ابزارها (Function Calling)" },
];

// ─────────────────────────────────────────────────────────────────────────────
// KPI Card
// ─────────────────────────────────────────────────────────────────────────────
function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  trend,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string;
  trend?: "up" | "down" | "neutral";
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
            {sub && (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                {trend === "up" && <TrendingUp className="size-3" />}
                {trend === "down" && <TrendingDown className="size-3" />}
                {sub}
              </p>
            )}
          </div>
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary">
            <Icon className="size-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Provider form dialog
// ─────────────────────────────────────────────────────────────────────────────
function AddProviderDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    kind: "OPENAI_COMPATIBLE" as ProviderKind,
    baseURL: "",
    apiKey: "",
    model: "",
    priority: "10",
    isActive: true,
    capabilities: ["chat"] as string[],
  });

  const toggleCap = (cap: string) => {
    setForm((f) => ({
      ...f,
      capabilities: f.capabilities.includes(cap)
        ? f.capabilities.filter((c) => c !== cap)
        : [...f.capabilities, cap],
    }));
  };

  const submit = async () => {
    if (!form.name.trim() || !form.baseURL.trim() || !form.model.trim()) {
      toast({ title: "خطا", description: "نام، آدرس و مدل الزامی است.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/ai/providers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          kind: form.kind,
          baseURL: form.baseURL.trim(),
          apiKey: form.apiKey.trim() || undefined,
          model: form.model.trim(),
          isActive: form.isActive,
          priority: Number(form.priority) || 10,
          capabilities: form.capabilities,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "خطا در ایجاد پروایدر");
      toast({
        title: "پروایدر افزوده شد",
        description: `پروایدر «${form.name.trim()}» با موفقیت ایجاد شد.`,
      });
      setForm({
        name: "",
        kind: "OPENAI_COMPATIBLE",
        baseURL: "",
        apiKey: "",
        model: "",
        priority: "10",
        isActive: true,
        capabilities: ["chat"],
      });
      setOpen(false);
      onCreated();
    } catch (e) {
      toast({
        title: "خطا",
        description: (e as Error).message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          افزودن پروایدر
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>افزودن پروایدر هوش مصنوعی</DialogTitle>
          <DialogDescription>
            یک پروایدر جدید برای استفاده در عامل‌های رویش اضافه کنید. کلید API به‌صورت امن ذخیره می‌شود.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 grid gap-1.5">
              <Label htmlFor="p-name">نام پروایدر</Label>
              <Input
                id="p-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="مثلاً Z.ai Production"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-kind">نوع</Label>
              <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v as ProviderKind })}>
                <SelectTrigger id="p-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OPENAI_COMPATIBLE">سازگار با OpenAI</SelectItem>
                  <SelectItem value="ANTHROPIC">Anthropic</SelectItem>
                  <SelectItem value="GOOGLE">Google AI</SelectItem>
                  <SelectItem value="OLLAMA">Ollama (محلی)</SelectItem>
                  <SelectItem value="CUSTOM">سفارشی</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-priority">اولویت</Label>
              <Input
                id="p-priority"
                type="number"
                min={1}
                max={100}
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              />
            </div>
            <div className="col-span-2 grid gap-1.5">
              <Label htmlFor="p-base">آدرس پایه (Base URL)</Label>
              <Input
                id="p-base"
                dir="ltr"
                value={form.baseURL}
                onChange={(e) => setForm({ ...form, baseURL: e.target.value })}
                placeholder="https://api.example.com/v1"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-model">مدل</Label>
              <Input
                id="p-model"
                dir="ltr"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="glm-4.6"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="p-key">کلید API (اختیاری)</Label>
              <Input
                id="p-key"
                type="password"
                dir="ltr"
                value={form.apiKey}
                onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                placeholder="sk-..."
              />
            </div>
          </div>
          <div className="rounded-lg border bg-secondary p-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">قابلیت‌ها</p>
            <div className="grid grid-cols-2 gap-2">
              {CAPABILITY_OPTIONS.map((c) => (
                <label
                  key={c.value}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-secondary/60"
                >
                  <Checkbox
                    checked={form.capabilities.includes(c.value)}
                    onCheckedChange={() => toggleCap(c.value)}
                  />
                  <span>{c.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm font-medium">پروایدر فعال</p>
              <p className="text-xs text-muted-foreground">آیا بلافاصله برای استفاده فعال شود؟</p>
            </div>
            <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={loading}>
            انصراف
          </Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? "در حال ذخیره..." : "ذخیره پروایدر"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Provider table
// ─────────────────────────────────────────────────────────────────────────────
function ProvidersTab({ providers }: { providers: AdminProvider[] }) {
  if (providers.length === 0) {
    return (
      <Card className="p-10">
        <div className="flex flex-col items-center justify-center text-center">
          <Server className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">هنوز پروایدری تعریف نشده است</p>
          <p className="mt-1 text-xs text-muted-foreground">
            برای شروع استفاده از هوش مصنوعی، نخست یک پروایدر اضافه کنید.
          </p>
        </div>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-secondary hover:bg-secondary">
              <TableHead className="text-right">نام پروایدر</TableHead>
              <TableHead className="text-right">نوع</TableHead>
              <TableHead className="text-right">مدل</TableHead>
              <TableHead className="text-center">وضعیت</TableHead>
              <TableHead className="text-center">اولویت</TableHead>
              <TableHead className="text-center">کلید API</TableHead>
              <TableHead className="text-center">عامل‌ها</TableHead>
              <TableHead className="text-center">درخواست‌ها</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {providers.map((p) => (
              <TableRow key={p.id} className="group">
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-secondary">
                      <Server className="size-4" />
                    </div>
                    <span>{p.name}</span>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {PROVIDER_KIND_LABEL[p.kind] ?? p.kind}
                </TableCell>
                <TableCell>
                  <code className="rounded bg-secondary px-1.5 py-0.5 text-xs" dir="ltr">
                    {p.model}
                  </code>
                </TableCell>
                <TableCell className="text-center">
                  {p.isActive ? (
                    <Badge variant="secondary" className="gap-1">
                      <span className="size-1.5 rounded-full bg-foreground" />
                      فعال
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1 text-muted-foreground">
                      <span className="size-1.5 rounded-full bg-muted-foreground" />
                      غیرفعال
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-center tabular-nums">{toFa(p.priority)}</TableCell>
                <TableCell className="text-center">
                  {p.hasKey ? (
                    <Badge variant="secondary" className="gap-1">
                      <KeyRound className="size-3" />
                      دارد
                    </Badge>
                  ) : (
                    <Badge variant="destructive" className="gap-1">
                      <AlertTriangle className="size-3" />
                      ندارد
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-center tabular-nums">{toFa(p.agentsCount)}</TableCell>
                <TableCell className="text-center tabular-nums">{toFa(p.requestsCount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Agents grid
// ─────────────────────────────────────────────────────────────────────────────
function AgentsTab({ agents }: { agents: AdminAgent[] }) {
  const [selected, setSelected] = React.useState<AdminAgent | null>(null);

  if (agents.length === 0) {
    return (
      <Card className="p-10">
        <div className="flex flex-col items-center justify-center text-center">
          <Brain className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">عاملی تعریف نشده است</p>
          <p className="mt-1 text-xs text-muted-foreground">عامل‌های هوش مصنوعی در این بخش نمایش داده می‌شوند.</p>
        </div>
      </Card>
    );
  }

  const sorted = [...agents].sort((a, b) => b.requestsCount - a.requestsCount);
  const maxReqs = sorted[0]?.requestsCount || 1;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((a) => {
          const share = Math.round((a.requestsCount / maxReqs) * 100);
          return (
            <Card key={a.id} className="transition-shadow hover:shadow-md">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-secondary">
                      <Sparkles className="size-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{a.name}</CardTitle>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <Hash className="size-3" />
                        <code dir="ltr">{a.slug}</code>
                      </div>
                    </div>
                  </div>
                  {a.isActive ? (
                    <Badge variant="secondary" className="gap-1">
                      <span className="size-1.5 rounded-full bg-foreground" />
                      فعال
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1 text-muted-foreground">
                      <span className="size-1.5 rounded-full bg-muted-foreground" />
                      غیرفعال
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-md bg-secondary px-2.5 py-1.5">
                    <p className="text-muted-foreground">مدل</p>
                    <p className="mt-0.5 font-medium" dir="ltr">
                      {a.model ?? "—"}
                    </p>
                  </div>
                  <div className="rounded-md bg-secondary px-2.5 py-1.5">
                    <p className="text-muted-foreground">دمـا</p>
                    <p className="mt-0.5 font-medium tabular-nums" dir="ltr">
                      {a.temperature.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-md bg-secondary px-2.5 py-1.5">
                    <p className="text-muted-foreground">نسخه</p>
                    <p className="mt-0.5 font-medium tabular-nums">v{toFa(a.version)}</p>
                  </div>
                  <div className="rounded-md bg-secondary px-2.5 py-1.5">
                    <p className="text-muted-foreground">گفت‌وگو</p>
                    <p className="mt-0.5 font-medium tabular-nums">{toFa(a.conversationsCount)}</p>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">درخواست‌ها</span>
                    <span className="font-medium tabular-nums">{toFa(a.requestsCount)}</span>
                  </div>
                  <Progress value={share} className="h-1.5" />
                </div>
                <Button variant="outline" size="sm" className="w-full" onClick={() => setSelected(a)}>
                  <ChevronLeft className="size-3.5" />
                  جزئیات
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Sparkles className="size-5" />
                  {selected.name}
                </DialogTitle>
                <DialogDescription>
                  <code dir="ltr" className="text-xs">{selected.slug}</code>
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3 py-2">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">مدل پایه</p>
                  <p className="mt-1 text-sm font-medium" dir="ltr">{selected.model ?? "پیش‌فرض پروایدر"}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">دمـا (Temperature)</p>
                  <p className="mt-1 text-sm font-medium tabular-nums" dir="ltr">{selected.temperature.toFixed(2)}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">نسخه</p>
                  <p className="mt-1 text-sm font-medium tabular-nums">v{toFa(selected.version)}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">وضعیت</p>
                  <p className="mt-1 text-sm font-medium">
                    {selected.isActive ? "فعال" : "غیرفعال"}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">گفت‌وگوها</p>
                  <p className="mt-1 text-sm font-medium tabular-nums">{toFa(selected.conversationsCount)}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">درخواست‌ها</p>
                  <p className="mt-1 text-sm font-medium tabular-nums">{toFa(selected.requestsCount)}</p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" disabled>
                  ویرایش (به‌زودی)
                </Button>
                <Button onClick={() => setSelected(null)}>بستن</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RAG tab
// ─────────────────────────────────────────────────────────────────────────────
function RagTab({
  totalKbs,
  totalDocuments,
}: {
  totalKbs: number;
  totalDocuments: number;
}) {
  const [uploadKb, setUploadKb] = React.useState<string | null>(null);

  const kbs = [
    { name: "قرآن کریم", icon: BookOpen, desc: "تفسیر، ترجمه و تفسیر موضوعی آیات" },
    { name: "آموزش نماز", icon: Layers, desc: "احکام، مراحل و آداب نماز" },
    { name: "اخلاق اسلامی", icon: ScrollText, desc: "منابع تربیت اخلاقی دانش‌آموز" },
    { name: "مفاهیم پرورشی", icon: FileText, desc: "مستندات پرورشی آموزش‌وپرورش" },
  ];

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-secondary">
                <Database className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">پایگاه‌های دانش</p>
                <p className="text-xl font-bold tabular-nums">{toFa(totalKbs)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-secondary">
                <FileText className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">اسناد</p>
                <p className="text-xl font-bold tabular-nums">{toFa(totalDocuments)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-secondary">
                <Cpu className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Embedding‌ها</p>
                <p className="text-xl font-bold tabular-nums">{toFa(totalDocuments * 3)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-secondary">
                <Zap className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">بازیابی فعال</p>
                <p className="text-xl font-bold tabular-nums">{toFa(totalKbs > 0 ? totalKbs : 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex items-start gap-3 p-4">
          <Info className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <div className="text-sm">
            <p className="font-medium">مدیریت پایگاه‌های دانش</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              مدیریت کامل پایگاه‌های دانش از بخش تنظیمات انجام می‌شود. در اینجا می‌توانید اسناد جدید به هر پایگاه اضافه کنید.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* KB cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {kbs.map((kb) => {
          const Icon = kb.icon;
          return (
            <Card key={kb.name} className="transition-shadow hover:shadow-md">
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-secondary">
                    <Icon className="size-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{kb.name}</h3>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{kb.desc}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      onClick={() => setUploadKb(kb.name)}
                    >
                      <Plus className="size-3.5" />
                      آپلود سند
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={!!uploadKb} onOpenChange={(o) => !o && setUploadKb(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="size-5" />
              آپلود سند به «{uploadKb}»
            </DialogTitle>
            <DialogDescription>
              فایل متنی یا PDF را برای افزودن به این پایگاه دانش انتخاب کنید. پس از پردازش، تعبیه‌ها (Embeddings) به‌صورت خودکار ساخته می‌شوند.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="rounded-lg border-2 border-dashed border-border bg-secondary p-6 text-center">
              <FileText className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">فایل را اینجا رها کنید</p>
              <p className="mt-0.5 text-xs text-muted-foreground">PDF، TXT، DOCX (حداکثر ۱۰ مگابایت)</p>
              <Button variant="outline" size="sm" className="mt-3">
                انتخاب فایل
              </Button>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="doc-title">عنوان سند</Label>
              <Input id="doc-title" placeholder="مثلاً تفسیر سوره فاتحه" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setUploadKb(null)}>انصراف</Button>
            <Button
              onClick={() => {
                toast({ title: "آپلود سند", description: "این قابلیت در نسخه دمو فعال است و به‌زودی در دسترس قرار می‌گیرد." });
                setUploadKb(null);
              }}
            >
              آپلود و پردازش
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Audit tab
// ─────────────────────────────────────────────────────────────────────────────
function AuditTab({ logs }: { logs: AuditLog[] }) {
  if (logs.length === 0) {
    return (
      <Card className="p-10">
        <div className="flex flex-col items-center justify-center text-center">
          <ScrollText className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">رویدادی ثبت نشده است</p>
          <p className="mt-1 text-xs text-muted-foreground">
            فعالیت‌های مدیران در این بخش نمایش داده می‌شود.
          </p>
        </div>
      </Card>
    );
  }
  return (
    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-secondary hover:bg-secondary">
            <TableHead className="text-right">رویداد</TableHead>
            <TableHead className="text-right">هدف</TableHead>
            <TableHead className="text-right">کاربر</TableHead>
            <TableHead className="text-left">زمان</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {logs.map((log) => {
            const a = actionLabel(log.action);
            // Map tones to neutral/danger for B&W aesthetic
            const toneClass =
              a.tone === "danger"
                ? "bg-destructive/10 text-destructive hover:bg-destructive/10"
                : a.tone === "warn"
                  ? "bg-secondary text-foreground hover:bg-secondary"
                  : a.tone === "info"
                    ? "bg-secondary text-foreground hover:bg-secondary"
                    : "bg-secondary text-muted-foreground hover:bg-secondary";
            return (
              <TableRow key={log.id}>
                <TableCell>
                  <Badge className={cn("gap-1", toneClass)} variant="secondary">
                    {a.label}
                  </Badge>
                </TableCell>
                <TableCell>
                  {log.target ? (
                    <code className="text-xs text-muted-foreground" dir="ltr">
                      {log.target.length > 24 ? `${log.target.slice(0, 24)}…` : log.target}
                    </code>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {log.actor ? (
                    <div className="flex items-center gap-2">
                      <div className="flex size-6 items-center justify-center rounded-full bg-secondary text-[10px] font-bold">
                        {log.actor.charAt(0)}
                      </div>
                      <span className="text-sm">{log.actor}</span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">سیستم</span>
                  )}
                </TableCell>
                <TableCell className="text-left">
                  <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                    <Clock className="size-3" />
                    {timeAgo(log.createdAt)}
                  </span>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Overview tab
// ─────────────────────────────────────────────────────────────────────────────
function OverviewTab({ data }: { data: AdminData }) {
  const activeProviders = data.providers.filter((p) => p.isActive);
  const topAgents = [...data.agents].sort((a, b) => b.requestsCount - a.requestsCount).slice(0, 5);
  const maxAgentReqs = topAgents[0]?.requestsCount || 1;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Weekly chart */}
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="text-base">درخواست‌های هوش مصنوعی — ۷ روز اخیر</CardTitle>
            <CardDescription className="text-xs">تعداد درخواست‌های روزانه به عامل‌های هوش مصنوعی</CardDescription>
          </div>
          <Badge variant="secondary" className="gap-1">
            <Activity className="size-3" />
            {toFa(data.metrics.totalAiRequests)} کل
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyData} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.4} />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                    direction: "rtl",
                  }}
                  formatter={(value: number) => [toFa(value), "درخواست"]}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Bar dataKey="requests" radius={[6, 6, 0, 0]} fill="hsl(var(--foreground))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Active providers */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Server className="size-4" />
            پروایدرهای فعال
          </CardTitle>
          <CardDescription className="text-xs">وضعیت سلامت پروایدرهای هوش مصنوعی</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <ScrollArea className="max-h-72 pr-3">
            {activeProviders.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                پروایدر فعالی موجود نیست
              </p>
            ) : (
              activeProviders.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border bg-card px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="relative flex size-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-foreground opacity-40" />
                      <span className="relative inline-flex size-2 rounded-full bg-foreground" />
                    </span>
                    <span className="text-sm font-medium">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="tabular-nums">{toFa(p.requestsCount)} req</span>
                    {p.hasKey ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : (
                      <XCircle className="size-3.5 text-destructive" />
                    )}
                  </div>
                </div>
              ))
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Top agents */}
      <Card className="lg:col-span-2">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Brain className="size-4" />
            عامل‌های پراستفاده
          </CardTitle>
          <CardDescription className="text-xs">پنج عامل برتر بر اساس تعداد درخواست</CardDescription>
        </CardHeader>
        <CardContent>
          {topAgents.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              عاملی موجود نیست
            </p>
          ) : (
            <div className="space-y-3">
              {topAgents.map((a, i) => {
                const share = Math.round((a.requestsCount / maxAgentReqs) * 100);
                return (
                  <div key={a.id} className="flex items-center gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background">
                      {toFa(i + 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">{a.name}</span>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {toFa(a.requestsCount)}
                        </span>
                      </div>
                      <Progress value={share} className="mt-1 h-1.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick links / health */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="size-4" />
            شاخص‌های کلیدی
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <MessageSquare className="size-4" />
              گفت‌وگوها
            </span>
            <span className="text-sm font-medium tabular-nums">{toFa(data.metrics.totalConversations)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <BookOpen className="size-4" />
              مأموریت‌ها
            </span>
            <span className="text-sm font-medium tabular-nums">{toFa(data.metrics.totalMissions)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Shield className="size-4" />
              نشان‌ها
            </span>
            <span className="text-sm font-medium tabular-nums">{toFa(data.metrics.totalBadges)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Activity className="size-4" />
              آزمون‌ها
            </span>
            <span className="text-sm font-medium tabular-nums">{toFa(data.metrics.totalQuizzes)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <Zap className="size-4" />
              فعالیت‌ها
            </span>
            <span className="text-sm font-medium tabular-nums">{toFa(data.metrics.totalActivities)}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────
export function AdminDashboard({ user }: { user: SessionUser }) {
  const [data, setData] = React.useState<AdminData | null>(null);
  const [settings, setSettings] = React.useState<SettingsData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [lastUpdated, setLastUpdated] = React.useState<Date | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const fetchAll = React.useCallback(async () => {
    setError(null);
    try {
      const [adminRes, settingsRes] = await Promise.all([
        fetch("/api/admin", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (!adminRes.ok) {
        if (adminRes.status === 403) throw new Error("دسترسی غیرمجاز — فقط مدیران می‌توانند این بخش را ببینند.");
        throw new Error("خطا در دریافت اطلاعات پنل مدیریت");
      }
      const adminJson = (await adminRes.json()) as AdminData;
      setData(adminJson);
      if (settingsRes.ok) {
        const s = (await settingsRes.json()) as SettingsData;
        setSettings(s);
      }
      setLastUpdated(new Date());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    fetchAll();
    const id = setInterval(fetchAll, 30_000);
    return () => clearInterval(id);
  }, [fetchAll]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll();
  };

  const brandName = settings?.settings?.BRAND_NAME ?? "رویش";

  return (
    <div className="p-4 lg:p-6" dir="rtl">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-lg bg-secondary">
              <Shield className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">پنل مدیریت {brandName}</h1>
              <p className="text-sm text-muted-foreground">
                مشاهدهٔ وضعیت سیستم، مدیریت پروایدرها و عامل‌های هوش مصنوعی
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {lastUpdated && (
              <span className="hidden text-xs text-muted-foreground sm:inline">
                آخرین به‌روزرسانی: {timeAgo(lastUpdated.toISOString())}
              </span>
            )}
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}>
              <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
              به‌روزرسانی
            </Button>
          </div>
        </header>

        {/* Error banner */}
        {error && !loading && (
          <Card className="border-destructive/30 bg-destructive/5">
            <CardContent className="flex items-start gap-3 p-4">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
              <div className="flex-1">
                <p className="text-sm font-medium text-destructive">خطا در بارگذاری</p>
                <p className="mt-0.5 text-xs text-destructive">{error}</p>
              </div>
              <Button variant="outline" size="sm" onClick={onRefresh} disabled={refreshing}>
                تلاش مجدد
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Loading state */}
        {loading && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-lg" />
              ))}
            </div>
            <Skeleton className="h-10 w-full max-w-md rounded-lg" />
            <Skeleton className="h-96 rounded-lg" />
          </div>
        )}

        {/* Content */}
        {!loading && data && (
          <>
            {/* KPI cards */}
            <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <KpiCard
                icon={Users}
                label="دانش‌آموزان"
                value={toFa(data.metrics.totalStudents)}
              />
              <KpiCard
                icon={School}
                label="معلمان"
                value={toFa(data.metrics.totalTeachers)}
              />
              <KpiCard
                icon={Shield}
                label="مدارس"
                value={toFa(data.metrics.totalSchools)}
              />
              <KpiCard
                icon={Brain}
                label="درخواست‌های هوش مصنوعی"
                value={toFa(data.metrics.totalAiRequests)}
                sub={`${toFa(data.providers.length)} پروایدر`}
              />
              <KpiCard
                icon={Activity}
                label="درخواست امروز"
                value={toFa(data.metrics.aiRequestsToday)}
                sub="۲۴ ساعت گذشته"
                trend="up"
              />
              <KpiCard
                icon={AlertTriangle}
                label="نرخ خطا"
                value={`${toFa(data.errorRate)}٪`}
                sub={data.errorRate > 5 ? "نیاز به بررسی" : "سالم"}
                trend={data.errorRate > 5 ? "up" : "down"}
              />
            </section>

            {/* Tabs */}
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
                <TabsTrigger value="overview" className="gap-1.5">
                  <Activity className="size-3.5" />
                  نمای کلی
                </TabsTrigger>
                <TabsTrigger value="providers" className="gap-1.5">
                  <Server className="size-3.5" />
                  پروایدرها
                </TabsTrigger>
                <TabsTrigger value="agents" className="gap-1.5">
                  <Brain className="size-3.5" />
                  عامل‌ها
                </TabsTrigger>
                <TabsTrigger value="rag" className="gap-1.5">
                  <Database className="size-3.5" />
                  پایگاه دانش
                </TabsTrigger>
                <TabsTrigger value="audit" className="gap-1.5">
                  <ScrollText className="size-3.5" />
                  گزارش‌ها
                </TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="mt-4">
                <OverviewTab data={data} />
              </TabsContent>

              <TabsContent value="providers" className="mt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">پروایدرهای هوش مصنوعی</h2>
                    <p className="text-sm text-muted-foreground">
                      مدیریت پروایدرهای متصل به پلتفرم رویش
                    </p>
                  </div>
                  <AddProviderDialog onCreated={onRefresh} />
                </div>
                <ProvidersTab providers={data.providers} />
              </TabsContent>

              <TabsContent value="agents" className="mt-4 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold">عامل‌های هوش مصنوعی</h2>
                  <p className="text-sm text-muted-foreground">
                    عامل‌های تخصصی پلتفرم و آمار استفاده از آن‌ها
                  </p>
                </div>
                <AgentsTab agents={data.agents} />
              </TabsContent>

              <TabsContent value="rag" className="mt-4 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold">پایگاه دانش (RAG)</h2>
                  <p className="text-sm text-muted-foreground">
                    مدیریت پایگاه‌های دانش و اسناد برای بازیابی augmented
                  </p>
                </div>
                <RagTab totalKbs={data.metrics.totalKbs} totalDocuments={data.metrics.totalDocuments} />
              </TabsContent>

              <TabsContent value="audit" className="mt-4 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold">گزارش رویدادها</h2>
                  <p className="text-sm text-muted-foreground">
                    آخرین فعالیت‌های ثبت‌شده در سیستم
                  </p>
                </div>
                <AuditTab logs={data.recentAudit} />
              </TabsContent>
            </Tabs>

            <footer className="border-t pt-4 text-center text-xs text-muted-foreground">
              پنل مدیریت {brandName} • نسخه دمو • کاربر: {user.name}
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
