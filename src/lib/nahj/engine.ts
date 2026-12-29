/**
 * Nahj al-Balagha Engine — موتور نهج‌البلاغه
 *
 * داده‌ها از فایل `data/nahj/nahj.json` خوانده می‌شوند که باید با
 * `scripts/import-nahj.mjs` از یک منبع معتبر وارد شود. تا زمانی که دیتاست
 * وارد نشده باشد، موتور به‌صورت شفاف «دیتاست بارگذاری نشده» برمی‌گرداند و
 * هرگز متن تولیدی مدل زبانی جای متن کتاب را نمی‌گیرد.
 */
import fs from "fs";
import path from "path";

export type NahjKind = "SERMON" | "LETTER" | "WISDOM";

export interface NahjEntry {
  kind: NahjKind;
  number: number;
  title?: string;
  arabic: string;
  translationFa: string;
  commentary?: string;
  source: string; // نام منبع/مترجم
  verified: boolean; // تأیید کارشناس
}

export const NAHJ_KIND_LABELS: Record<NahjKind, string> = {
  SERMON: "خطبه",
  LETTER: "نامه",
  WISDOM: "حکمت",
};

const DATA_FILE = path.join(process.cwd(), "data", "nahj", "nahj.json");

let _cache: { entries: NahjEntry[]; loadedAt: number } | null = null;

export function loadNahj(): NahjEntry[] {
  try {
    const stat = fs.statSync(DATA_FILE);
    if (_cache && _cache.loadedAt === stat.mtimeMs) return _cache.entries;
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")) as { entries?: NahjEntry[] };
    const entries = (raw.entries ?? []).filter(
      (e) => e && e.arabic && e.translationFa && e.kind && typeof e.number === "number"
    );
    _cache = { entries, loadedAt: stat.mtimeMs };
    return entries;
  } catch {
    return [];
  }
}

export function nahjDatasetInfo(): { loaded: boolean; count: number; path: string } {
  const entries = loadNahj();
  return { loaded: entries.length > 0, count: entries.length, path: DATA_FILE };
}

function normalize(s: string): string {
  return s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "") // اعراب و تشدید و کشیده
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ی")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function getNahjByRef(kind: NahjKind, number: number): NahjEntry | null {
  return loadNahj().find((e) => e.kind === kind && e.number === number) ?? null;
}

export function searchNahj(query: string, limit = 5): NahjEntry[] {
  const q = normalize(query);
  if (!q) return [];
  const terms = q.split(" ").filter((t) => t.length > 1);
  return loadNahj()
    .map((e) => {
      const hay = normalize(`${e.arabic} ${e.translationFa} ${e.title ?? ""}`);
      let score = 0;
      if (hay.includes(q)) score += 10;
      for (const t of terms) if (hay.includes(t)) score += 2;
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.e);
}
