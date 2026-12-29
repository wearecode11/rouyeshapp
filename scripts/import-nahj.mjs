#!/usr/bin/env node
/**
 * ایمپورت دیتاست نهج‌البلاغه
 * استفاده: node scripts/import-nahj.mjs <source.json>
 */
import fs from "fs";
import path from "path";

const src = process.argv[2];
if (!src) {
  console.error("استفاده: node scripts/import-nahj.mjs <source.json>");
  process.exit(1);
}
const abs = path.resolve(src);
if (!fs.existsSync(abs)) {
  console.error(`فایل یافت نشد: ${abs}`);
  process.exit(1);
}

const KINDS = new Set(["SERMON", "LETTER", "WISDOM"]);
const raw = JSON.parse(fs.readFileSync(abs, "utf-8"));
const entries = Array.isArray(raw) ? raw : raw.entries;
if (!Array.isArray(entries)) {
  console.error("ساختار نامعتبر: باید آرایه entries وجود داشته باشد.");
  process.exit(1);
}

const valid = [];
const errors = [];
for (const [i, e] of entries.entries()) {
  const at = `#${i}`;
  if (!KINDS.has(e?.kind)) { errors.push(`${at}: kind نامعتبر`); continue; }
  if (typeof e?.number !== "number" || e.number < 1) { errors.push(`${at}: number نامعتبر`); continue; }
  if (!e?.arabic?.trim()) { errors.push(`${at}: arabic خالی`); continue; }
  if (!e?.translationFa?.trim()) { errors.push(`${at}: translationFa خالی`); continue; }
  valid.push({
    kind: e.kind,
    number: e.number,
    title: e.title?.trim() || undefined,
    arabic: e.arabic.trim(),
    translationFa: e.translationFa.trim(),
    commentary: e.commentary?.trim() || undefined,
    source: e.source?.trim() || "نامشخص",
    verified: e.verified === true,
  });
}

const out = { entries: valid };
fs.mkdirSync("data/nahj", { recursive: true });
fs.writeFileSync("data/nahj/nahj.json", JSON.stringify(out, null, 2));
console.log(`✓ ${valid.length} مدخل ذخیره شد (${valid.filter((v) => v.verified).length} تأییدشده).`);
if (errors.length) console.log(`! ${errors.length} مدخل رد شد:\n` + errors.slice(0, 10).join("\n"));
