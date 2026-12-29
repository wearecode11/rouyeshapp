"use client";

import * as React from "react";
import {
  BookOpen, Search, ChevronLeft, ChevronRight, X,
  Play, Pause, SkipForward, SkipBack, Volume2, VolumeX,
  Menu, Network, Loader2, AlertCircle, PanelRightClose, PanelRightOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toFa } from "@/lib/quran-data";
import { toast } from "@/hooks/use-toast";
import type { SessionUser } from "@/hooks/use-session";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { CymaticsPlayer } from "@/components/quran/cymatics-player";
import type { AudioAnalyzer } from "@/lib/cymatics/audio-analyzer";
import {
  RECITERS, buildAyahAudioUrl, getReciterById, DEFAULT_RECITER,
} from "@/lib/quran-audio";

type Surah = {
  id: number; name: string; nameFa: string; englishName: string;
  revelationType: string; ayahCount: number; order: number;
};
type Ayah = {
  id: string; surahId: number; number: number; text: string;
  translationFa: string; tafsirFa?: string | null; juz: number; page: number;
};
type SurahDetail = { surah: Surah; ayahs: Ayah[] };

export function QuranView({ user }: { user: SessionUser }) {
  void user;

  const [surahs, setSurahs] = React.useState<Surah[]>([]);
  const [surahsLoading, setSurahsLoading] = React.useState(true);
  const [activeSurah, setActiveSurah] = React.useState<SurahDetail | null>(null);
  const [surahLoading, setSurahLoading] = React.useState(false);
  const [currentAyah, setCurrentAyah] = React.useState(1);
  const [surahSearch, setSurahSearch] = React.useState("");
  const [mobileSurahOpen, setMobileSurahOpen] = React.useState(false);
  const [showSidePanel, setShowSidePanel] = React.useState(true);

  // Audio state
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const analyzerRef = React.useRef<AudioAnalyzer | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [volume, setVolume] = React.useState(1);
  const [muted, setMuted] = React.useState(false);
  const [reciterId, setReciterId] = React.useState(DEFAULT_RECITER.id);
  const [error, setError] = React.useState<string | null>(null);
  const [audioReady, setAudioReady] = React.useState(false);
  const playPromiseRef = React.useRef<Promise<void> | null>(null);
  const wasPlayingRef = React.useRef(false);

  const reciter = getReciterById(reciterId) ?? DEFAULT_RECITER;
  const audioUrl = React.useMemo(
    () => buildAyahAudioUrl(reciter, activeSurah?.surah.id || 1, currentAyah),
    [reciter, activeSurah, currentAyah]
  );

  // ── Load surah list ──────────────────────────────────────
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/quran", { cache: "no-store" });
        if (!res.ok) throw new Error("خطا");
        const data = await res.json();
        if (!cancelled) {
          setSurahs(data.surahs ?? []);
          if (data.surahs?.length > 0) openSurah(data.surahs[0].id);
        }
      } catch (e: any) {
        toast({ title: "خطا", description: e?.message, variant: "destructive" });
      } finally {
        if (!cancelled) setSurahsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const openSurah = React.useCallback(async (surahId: number) => {
    setSurahLoading(true);
    setActiveSurah(null);
    setCurrentAyah(1);
    setMobileSurahOpen(false);
    try {
      const res = await fetch(`/api/quran?surahId=${surahId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("خطا");
      const data: SurahDetail = await res.json();
      setActiveSurah(data);
    } catch (e: any) {
      toast({ title: "خطا", description: e?.message, variant: "destructive" });
    } finally {
      setSurahLoading(false);
    }
  }, []);

  const filteredSurahs = React.useMemo(() => {
    if (!surahSearch.trim()) return surahs;
    const q = surahSearch.trim();
    return surahs.filter(s =>
      s.name.includes(q) || s.nameFa.includes(q) ||
      s.englishName.toLowerCase().includes(q.toLowerCase()) ||
      String(s.id).includes(q)
    );
  }, [surahs, surahSearch]);

  const currentAyahData = activeSurah?.ayahs.find(a => a.number === currentAyah);

  // ── Audio: ensure analyzer connected ─────────────────────
  const ensureAudio = React.useCallback(async () => {
    if (!audioRef.current) return;
    if (!analyzerRef.current) {
      // Create analyzer lazily
      const { AudioAnalyzer } = await import("@/lib/cymatics/audio-analyzer");
      analyzerRef.current = new AudioAnalyzer();
    }
    if (!analyzerRef.current.isReady()) {
      try {
        await analyzerRef.current.init(audioRef.current);
        setAudioReady(true);
      } catch (e) {
        setError(`خطا در راه‌اندازی تحلیلگر: ${(e as Error).message}`);
      }
    } else {
      await analyzerRef.current.resume();
    }
  }, []);

  // ── Play/Pause ───────────────────────────────────────────
  const handlePlay = React.useCallback(async () => {
    if (!audioRef.current) return;
    setError(null);
    await ensureAudio();
    if (playPromiseRef.current) { try { await playPromiseRef.current; } catch {} }
    playPromiseRef.current = audioRef.current.play();
    try {
      await playPromiseRef.current;
      analyzerRef.current?.setPaused(false);
      setIsPlaying(true);
    } catch (e) {
      const msg = (e as Error).message || "";
      if (!msg.includes("interrupted") && !msg.includes("Aborted"))
        setError(`خطا در پخش: ${msg}`);
    } finally {
      playPromiseRef.current = null;
    }
  }, [ensureAudio]);

  const handlePause = React.useCallback(() => {
    if (playPromiseRef.current)
      playPromiseRef.current.then(() => audioRef.current?.pause()).catch(() => audioRef.current?.pause());
    else audioRef.current?.pause();
    analyzerRef.current?.setPaused(true);
    setIsPlaying(false);
  }, []);

  const togglePlay = React.useCallback(() => {
    if (isPlaying) handlePause(); else handlePlay();
  }, [isPlaying, handlePlay, handlePause]);

  // ── Audio events ─────────────────────────────────────────
  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onMeta = () => { setDuration(audio.duration || 0); setIsLoading(false); };
    const onTime = () => setCurrentTime(audio.currentTime);
    const onPlay = () => { analyzerRef.current?.setPaused(false); setIsPlaying(true); };
    const onPause = () => { analyzerRef.current?.setPaused(true); setIsPlaying(false); };
    const onWait = () => setIsLoading(true);
    const onCan = () => setIsLoading(false);
    const onEnded = () => {
      setIsPlaying(false);
      analyzerRef.current?.setPaused(true);
      if (activeSurah && currentAyah < activeSurah.surah.ayahCount)
        setCurrentAyah(c => c + 1);
    };
    const onErr = () => {
      const err = audio.error;
      let msg = "خطا در بارگذاری صوت.";
      if (err) {
        switch (err.code) {
          case 2: msg = "خطای شبکه."; break;
          case 4: msg = "فایل صوتی یافت نشد."; break;
        }
      }
      setError(msg); setIsLoading(false); setIsPlaying(false);
    };
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWait);
    audio.addEventListener("canplay", onCan);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onErr);
    return () => {
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWait);
      audio.removeEventListener("canplay", onCan);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onErr);
    };
  }, [audioUrl, activeSurah, currentAyah]);

  // ── Auto-play when ayah changes (if was playing) ────────
  React.useEffect(() => { wasPlayingRef.current = isPlaying; }, [isPlaying]);
  React.useEffect(() => {
    if (wasPlayingRef.current && audioRef.current) {
      const t = setTimeout(() => {
        ensureAudio().then(() => {
          if (!audioRef.current) return;
          playPromiseRef.current = audioRef.current.play();
          playPromiseRef.current.then(() => {
            analyzerRef.current?.setPaused(false);
            setIsPlaying(true);
          }).catch(() => {}).finally(() => { playPromiseRef.current = null; });
        });
      }, 300);
      return () => clearTimeout(t);
    }
  }, [currentAyah]);

  // ── Reset on URL change ──────────────────────────────────
  React.useEffect(() => {
    playPromiseRef.current = null;
    setCurrentTime(0); setDuration(0);
    setIsPlaying(false); setIsLoading(true);
    analyzerRef.current?.setPaused(true);
  }, [audioUrl]);

  // ── Keyboard ─────────────────────────────────────────────
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === " " || e.key === "k") { e.preventDefault(); togglePlay(); }
      if (e.key === "ArrowLeft" && audioRef.current) audioRef.current.currentTime -= 5;
      if (e.key === "ArrowRight" && audioRef.current) audioRef.current.currentTime += 5;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = parseFloat(e.target.value);
    if (audioRef.current) { audioRef.current.currentTime = t; setCurrentTime(t); }
  };
  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v); setMuted(v === 0);
    if (audioRef.current) { audioRef.current.volume = v; audioRef.current.muted = v === 0; }
  };
  const toggleMute = () => {
    const m = !muted; setMuted(m);
    if (audioRef.current) audioRef.current.muted = m;
  };
  const prevAyah = () => { if (currentAyah > 1) setCurrentAyah(c => c - 1); };
  const nextAyah = () => { if (activeSurah && currentAyah < activeSurah.surah.ayahCount) setCurrentAyah(c => c + 1); };

  // ── Surah selector ────────────────────────────────────────
  const SurahSelector = (
    <div className="flex flex-col h-full">
      <div className="p-2 border-b space-y-2">
        <div className="flex items-center gap-1.5">
          <BookOpen className="size-3.5 text-amber-600" />
          <span className="text-xs font-semibold">سوره‌ها</span>
          <Badge variant="outline" className="text-[9px] ml-auto">{toFa(surahs.length)}</Badge>
        </div>
        <div className="relative">
          <Search className="absolute right-2 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
          <Input value={surahSearch} onChange={e => setSurahSearch(e.target.value)}
            placeholder="جستجو…" className="h-7 pr-7 text-xs" />
        </div>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-1">
          {surahsLoading ? (
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8 mb-0.5" />)
          ) : filteredSurahs.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">یافت نشد</p>
          ) : (
            filteredSurahs.map(s => {
              const isActive = activeSurah?.surah.id === s.id;
              return (
                <button key={s.id} onClick={() => openSurah(s.id)}
                  className={cn("w-full flex items-center gap-2 p-1.5 rounded-md transition-colors text-right",
                    isActive ? "bg-amber-500/10 ring-1 ring-amber-500/30" : "hover:bg-secondary")}>
                  <span className={cn("w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-semibold shrink-0 tabular-nums",
                    isActive ? "bg-amber-500 text-white" : "bg-secondary text-muted-foreground")}>{toFa(s.id)}</span>
                  <span className="ayah-text text-xs leading-none flex-1 truncate">{s.name}</span>
                  <span className="text-[8px] text-muted-foreground shrink-0">{toFa(s.ayahCount)}</span>
                </button>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-3rem-2.5rem)]">
      <audio ref={audioRef} src={audioUrl} preload="metadata" className="hidden" />

      {/* Desktop surah sidebar */}
      {showSidePanel && (
        <aside className="hidden lg:flex w-52 shrink-0 flex-col border-l border-border bg-card/30">
          {SurahSelector}
        </aside>
      )}

      {/* Mobile drawer */}
      <Sheet open={mobileSurahOpen} onOpenChange={setMobileSurahOpen}>
        <SheetContent side="right" className="w-64 p-0">
          <SheetHeader className="p-2 border-b"><SheetTitle className="text-xs text-right">سوره‌ها</SheetTitle></SheetHeader>
          {SurahSelector}
        </SheetContent>
      </Sheet>

      {/* Main area — cymatics + ayah side by side, everything on one screen */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <div className="flex items-center gap-2 px-3 py-2 border-b shrink-0">
          <Button variant="ghost" size="icon" className="size-7 lg:hidden" onClick={() => setMobileSurahOpen(true)}>
            <Menu className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-7 hidden lg:flex"
            onClick={() => setShowSidePanel(v => !v)} title="نمایش/پنهان کردن لیست سوره‌ها">
            {showSidePanel ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
          </Button>
          {activeSurah ? (
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="size-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                <span className="ayah-text text-sm">{activeSurah.surah.name}</span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{activeSurah.surah.nameFa || activeSurah.surah.name}</div>
                <div className="text-[10px] text-muted-foreground">
                  {toFa(activeSurah.surah.id)} • {toFa(activeSurah.surah.ayahCount)} آیه • {activeSurah.surah.revelationType === "MECCAN" ? "مکی" : "مدنی"}
                </div>
              </div>
            </div>
          ) : (
            <Skeleton className="h-8 w-40" />
          )}
          <button
            onClick={() => { if (activeSurah) window.location.hash = `knowledge?surahId=${activeSurah.surah.id}&ayah=${currentAyah}`; }}
            className="rounded-lg border p-1.5 text-muted-foreground hover:text-amber-600 hover:border-amber-500/30 transition-colors"
            title="دانش قرآن" aria-label="دانش قرآن"
          >
            <Network className="size-3.5" />
          </button>
        </div>

        {/* Content — cymatics + ayah on one screen */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Cymatics area */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-3 bg-[#0b0b18] relative">
            {error && (
              <div className="absolute top-2 left-2 right-2 rounded-lg bg-rose-950/80 border border-rose-500/40 p-2 text-xs text-rose-100 z-20 flex items-start gap-2">
                <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
                <span className="flex-1">{error}</span>
                <button onClick={() => setError(null)}><X className="size-3" /></button>
              </div>
            )}
            {isLoading && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 rounded-full bg-black/50 px-3 py-1 text-xs text-white/80">
                <Loader2 className="size-3 animate-spin" />بارگذاری…
              </div>
            )}
            <CymaticsPlayer analyzerRef={analyzerRef} isAudioPlaying={isPlaying} className="w-full h-full" />
            {/* Center play button when paused */}
            {!isPlaying && !isLoading && audioReady && (
              <button onClick={togglePlay}
                className="absolute inset-0 flex items-center justify-center z-5"
                aria-label="پخش">
                <div className="size-14 rounded-full bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center hover:bg-white/20 hover:scale-105 transition-all">
                  <Play className="size-6 text-white fill-white ml-0.5" />
                </div>
              </button>
            )}
          </div>

          {/* Ayah panel — side by side on desktop, below on mobile */}
          <div className="lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-r border-border flex flex-col max-h-[40%] lg:max-h-none">
            {currentAyahData ? (
              <div className="flex-1 overflow-y-auto scroll-rouyesh p-4">
                <Badge className="bg-amber-500/15 border-amber-400/30 text-amber-700 dark:text-amber-300 gap-1 text-[10px] mb-3">
                  آیهٔ {toFa(currentAyahData.number)} از {toFa(activeSurah?.surah.ayahCount || 0)}
                </Badge>
                <div dir="rtl" className="ayah-text text-xl text-center leading-loose py-3">
                  {currentAyahData.text}
                  <span className="inline-flex items-center justify-center size-6 mx-1 align-middle rounded-full bg-secondary text-foreground text-xs font-sans">
                    {toFa(currentAyahData.number)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground text-center leading-7 mt-2">
                  {currentAyahData.translationFa}
                </p>
                {currentAyahData.tafsirFa && (
                  <details className="mt-3">
                    <summary className="text-[11px] text-muted-foreground cursor-pointer hover:text-foreground">نمایش تفسیر</summary>
                    <div className="rounded-lg bg-secondary/40 p-2.5 text-xs leading-6 text-muted-foreground mt-1">
                      {currentAyahData.tafsirFa}
                    </div>
                  </details>
                )}
              </div>
            ) : surahLoading ? (
              <div className="p-4"><Skeleton className="h-24" /></div>
            ) : null}
          </div>
        </div>

        {/* Bottom audio player bar */}
        <div className="shrink-0 border-t bg-card/50 backdrop-blur px-3 py-2">
          <div className="flex items-center gap-2">
            {/* Seek bar */}
            <span className="text-[10px] text-muted-foreground tabular-nums w-8 text-center">{fmt(currentTime)}</span>
            <input type="range" min={0} max={duration || 0} value={currentTime} onChange={handleSeek}
              className="flex-1 h-1 accent-amber-500 cursor-pointer" />
            <span className="text-[10px] text-muted-foreground tabular-nums w-8 text-center">{fmt(duration)}</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-1">
            <button onClick={prevAyah} disabled={currentAyah <= 1}
              className="rounded-full bg-secondary p-1.5 hover:bg-secondary/80 disabled:opacity-30 transition-colors" aria-label="آیه قبل">
              <SkipForward className="size-3.5" />
            </button>
            <button onClick={togglePlay}
              className="rounded-full bg-amber-500 text-white p-2 hover:scale-105 transition-transform" aria-label={isPlaying ? "توقف" : "پخش"}>
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
            </button>
            <button onClick={nextAyah} disabled={!activeSurah || currentAyah >= activeSurah.surah.ayahCount}
              className="rounded-full bg-secondary p-1.5 hover:bg-secondary/80 disabled:opacity-30 transition-colors" aria-label="آیه بعد">
              <SkipBack className="size-3.5" />
            </button>
            {/* Volume */}
            <button onClick={toggleMute}
              className="rounded-full bg-secondary p-1.5 hover:bg-secondary/80 transition-colors mr-2" aria-label="صدا">
              {muted || volume === 0 ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
            </button>
            <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={handleVolume}
              className="w-12 h-1 accent-amber-500 cursor-pointer hidden sm:block" aria-label="بلندی" />
            {/* Reciter */}
            <select value={reciterId} onChange={e => setReciterId(e.target.value)}
              className="text-[10px] bg-secondary border rounded px-1.5 py-1 mr-auto max-w-[100px]">
              {RECITERS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        </div>
      </main>
    </div>
  );
}

function fmt(s: number): string {
  if (!s || !isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}
