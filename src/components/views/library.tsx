"use client";

import * as React from "react";
import { useMemo, useState, useEffect } from "react";
import {
  BookOpen,
  FileText,
  Music,
  Video,
  File as FileIcon,
  Search,
  Bookmark,
  BookmarkCheck,
  X,
  Library,
  Sparkles,
  Play,
  Headphones,
  ChevronLeft,
  Filter,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { toFa } from "@/lib/quran-data";
import { toast } from "@/hooks/use-toast";
import type { SessionUser } from "@/hooks/use-session";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import ReactMarkdown from "react-markdown";

// ─── Types ───────────────────────────────────────────────────────

type ItemType = "BOOK" | "ARTICLE" | "PDF" | "AUDIO" | "VIDEO";
type Category =
  | "QURAN"
  | "PRAYER"
  | "ETHICS"
  | "LEARNING"
  | "LIFE_SKILLS"
  | "HADITH"
  | "GENERAL";

type LibraryItem = {
  id: string;
  title: string;
  author: string | null;
  type: string;
  category: string;
  description: string | null;
  content: string | null;
  pages: number | null;
  tags: string;
};

// ─── Constants ───────────────────────────────────────────────────

const CATEGORIES: { id: Category; label: string; emoji: string }[] = [
  { id: "QURAN", label: "قرآن", emoji: "📖" },
  { id: "PRAYER", label: "نماز", emoji: "🕌" },
  { id: "ETHICS", label: "اخلاق", emoji: "❤️" },
  { id: "LEARNING", label: "یادگیری", emoji: "🎓" },
  { id: "LIFE_SKILLS", label: "مهارت‌های زندگی", emoji: "🌱" },
  { id: "HADITH", label: "حدیث", emoji: "📜" },
  { id: "GENERAL", label: "عمومی", emoji: "📚" },
];

const TYPES: { id: ItemType | "ALL"; label: string }[] = [
  { id: "ALL", label: "همه" },
  { id: "BOOK", label: "کتاب" },
  { id: "ARTICLE", label: "مقاله" },
  { id: "PDF", label: "PDF" },
  { id: "AUDIO", label: "صوتی" },
  { id: "VIDEO", label: "ویدئو" },
];

const TYPE_META: Record<
  ItemType,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  BOOK: { label: "کتاب", Icon: BookOpen },
  ARTICLE: { label: "مقاله", Icon: FileText },
  PDF: { label: "PDF", Icon: FileIcon },
  AUDIO: { label: "صوتی", Icon: Music },
  VIDEO: { label: "ویدئو", Icon: Video },
};

const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.label])
);
const CATEGORY_EMOJI: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.emoji])
);

// ─── Helpers ────────────────────────────────────────────────────

const BOOKMARK_KEY = "rouyesh:library:bookmarks";

function loadBookmarks(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) return new Set(arr.filter((x) => typeof x === "string"));
  } catch {
    /* ignore */
  }
  return new Set();
}

function saveBookmarks(set: Set<string>) {
  try {
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(Array.from(set)));
  } catch {
    /* ignore */
  }
}

function parseTags(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.filter((x) => typeof x === "string");
  } catch {
    /* ignore */
  }
  return [];
}

function itemTypeLabel(t: string): string {
  return TYPE_META[t as ItemType]?.label ?? t;
}

// ─── Component ──────────────────────────────────────────────────

export function LibraryView({ user }: { user: SessionUser }) {
  void user;
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<Category | "ALL">("ALL");
  const [typeFilter, setTypeFilter] = useState<ItemType | "ALL">("ALL");

  const [selected, setSelected] = useState<LibraryItem | null>(null);

  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);

  useEffect(() => {
    setBookmarks(loadBookmarks());
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/library", { cache: "no-store" });
        if (!res.ok) throw new Error("بارگذاری کتابخانه ناموفق بود");
        const data = await res.json();
        if (!cancelled) setItems(data.items ?? []);
      } catch (e: any) {
        if (!cancelled) setError(e.message ?? "خطا در بارگذاری");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (categoryFilter !== "ALL" && it.category !== categoryFilter) return false;
      if (typeFilter !== "ALL" && it.type !== typeFilter) return false;
      if (showBookmarksOnly && !bookmarks.has(it.id)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const tags = parseTags(it.tags).join(" ").toLowerCase();
        const hay = `${it.title} ${it.author ?? ""} ${it.description ?? ""} ${tags}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, categoryFilter, typeFilter, showBookmarksOnly, bookmarks, search]);

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        toast({ title: "نشان شد", description: "به فهرست نشان‌شده‌ها اضافه شد" });
      }
      saveBookmarks(next);
      return next;
    });
  };

  // ─── Render ───────────────────────────────────────────────────
  return (
    <div dir="rtl" className="p-4 lg:p-6 max-w-7xl mx-auto space-y-4">
      {/* Header */}
      <Card className="p-4 lg:p-5">
        <div className="flex items-center gap-3 flex-wrap mb-3">
          <div className="flex items-center gap-2 ml-auto">
            <div className="h-9 w-9 rounded-lg bg-secondary flex items-center justify-center">
              <Library className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">کتابخانه دیجیتال</h1>
              <p className="text-xs text-muted-foreground">
                مجموعه‌ای از کتاب‌ها، مقالات و منابع صوتی برای رشد همه‌جانبه
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جست‌وجو در کتاب، مقاله، نویسنده…"
                className="pr-8"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="پاک کردن"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <Button
            variant={showBookmarksOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setShowBookmarksOnly((v) => !v)}
            className="gap-1.5"
          >
            {showBookmarksOnly ? (
              <BookmarkCheck className="h-4 w-4" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">نشان‌شده‌ها</span>
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">
              {toFa(bookmarks.size)}
            </Badge>
          </Button>
        </div>

        {/* Category chips */}
        <div className="flex items-center gap-1.5 flex-wrap mb-2">
          <span className="text-xs text-muted-foreground inline-flex items-center gap-1 ml-1">
            <Filter className="h-3.5 w-3.5" />
            دسته‌بندی:
          </span>
          <CategoryChip
            active={categoryFilter === "ALL"}
            onClick={() => setCategoryFilter("ALL")}
            label="همه"
            emoji="✨"
          />
          {CATEGORIES.map((c) => (
            <CategoryChip
              key={c.id}
              active={categoryFilter === c.id}
              onClick={() => setCategoryFilter(c.id)}
              label={c.label}
              emoji={c.emoji}
            />
          ))}
        </div>

        {/* Type filter */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs text-muted-foreground ml-1">نوع:</span>
          {TYPES.map((t) => (
            <button
              key={t.id}
              onClick={() => setTypeFilter(t.id)}
              className={cn(
                "h-7 px-3 rounded-full text-xs font-medium border transition-colors",
                typeFilter === t.id
                  ? "bg-foreground text-background border-foreground"
                  : "bg-background text-foreground border-border hover:bg-secondary"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Stats bar */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-muted-foreground">
          {loading ? "در حال بارگذاری…" : `${toFa(filtered.length)} منبع یافت شد`}
        </p>
      </div>

      {/* Error */}
      {error && (
        <Card className="p-4 border-destructive/30 bg-destructive/5">
          <div className="flex items-center gap-2 text-destructive text-sm">
            <X className="h-4 w-4" />
            <span>{error}</span>
          </div>
        </Card>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          hasFilters={
            search !== "" || categoryFilter !== "ALL" || typeFilter !== "ALL" || showBookmarksOnly
          }
          onReset={() => {
            setSearch("");
            setCategoryFilter("ALL");
            setTypeFilter("ALL");
            setShowBookmarksOnly(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((item) => (
            <LibraryCard
              key={item.id}
              item={item}
              bookmarked={bookmarks.has(item.id)}
              onToggleBookmark={() => toggleBookmark(item.id)}
              onOpen={() => setSelected(item)}
            />
          ))}
        </div>
      )}

      {/* Reader Dialog */}
      <ReaderDialog
        item={selected}
        bookmarked={selected ? bookmarks.has(selected.id) : false}
        onToggleBookmark={() => selected && toggleBookmark(selected.id)}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

// ─── Sub-components ──────────────────────────────────────────────

function CategoryChip({
  active,
  onClick,
  label,
  emoji,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  emoji: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "h-7 px-3 rounded-full text-xs font-medium border transition-colors inline-flex items-center gap-1",
        active
          ? "bg-foreground text-background border-foreground"
          : "bg-background text-foreground border-border hover:bg-secondary"
      )}
    >
      <span aria-hidden>{emoji}</span>
      {label}
    </button>
  );
}

function LibraryCard({
  item,
  bookmarked,
  onToggleBookmark,
  onOpen,
}: {
  item: LibraryItem;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  onOpen: () => void;
}) {
  const typeKey = (item.type as ItemType) in TYPE_META ? (item.type as ItemType) : "BOOK";
  const meta = TYPE_META[typeKey];
  const Icon = meta.Icon;
  const catLabel = CATEGORY_LABEL[item.category] ?? "عمومی";
  const catEmoji = CATEGORY_EMOJI[item.category] ?? "📚";

  return (
    <Card className="overflow-hidden flex flex-col group hover:shadow-md transition-shadow">
      {/* Cover */}
      <div className="relative h-32 bg-secondary flex items-center justify-center">
        <Icon className="h-12 w-12 text-muted-foreground group-hover:scale-110 transition-transform" />
        <div className="absolute top-2 right-2">
          <Badge variant="secondary" className="text-[10px]">
            {meta.label}
          </Badge>
        </div>
        <button
          onClick={onToggleBookmark}
          aria-label={bookmarked ? "حذف نشان" : "افزودن به نشان‌شده‌ها"}
          className="absolute top-2 left-2 h-8 w-8 rounded-full bg-background/80 backdrop-blur hover:bg-background flex items-center justify-center transition-colors border"
        >
          {bookmarked ? (
            <BookmarkCheck className="h-4 w-4" />
          ) : (
            <Bookmark className="h-4 w-4 text-muted-foreground" />
          )}
        </button>
        {item.type === "BOOK" && item.pages ? (
          <div className="absolute bottom-2 right-2">
            <Badge variant="secondary" className="text-[10px]">
              {toFa(item.pages)} صفحه
            </Badge>
          </div>
        ) : null}
      </div>

      {/* Body */}
      <CardContent className="p-3 flex flex-col gap-2 flex-1">
        <div className="flex-1">
          <h3 className="font-bold text-sm leading-5 line-clamp-2 min-h-[2.5rem]">
            {item.title}
          </h3>
          {item.author && (
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {item.author}
            </p>
          )}
        </div>

        {/* Category badge */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="outline" className="text-[10px] gap-1">
            <span aria-hidden>{catEmoji}</span>
            {catLabel}
          </Badge>
        </div>

        {/* Description */}
        {item.description && (
          <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">
            {item.description}
          </p>
        )}

        {/* Action button */}
        <Button
          size="sm"
          onClick={onOpen}
          className="w-full gap-1.5 mt-1"
        >
          {item.type === "AUDIO" ? (
            <Headphones className="h-4 w-4" />
          ) : item.type === "VIDEO" ? (
            <Play className="h-4 w-4" />
          ) : (
            <BookOpen className="h-4 w-4" />
          )}
          مطالعه
        </Button>
      </CardContent>
    </Card>
  );
}

function EmptyState({ hasFilters, onReset }: { hasFilters: boolean; onReset: () => void }) {
  return (
    <Card className="p-8 border-dashed">
      <div className="text-center py-6">
        <div className="h-14 w-14 mx-auto rounded-full bg-secondary flex items-center justify-center mb-3">
          <Library className="h-7 w-7 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-base mb-1">
          {hasFilters ? "موردی یافت نشد" : "کتابخانه خالی است"}
        </h3>
        <p className="text-sm text-muted-foreground mb-3">
          {hasFilters
            ? "با تغییر فیلترها یا عبارت جست‌وجو دوباره تلاش کنید."
            : "هنوز منبعی به کتابخانه اضافه نشده است."}
        </p>
        {hasFilters && (
          <Button variant="outline" size="sm" onClick={onReset} className="gap-1.5">
            <X className="h-4 w-4" />
            حذف فیلترها
          </Button>
        )}
      </div>
    </Card>
  );
}

// ─── Reader Dialog ──────────────────────────────────────────────

function ReaderDialog({
  item,
  bookmarked,
  onToggleBookmark,
  onClose,
}: {
  item: LibraryItem | null;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  onClose: () => void;
}) {
  const open = !!item;
  const typeKey: ItemType =
    item && (item.type as ItemType) in TYPE_META ? (item.type as ItemType) : "BOOK";
  const meta = TYPE_META[typeKey];
  const Icon = meta.Icon;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col" dir="rtl">
        <DialogHeader className="flex-row items-start justify-between gap-2 space-y-0">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="h-12 w-12 shrink-0 rounded-lg bg-secondary flex items-center justify-center">
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base font-bold leading-tight">
                {item?.title}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {item?.author ? <span>تألیف: {item.author}</span> : null}
                {item?.author && <span className="mx-1.5">•</span>}
                <span>{meta.label}</span>
              </DialogDescription>
            </div>
          </div>
          <button
            onClick={onToggleBookmark}
            aria-label={bookmarked ? "حذف نشان" : "افزودن به نشان‌شده‌ها"}
            className="h-9 w-9 shrink-0 rounded-md hover:bg-secondary flex items-center justify-center"
          >
            {bookmarked ? (
              <BookmarkCheck className="h-5 w-5" />
            ) : (
              <Bookmark className="h-5 w-5 text-muted-foreground" />
            )}
          </button>
        </DialogHeader>

        {/* Body */}
        {item && (
          <ScrollArea className="max-h-[60vh] -mx-1 px-1">
            <div className="px-1 pb-2 space-y-3">
              {/* Meta badges */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge variant="outline" className="text-[11px] gap-1">
                  <span aria-hidden>{CATEGORY_EMOJI[item.category] ?? "📚"}</span>
                  {CATEGORY_LABEL[item.category] ?? "عمومی"}
                </Badge>
                {item.pages ? (
                  <Badge variant="secondary" className="text-[11px] gap-1">
                    <FileIcon className="h-3 w-3" />
                    {toFa(item.pages)} صفحه
                  </Badge>
                ) : null}
                {parseTags(item.tags)
                  .slice(0, 3)
                  .map((t) => (
                    <Badge key={t} variant="outline" className="text-[11px]">
                      #{t}
                    </Badge>
                  ))}
              </div>

              {/* Description */}
              {item.description && (
                <p className="text-sm text-muted-foreground leading-7">{item.description}</p>
              )}

              {/* Content per type */}
              <ReaderBody item={item} />
            </div>
          </ScrollArea>
        )}

        <div className="flex items-center justify-between pt-3 border-t mt-1">
          <p className="text-[10px] text-muted-foreground flex items-center gap-1">
            <Sparkles className="h-3 w-3" />
            رویش — کتابخانه دیجیتال
          </p>
          <DialogClose asChild>
            <Button variant="outline" size="sm" className="gap-1.5">
              <X className="h-4 w-4" />
              بستن
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReaderBody({
  item,
}: {
  item: LibraryItem;
}) {
  const typeKey: ItemType = (item.type as ItemType) in TYPE_META ? (item.type as ItemType) : "BOOK";

  if (typeKey === "ARTICLE" && item.content) {
    return (
      <article className="rounded-lg border bg-card p-4">
        <div className="prose prose-sm dark:prose-invert max-w-none leading-7 text-foreground">
          <ReactMarkdown
            components={{
              h1: ({ node, ...props }) => (
                <h2 className="text-lg font-bold mt-4 mb-2" {...props} />
              ),
              h2: ({ node, ...props }) => (
                <h3 className="text-base font-bold mt-3 mb-2" {...props} />
              ),
              h3: ({ node, ...props }) => (
                <h4 className="text-sm font-bold mt-2 mb-1.5" {...props} />
              ),
              p: ({ node, ...props }) => <p className="my-2 text-sm leading-8" {...props} />,
              ul: ({ node, ...props }) => (
                <ul className="list-disc pr-5 my-2 space-y-1 text-sm" {...props} />
              ),
              ol: ({ node, ...props }) => (
                <ol className="list-decimal pr-5 my-2 space-y-1 text-sm" {...props} />
              ),
              blockquote: ({ node, ...props }) => (
                <blockquote
                  className="border-r-2 border-border bg-secondary pr-3 py-2 my-2 italic text-muted-foreground text-sm"
                  {...props}
                />
              ),
              strong: ({ node, ...props }) => (
                <strong className="font-semibold text-foreground" {...props} />
              ),
              a: ({ node, ...props }) => (
                <a className="text-foreground underline" target="_blank" rel="noreferrer" {...props} />
              ),
            }}
          >
            {item.content}
          </ReactMarkdown>
        </div>
      </article>
    );
  }

  if (typeKey === "BOOK" || typeKey === "PDF") {
    return (
      <div className="space-y-3">
        <div className="h-44 rounded-lg bg-secondary flex items-center justify-center relative overflow-hidden">
          <BookOpen className="h-16 w-16 text-muted-foreground" />
          <div className="absolute bottom-2 right-3 text-xs font-semibold">
            {item.title}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button className="gap-1.5 flex-1">
            <BookOpen className="h-4 w-4" />
            شروع مطالعه
          </Button>
          <Button variant="outline" size="icon" aria-label="صفحه قبلی">
            <ChevronLeft className="h-4 w-4 rotate-180" />
          </Button>
          <Button variant="outline" size="icon" aria-label="صفحه بعد">
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </div>

        <div className="rounded-lg border bg-secondary p-4 text-center">
          <p className="text-xs text-muted-foreground">
            در نسخهٔ کامل، محتوای کتاب به‌صورت صفحات تعاملی نمایش داده می‌شود.
          </p>
        </div>

        {item.content && (
          <div className="rounded-lg border p-3 text-sm text-muted-foreground leading-7 max-h-40 overflow-hidden">
            <p className="line-clamp-4">{item.content}</p>
          </div>
        )}
      </div>
    );
  }

  if (typeKey === "AUDIO") {
    return (
      <div className="space-y-3">
        <div className="h-32 rounded-lg bg-secondary flex items-center justify-center">
          <Headphones className="h-12 w-12 text-muted-foreground" />
        </div>

        {/* Audio player placeholder */}
        <div className="rounded-lg border bg-card p-4">
          <div className="flex items-center gap-3">
            <Button
              size="icon"
              className="rounded-full h-12 w-12 shrink-0"
              aria-label="پخش"
              onClick={() => toast({ title: "به‌زودی", description: "فایل صوتی در نسخهٔ کامل فعال خواهد شد." })}
            >
              <Play className="h-5 w-5" />
            </Button>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{item.title}</p>
              <p className="text-xs text-muted-foreground truncate">
                {item.author ?? "نامشخص"}
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-secondary overflow-hidden">
                <div className="h-full w-1/3 bg-foreground rounded-full" />
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1 font-mono">
                <span>{toFa("02:15")}</span>
                <span>{toFa("08:42")}</span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground text-center">
          پخش‌کننده صوتی در نسخهٔ نمایشی فعال نیست.
        </p>
      </div>
    );
  }

  if (typeKey === "VIDEO") {
    return (
      <div className="space-y-3">
        <div className="aspect-video rounded-lg bg-secondary flex items-center justify-center relative overflow-hidden">
          <Button
            size="icon"
            className="rounded-full h-16 w-16 bg-background/80 hover:bg-background"
            aria-label="پخش ویدئو"
            onClick={() => toast({ title: "به‌زودی", description: "ویدئو در نسخهٔ کامل فعال خواهد شد." })}
          >
            <Play className="h-7 w-7" />
          </Button>
          <div className="absolute bottom-2 right-3 text-xs font-semibold">
            {item.title}
          </div>
        </div>
        <p className="text-xs text-muted-foreground text-center">
          پخش‌کننده ویدئو در نسخهٔ نمایشی فعال نیست.
        </p>
      </div>
    );
  }

  return null;
}

// keep the helper used elsewhere for reference (no-op for tree-shaking)
void itemTypeLabel;
