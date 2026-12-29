"use client";

import * as React from "react";
import {
  Plus, Loader2, Eye, EyeOff, Sparkles, RefreshCw,
  Calendar, FileText, Palette, Mic, Camera, Wrench, HeartHandshake,
  Type, X, Inbox, Globe, Lock as LockIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import type { SessionUser } from "@/hooks/use-session";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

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

const TYPE_META: Record<string, { label: string; emoji: string; icon: React.ReactNode }> = {
  POEM:      { label: "شعر",      emoji: "📝", icon: <Type className="h-4 w-4" /> },
  PAINTING:  { label: "نقاشی",    emoji: "🎨", icon: <Palette className="h-4 w-4" /> },
  VIDEO:     { label: "ویدیو",    emoji: "🎬", icon: <FileText className="h-4 w-4" /> },
  ESSAY:     { label: "انشا",     emoji: "📄", icon: <FileText className="h-4 w-4" /> },
  RECITATION:{ label: "قرائت",    emoji: "🎙", icon: <Mic className="h-4 w-4" /> },
  PHOTO:     { label: "عکس",      emoji: "📷", icon: <Camera className="h-4 w-4" /> },
  PROJECT:   { label: "پروژه",    emoji: "🔧", icon: <Wrench className="h-4 w-4" /> },
  SOCIAL:    { label: "اجتماعی",  emoji: "🤝", icon: <HeartHandshake className="h-4 w-4" /> },
};

function typeMeta(t: string) {
  return TYPE_META[t] ?? { label: t, emoji: "✨", icon: <Sparkles className="h-4 w-4" /> };
}

function formatJalali(dateStr: string): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", { day: "numeric", month: "long", year: "numeric" }).format(new Date(dateStr));
  } catch {
    return dateStr;
  }
}

export function PortfolioView({ user }: { user: SessionUser }) {
  void user;
  const [items, setItems] = React.useState<PortfolioItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [openAdd, setOpenAdd] = React.useState(false);
  const [openItem, setOpenItem] = React.useState<PortfolioItem | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Add form state
  const [type, setType] = React.useState<string>("POEM");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [content, setContent] = React.useState("");
  const [imageUrl, setImageUrl] = React.useState("");
  const [isPublic, setIsPublic] = React.useState(true);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portfolio", { cache: "no-store" });
      if (!res.ok) throw new Error("خطا در دریافت نمونه‌کارها");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  const resetForm = () => {
    setType("POEM");
    setTitle("");
    setDescription("");
    setContent("");
    setImageUrl("");
    setIsPublic(true);
  };

  const submit = async () => {
    if (!title.trim()) {
      toast({ title: "عنوان را وارد کن", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          type, title: title.trim(),
          description: description.trim() || undefined,
          content: content.trim() || undefined,
          imageUrl: imageUrl.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error ?? "خطا در ثبت");
      }
      const data = await res.json();
      setItems((prev) => [{ ...data.item, isPublic }, ...(prev as PortfolioItem[])]);
      toast({ title: "نمونه‌کار ثبت شد", description: "+۱۵ امتیاز رشد گرفتی" });
      resetForm();
      setOpenAdd(false);
    } catch (e) {
      toast({ title: "خطا", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-7xl mx-auto space-y-5">
      {/* Hero */}
      <Card className="p-5 lg:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground bg-secondary rounded-full px-2 py-0.5 mb-2">
              <Palette className="h-3 w-3" />
              رویش
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold">استعدادهای من</h1>
            <p className="text-sm text-muted-foreground mt-1">
              نمونه‌کارهایت را جمع‌آوری کن و رشدت را نشان بده.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={refresh} disabled={loading}>
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              به‌روزرسانی
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => { resetForm(); setOpenAdd(true); }}>
              <Plus className="h-3.5 w-3.5" />
              افزودن نمونه‌کار
            </Button>
          </div>
        </div>
        {items.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <Badge variant="secondary" className="gap-1">
              <FileText className="h-3 w-3" />
              {toFa(items.length)} نمونه‌کار
            </Badge>
            <Badge variant="outline" className="gap-1">
              <Globe className="h-3 w-3" />
              {toFa(items.filter((i) => i.isPublic).length)} عمومی
            </Badge>
          </div>
        )}
      </Card>

      {/* Content */}
      {error ? (
        <Card className="p-6 border-destructive/30 bg-destructive/5">
          <p className="text-sm text-destructive">{error}</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={refresh}>تلاش دوباره</Button>
        </Card>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-lg" />)}
        </div>
      ) : items.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="inline-flex w-14 h-14 rounded-full bg-secondary items-center justify-center text-muted-foreground mb-3">
            <Inbox className="h-7 w-7" />
          </div>
          <p className="text-sm font-medium">هنوز نمونه‌کاری ثبت نکرده‌ای.</p>
          <p className="text-xs text-muted-foreground mt-1">اولین استعدادت را اضافه کن!</p>
          <Button size="sm" className="mt-3 gap-1.5" onClick={() => setOpenAdd(true)}>
            <Plus className="h-3.5 w-3.5" />
            افزودن نمونه‌کار
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => {
            const tm = typeMeta(item.type);
            return (
              <Card
                key={item.id}
                className="group relative overflow-hidden p-0 cursor-pointer transition-shadow hover:shadow-md"
                onClick={() => setOpenItem(item)}
              >
                {/* Cover */}
                <div className="relative h-32 bg-secondary flex items-center justify-center overflow-hidden">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform"
                      onError={(e) => { (e.currentTarget.style.display = "none"); }}
                    />
                  ) : (
                    <div className="text-5xl opacity-80">{tm.emoji}</div>
                  )}
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      {tm.label}
                    </Badge>
                  </div>
                  <div className="absolute top-2 left-2">
                    <div className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-sm border",
                      item.isPublic ? "bg-background/80" : "bg-background/80"
                    )}>
                      {item.isPublic ? <Globe className="h-3.5 w-3.5" /> : <LockIcon className="h-3.5 w-3.5" />}
                    </div>
                  </div>
                </div>
                {/* Body */}
                <div className="p-3">
                  <h3 className="font-bold text-sm leading-tight line-clamp-1">{item.title}</h3>
                  {item.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{item.description}</p>
                  )}
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-2">
                    <Calendar className="h-3 w-3" />
                    {formatJalali(item.createdAt)}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={openAdd} onOpenChange={(o) => { setOpenAdd(o); if (!o) resetForm(); }}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              افزودن نمونه‌کار جدید
            </DialogTitle>
            <DialogDescription>
              با ثبت هر نمونه‌کار، ۱۵ امتیاز رشد می‌گیری.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 max-h-[60vh] overflow-y-auto scroll-rouyesh pr-1">
            {/* Type selector */}
            <div>
              <Label className="text-xs font-medium">نوع استعداد</Label>
              <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                {Object.entries(TYPE_META).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setType(key)}
                    className={cn(
                      "rounded-lg border p-2 text-center transition-colors",
                      type === key ? "border-foreground bg-secondary" : "border-border hover:bg-secondary/60"
                    )}
                  >
                    <div className="text-xl leading-none">{meta.emoji}</div>
                    <div className="text-[10px] mt-1">{meta.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <Label htmlFor="pf-title" className="text-xs font-medium">عنوان <span className="text-destructive">*</span></Label>
              <Input
                id="pf-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: شعر زمستان"
                className="mt-1"
              />
            </div>

            {/* Description */}
            <div>
              <Label htmlFor="pf-desc" className="text-xs font-medium">توضیح کوتاه</Label>
              <Input
                id="pf-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="در یک جمله دربارهٔ نمونه‌کارت بنویس…"
                className="mt-1"
              />
            </div>

            {/* Content */}
            <div>
              <Label htmlFor="pf-content" className="text-xs font-medium">محتوا</Label>
              <Textarea
                id="pf-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="متن کامل شعر، انشا، توضیح پروژه و…"
                rows={5}
                className="mt-1 resize-none"
              />
              <p className="text-[10px] text-muted-foreground mt-1">{toFa(content.length)} نویسه</p>
            </div>

            {/* Image URL */}
            <div>
              <Label htmlFor="pf-img" className="text-xs font-medium">آدرس تصویر (اختیاری)</Label>
              <Input
                id="pf-img"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://…"
                className="mt-1"
                dir="ltr"
              />
            </div>

            {/* Privacy toggle */}
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="flex items-center gap-2">
                {isPublic ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
                <div>
                  <p className="text-sm font-medium">نمایش عمومی</p>
                  <p className="text-[10px] text-muted-foreground">در صورت غیرفعال بودن، فقط خودت می‌بینی.</p>
                </div>
              </div>
              <Switch checked={isPublic} onCheckedChange={setIsPublic} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenAdd(false)}>انصراف</Button>
            <Button onClick={submit} disabled={submitting} className="gap-1.5">
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              ثبت نمونه‌کار
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={!!openItem} onOpenChange={(o) => !o && setOpenItem(null)}>
        <DialogContent className="max-w-2xl" dir="rtl">
          {openItem && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span className="text-xl">{typeMeta(openItem.type).emoji}</span>
                  {openItem.title}
                </DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-2 mt-1">
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                    {typeMeta(openItem.type).label}
                  </Badge>
                  <Badge variant="outline" className="gap-1 text-[10px]">
                    <Calendar className="h-3 w-3" />
                    {formatJalali(openItem.createdAt)}
                  </Badge>
                  <Badge variant="outline" className="gap-1 text-[10px]">
                    {openItem.isPublic ? <Globe className="h-3 w-3" /> : <LockIcon className="h-3 w-3" />}
                    {openItem.isPublic ? "عمومی" : "خصوصی"}
                  </Badge>
                </DialogDescription>
              </DialogHeader>
              <ScrollArea className="max-h-[60vh]">
                <div className="space-y-4 pr-1">
                  {openItem.imageUrl && (
                    <div className="rounded-lg overflow-hidden border">
                      <img src={openItem.imageUrl} alt={openItem.title} className="w-full h-auto" />
                    </div>
                  )}
                  {openItem.description && (
                    <p className="text-sm text-muted-foreground">{openItem.description}</p>
                  )}
                  {openItem.content && (
                    <div className="rounded-lg bg-secondary border p-4 text-sm whitespace-pre-wrap leading-7">
                      {openItem.content}
                    </div>
                  )}
                  {!openItem.content && !openItem.description && !openItem.imageUrl && (
                    <p className="text-sm text-muted-foreground text-center py-6">محتوایی برای نمایش نیست.</p>
                  )}
                </div>
              </ScrollArea>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
