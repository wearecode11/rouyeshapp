/**
 * Quran audio sources — served via our own proxy API (no CORS issues).
 *
 * The proxy fetches from everyayah.com server-side and streams back.
 * The browser sees same-origin audio → MediaElementAudioSourceNode works perfectly.
 *
 * Reciters can be easily added here — just append to the RECITERS array.
 */

export type Reciter = {
  id: string;
  name: string;
  nameAr: string;
  /** everyayah.com folder name */
  folder: string;
  bitrate: "64kbps" | "128kbps";
  style: "murattal" | "mujawwad" | "standard";
  description: string;
};

export const RECITERS: Reciter[] = [
  {
    id: "minshawy",
    name: "محمد صديق المنشاوي",
    nameAr: "محمد صديق المنشاوي",
    folder: "Minshawy_Murattal_128kbps",
    bitrate: "128kbps",
    style: "murattal",
    description: "قاری مصری، لحن حزین و عمیق",
  },
  {
    id: "alafasy",
    name: "مشاري راشد العفاسي",
    nameAr: "مشاري راشد العفاسي",
    folder: "Alafasy_128kbps",
    bitrate: "128kbps",
    style: "standard",
    description: "قاری کویتی، صدای رسا و واضح",
  },
  {
    id: "husary",
    name: "محمود خليل الحصري",
    nameAr: "محمود خليل الحصري",
    folder: "Husary_128kbps",
    bitrate: "128kbps",
    style: "murattal",
    description: "قاری مصری، تجوید دقیق و آرام",
  },
  {
    id: "abdulbasit",
    name: "عبد الباسط عبد الصمد",
    nameAr: "عبد الباسط عبد الصمد",
    folder: "Abdul_Basit_Murattal_128kbps",
    bitrate: "128kbps",
    style: "murattal",
    description: "قاری مصری، صدای بم و پرطنین",
  },
  {
    id: "sudais",
    name: "عبد الرحمن السديس",
    nameAr: "عبد الرحمن السديس",
    folder: "Abdurrahmaan_As-Sudais_192kbps",
    bitrate: "128kbps",
    style: "standard",
    description: "امام کعبه، صدای رسا و مقرّا",
  },
];

/**
 * Build the audio URL for a specific ayah — uses our proxy API.
 * This ensures same-origin audio (no CORS) and proper streaming.
 */
export function buildAyahAudioUrl(reciter: Reciter, surahId: number, ayah: number): string {
  return `/api/quran/audio?surah=${surahId}&ayah=${ayah}&reciter=${reciter.id}`;
}

export function getReciterById(id: string): Reciter | undefined {
  return RECITERS.find((r) => r.id === id);
}

/** Default reciter — Minshawy per user request */
export const DEFAULT_RECITER = RECITERS[0];
