/**
 * Arabic text normalization and root extraction utilities.
 *
 * Used by the Quran Knowledge search engine to match words regardless of
 * diacritics, letter variations, and morphological forms.
 */

/**
 * Normalize Arabic text for search/matching.
 * - Removes diacritics (tashkeel)
 * - Removes tatweel (ـ)
 * - Unifies alef variants (أ إ آ → ا)
 * - Unifies ya (ى → ي)
 * - Unifies ta marbuta (ة → ه) for root matching
 * - Normalizes hamza forms
 */
export function normalizeArabic(text: string): string {
  if (!text) return "";
  let s = text.trim();

  // Remove tashkeel (diacritics): fatha, damma, kasra, sukun, shadda, tanwin
  s = s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g, "");

  // Remove tatweel (kashida)
  s = s.replace(/\u0640/g, "");

  // Unify alef variants
  s = s.replace(/[إأآٱ]/g, "ا");

  // Unify ya — alef maqsura (ى) → ya (ي)
  s = s.replace(/ى/g, "ي");

  // Unify ta marbuta (ة) → ha (ه) for matching
  s = s.replace(/ة/g, "ه");

  // Unify hamza forms on carriers
  s = s.replace(/ؤ/g, "و");
  s = s.replace(/ئ/g, "ي");
  s = s.replace(/ء/g, "");

  // Keep Arabic + Persian letters, digits, and spaces
  s = s.replace(/[^\u0621-\u064A\u0660-\u0669\u06F0-\u06F9\s]/g, "");

  // Collapse multiple spaces
  s = s.replace(/\s+/g, " ").trim();

  // Normalize Persian digits to Western digits
  s = s.replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  // Normalize Arabic-Indic digits to Western digits
  s = s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));

  return s;
}

/**
 * Extract a 3-letter root from an Arabic word.
 *
 * Simplified heuristic — strips prefixes/suffixes and weak letters.
 * For production, integrate a proper Arabic morphology engine.
 */
export function extractRoot(word: string): string | null {
  if (!word) return null;

  const normalized = normalizeArabic(word);
  if (!normalized || normalized.length < 2) return null;

  let s = normalized;

  // Remove common prefixes (iteratively)
  const prefixes = ["و", "ف", "ب", "ک", "ل", "ال", "فال", "وال", "بال", "کال", "لال"];
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of prefixes) {
      if (s.startsWith(p) && s.length > p.length + 2) {
        s = s.slice(p.length);
        changed = true;
        break;
      }
    }
  }

  // Remove common suffixes
  const suffixes = ["ون", "ين", "ات", "ها", "کم", "هم", "هما", "کن", "هن", "نا", "ک", "ه", "ت", "ي"];
  for (const suf of suffixes) {
    if (s.endsWith(suf) && s.length > suf.length + 2) {
      s = s.slice(0, -suf.length);
      break;
    }
  }

  // Remove weak letters (ا و ي) if enough letters remain
  const withoutWeak = s.replace(/[اوي]/g, "");
  if (withoutWeak.length >= 3) {
    s = withoutWeak;
  }

  if (s.length >= 3) return s.slice(0, 3);
  if (s.length === 2) return s;
  return null;
}

/** Format root for display: "رحم" → "ر ح م" */
export function formatRoot(root: string): string {
  return root.split("").join(" ");
}

/** Tokenize Arabic text into normalized words */
export function tokenizeArabic(text: string): string[] {
  return normalizeArabic(text).split(/\s+/).filter((w) => w.length > 0);
}

/** Check if text contains Arabic characters */
export function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/** Check if text contains Persian-specific characters */
export function hasPersianChars(text: string): boolean {
  return /[\u067E\u0686\u0698\u06AF]/.test(text);
}
