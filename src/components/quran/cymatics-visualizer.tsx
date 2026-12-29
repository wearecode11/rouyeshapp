"use client";

import * as React from "react";
import {
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX,
  Maximize, Minimize, ChevronDown, Loader2, AlertCircle, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toFa } from "@/lib/quran-data";
import { AudioAnalyzer } from "@/lib/cymatics/audio-analyzer";
import { ResonanceEngine, EIGEN_MODES } from "@/lib/cymatics/resonance-engine";
import { FieldRenderer, type QualityLevel } from "@/lib/cymatics/field-renderer";
import {
  RECITERS, buildAyahAudioUrl, getReciterById, DEFAULT_RECITER,
} from "@/lib/quran-audio";

export interface CymaticsVisualizerProps {
  surahId: number;
  ayah: number;
  totalAyahs: number;
  onAyahChange?: (ayah: number) => void;
  onAnalyzerReady?: (ref: React.MutableRefObject<AudioAnalyzer | null>, ready: boolean) => void;
  className?: string;
}

export function CymaticsVisualizer({
  surahId, ayah, totalAyahs, onAyahChange, onAnalyzerReady, className,
}: CymaticsVisualizerProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const analyzerRef = React.useRef<AudioAnalyzer | null>(null);
  const resonanceRef = React.useRef<ResonanceEngine | null>(null);
  const rendererRef = React.useRef<FieldRenderer | null>(null);
  const rafRef = React.useRef<number>(0);
  const lastTimeRef = React.useRef<number>(0);
  const playPromiseRef = React.useRef<Promise<void> | null>(null);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [volume, setVolume] = React.useState(1);
  const [muted, setMuted] = React.useState(false);
  const [reciterId, setReciterId] = React.useState(DEFAULT_RECITER.id);
  const [quality, setQuality] = React.useState<QualityLevel>("high");
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [glSupported, setGlSupported] = React.useState(true);
  const [audioReady, setAudioReady] = React.useState(false);
  const [showReciterMenu, setShowReciterMenu] = React.useState(false);

  const reciter = getReciterById(reciterId) ?? DEFAULT_RECITER;
  const audioUrl = React.useMemo(
    () => buildAyahAudioUrl(reciter, surahId, ayah),
    [reciter, surahId, ayah]
  );

  // ── Check WebGL2 support ──────────────────────────────────
  React.useEffect(() => {
    const err = FieldRenderer.checkSupport();
    if (err) {
      setGlSupported(false);
      setError(err);
    }
  }, []);

  // ── Initialize renderer + analyzer ───────────────────────
  React.useEffect(() => {
    if (!glSupported || !canvasRef.current) return;
    try {
      rendererRef.current = new FieldRenderer(canvasRef.current);
      analyzerRef.current = new AudioAnalyzer();
      resonanceRef.current = new ResonanceEngine();
      rendererRef.current.setQuality(quality);
      rendererRef.current.resize();
    } catch (e) {
      setError((e as Error).message);
      setGlSupported(false);
      return;
    }
    const ro = new ResizeObserver(() => rendererRef.current?.resize());
    if (containerRef.current) ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
      rendererRef.current?.dispose();
      analyzerRef.current?.dispose();
      rendererRef.current = null;
      analyzerRef.current = null;
      resonanceRef.current = null;
    };
  }, [glSupported]);

  // ── Connect analyzer on first play ────────────────────────
  const ensureAudioGraphConnected = React.useCallback(async () => {
    if (!analyzerRef.current || !audioRef.current) return;
    if (!analyzerRef.current.isReady()) {
      try {
        await analyzerRef.current.init(audioRef.current);
        setAudioReady(true);
        onAnalyzerReady?.(analyzerRef, true);
      } catch (e) {
        setError(`خطا در راه‌اندازی تحلیلگر صوتی: ${(e as Error).message}`);
      }
    } else {
      await analyzerRef.current.resume();
    }
  }, [onAnalyzerReady]);

  // ── Render loop ───────────────────────────────────────────
  React.useEffect(() => {
    if (!glSupported) return;
    const loop = (now: number) => {
      rafRef.current = requestAnimationFrame(loop);
      const dt = lastTimeRef.current ? Math.min(0.1, (now - lastTimeRef.current) / 1000) : 0.016;
      lastTimeRef.current = now;

      const analyzer = analyzerRef.current;
      const resonance = resonanceRef.current;
      const renderer = rendererRef.current;
      if (!analyzer || !resonance || !renderer) return;

      const features = analyzer.analyze();
      const excitation = resonance.update(features, dt);
      renderer.render(excitation, EIGEN_MODES);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [glSupported]);

  // ── Play/Pause handlers ───────────────────────────────────
  const handlePlay = React.useCallback(async () => {
    if (!audioRef.current) return;
    setError(null);
    await ensureAudioGraphConnected();
    if (playPromiseRef.current) {
      try { await playPromiseRef.current; } catch {}
    }
    playPromiseRef.current = audioRef.current.play();
    try {
      await playPromiseRef.current;
      analyzerRef.current?.setPaused(false);
      setIsPlaying(true);
    } catch (e) {
      const msg = (e as Error).message || "";
      if (!msg.includes("interrupted") && !msg.includes("Aborted")) {
        setError(`خطا در پخش: ${msg}`);
      }
    } finally {
      playPromiseRef.current = null;
    }
  }, [ensureAudioGraphConnected]);

  const handlePause = React.useCallback(() => {
    if (playPromiseRef.current) {
      playPromiseRef.current.then(() => audioRef.current?.pause()).catch(() => audioRef.current?.pause());
    } else {
      audioRef.current?.pause();
    }
    analyzerRef.current?.setPaused(true);
    setIsPlaying(false);
  }, []);

  const handleTogglePlay = React.useCallback(() => {
    if (isPlaying) handlePause();
    else handlePlay();
  }, [isPlaying, handlePlay, handlePause]);

  const handleSeek = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const t = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = t;
      setCurrentTime(t);
    }
  }, []);

  const handleVolume = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    setMuted(v === 0);
    if (audioRef.current) {
      audioRef.current.volume = v;
      audioRef.current.muted = v === 0;
    }
  }, []);

  const toggleMute = React.useCallback(() => {
    const newMuted = !muted;
    setMuted(newMuted);
    if (audioRef.current) audioRef.current.muted = newMuted;
  }, [muted]);

  const handlePrevAyah = React.useCallback(() => {
    if (ayah > 1) onAyahChange?.(ayah - 1);
  }, [ayah, onAyahChange]);

  const handleNextAyah = React.useCallback(() => {
    if (ayah < totalAyahs) onAyahChange?.(ayah + 1);
  }, [ayah, totalAyahs, onAyahChange]);

  // ── Audio element events ──────────────────────────────────
  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoadedMetadata = () => { setDuration(audio.duration || 0); setIsLoading(false); };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onPlay = () => { analyzerRef.current?.setPaused(false); setIsPlaying(true); };
    const onPause = () => { analyzerRef.current?.setPaused(true); setIsPlaying(false); };
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => setIsLoading(false);
    const handleAudioEnded = () => {
      setIsPlaying(false);
      analyzerRef.current?.setPaused(true);
      // Auto-advance to next ayah
      if (ayah < totalAyahs) {
        onAyahChange?.(ayah + 1);
      }
    };
    const onError = () => {
      const err = audio.error;
      let msg = "خطا در بارگذاری فایل صوتی.";
      if (err) {
        switch (err.code) {
          case 1: msg = "بارگذاری متوقف شد."; break;
          case 2: msg = "خطای شبکه در بارگذاری صوت."; break;
          case 3: msg = "خطا در decode کردن صوت."; break;
          case 4: msg = "منبع صوتی پشتیبانی نمی‌شود یا در دسترس نیست."; break;
        }
      }
      setError(msg);
      setIsLoading(false);
      setIsPlaying(false);
    };

    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("ended", handleAudioEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("ended", handleAudioEnded);
      audio.removeEventListener("error", onError);
    };
  }, [audioUrl, ayah, totalAyahs, onAyahChange]);

  // ── Reset on URL change ──────────────────────────────────
  React.useEffect(() => {
    if (audioRef.current) {
      playPromiseRef.current = null;
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);
      setIsLoading(true);
      analyzerRef.current?.setPaused(true);
      resonanceRef.current?.reset();
    }
  }, [audioUrl]);

  // ── Auto-play when ayah changes (if was playing) ────────
  const wasPlayingRef = React.useRef(false);
  React.useEffect(() => {
    wasPlayingRef.current = isPlaying;
  }, [isPlaying]);

  React.useEffect(() => {
    // If we were playing and ayah changed, auto-play the new ayah
    if (wasPlayingRef.current && audioRef.current && audioReady) {
      const timer = setTimeout(() => {
        ensureAudioGraphConnected().then(() => {
          playPromiseRef.current = audioRef.current!.play();
          playPromiseRef.current.then(() => {
            analyzerRef.current?.setPaused(false);
            setIsPlaying(true);
          }).catch(() => {}).finally(() => { playPromiseRef.current = null; });
        });
      }, 300); // small delay to let audio load
      return () => clearTimeout(timer);
    }
  }, [ayah]);

  // ── Fullscreen ───────────────────────────────────────────
  React.useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = React.useCallback(async () => {
    try {
      if (!document.fullscreenElement) await containerRef.current?.requestFullscreen();
      else await document.exitFullscreen();
    } catch {}
  }, []);

  // ── Keyboard shortcuts ────────────────────────────────────
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!containerRef.current?.contains(document.activeElement) && !isFullscreen) return;
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;
      switch (e.key) {
        case " ": case "k": e.preventDefault(); handleTogglePlay(); break;
        case "ArrowLeft": e.preventDefault(); if (audioRef.current) audioRef.current.currentTime -= 5; break;
        case "ArrowRight": e.preventDefault(); if (audioRef.current) audioRef.current.currentTime += 5; break;
        case "f": e.preventDefault(); toggleFullscreen(); break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleTogglePlay, toggleFullscreen, isFullscreen]);

  // ── Mobile quality ────────────────────────────────────────
  React.useEffect(() => {
    if (window.innerWidth < 768) {
      setQuality("medium");
      rendererRef.current?.setQuality("medium");
    }
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full overflow-hidden bg-[#0a0d10]",
        isFullscreen ? "fixed inset-0 z-50" : "rounded-2xl border",
        className
      )}
      tabIndex={0}
    >
      <audio ref={audioRef} src={audioUrl} preload="metadata" className="hidden" />

      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full block"
        style={{ display: glSupported ? "block" : "none" }}
      />

      {!glSupported && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <div className="max-w-sm">
            <AlertCircle className="h-10 w-10 text-amber-500 mx-auto mb-3" />
            <p className="text-sm font-medium text-white/90">مرورگر شما از WebGL2 پشتیبانی نمی‌کند</p>
          </div>
        </div>
      )}

      {error && glSupported && (
        <div className="absolute top-3 left-3 right-3 sm:right-auto sm:max-w-sm rounded-lg bg-rose-950/80 backdrop-blur border border-rose-500/40 p-3 text-xs text-rose-100 z-20">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="flex-1"><div className="font-medium">خطا</div><div className="mt-0.5 opacity-80">{error}</div></div>
            <button onClick={() => setError(null)} className="opacity-60 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      )}

      {isLoading && glSupported && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10">
          <div className="flex items-center gap-2 rounded-full bg-black/50 backdrop-blur px-3 py-1.5 text-xs text-white/80">
            <Loader2 className="h-3 w-3 animate-spin" />در حال بارگذاری…
          </div>
        </div>
      )}

      {/* Top-right: reciter + fullscreen */}
      {glSupported && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          <div className="relative">
            <button
              onClick={() => setShowReciterMenu(v => !v)}
              className="flex items-center gap-1.5 rounded-full bg-black/40 backdrop-blur px-3 py-1.5 text-xs text-white/80 hover:bg-black/60 transition-colors"
            >
              <span className="hidden sm:inline">قاری:</span>
              <span className="font-medium text-white/90 truncate max-w-[100px]">{reciter.name}</span>
              <ChevronDown className="h-3 w-3" />
            </button>
            {showReciterMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowReciterMenu(false)} />
                <div className="absolute left-0 mt-1 w-64 rounded-xl border bg-popover shadow-xl overflow-hidden z-20 max-h-72 overflow-y-auto">
                  <div className="p-2 border-b"><div className="text-xs font-semibold">انتخاب قاری</div></div>
                  {RECITERS.map(r => (
                    <button key={r.id} onClick={() => { setReciterId(r.id); setShowReciterMenu(false); }}
                      className={cn("w-full text-right p-2.5 hover:bg-secondary transition-colors", r.id === reciterId && "bg-secondary")}>
                      <div className="text-sm font-medium">{r.name}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">{r.description}</div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          <button onClick={toggleFullscreen}
            className="rounded-full bg-black/40 backdrop-blur p-2 text-white/70 hover:bg-black/60 transition-colors"
            aria-label="تمام صفحه">
            {isFullscreen ? <Minimize className="h-3.5 w-3.5" /> : <Maximize className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}

      {/* Center play button when paused */}
      {glSupported && !isPlaying && !isLoading && (
        <button onClick={handlePlay} className="absolute inset-0 flex items-center justify-center group z-5" aria-label="پخش تلاوت">
          <div className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-white/20 group-hover:scale-105 transition-all">
            <Play className="h-7 w-7 text-white fill-white ml-0.5" />
          </div>
        </button>
      )}

      {/* Bottom: ayah badge + controls */}
      {glSupported && (
        <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent z-10">
          <div className="flex items-center justify-between mb-2">
            <Badge className="bg-amber-500/20 border-amber-400/30 text-amber-100 backdrop-blur text-xs">
              سورهٔ {toFa(surahId)} • آیهٔ {toFa(ayah)} از {toFa(totalAyahs)}
            </Badge>
            {audioReady && (
              <Badge variant="outline" className="bg-emerald-500/15 border-emerald-400/30 text-emerald-200 backdrop-blur text-[10px] gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-soft-pulse" />
                تشدید زنده
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] text-white/60 tabular-nums w-10 text-center">{formatTime(currentTime)}</span>
            <input type="range" min={0} max={duration || 0} value={currentTime} onChange={handleSeek}
              className="flex-1 h-1 accent-amber-400 cursor-pointer" aria-label="جابجایی در صوت" />
            <span className="text-[10px] text-white/60 tabular-nums w-10 text-center">{formatTime(duration)}</span>
          </div>

          <div className="flex items-center justify-center gap-2">
            <button onClick={handlePrevAyah} disabled={ayah <= 1}
              className="rounded-full bg-white/10 backdrop-blur p-2 text-white/80 hover:bg-white/20 disabled:opacity-30 transition-colors" aria-label="آیهٔ قبل">
              <SkipForward className="h-4 w-4" />
            </button>
            <button onClick={handleTogglePlay}
              className="rounded-full bg-white text-black p-2.5 hover:scale-105 transition-transform" aria-label={isPlaying ? "توقف" : "پخش"}>
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
            </button>
            <button onClick={handleNextAyah} disabled={ayah >= totalAyahs}
              className="rounded-full bg-white/10 backdrop-blur p-2 text-white/80 hover:bg-white/20 disabled:opacity-30 transition-colors" aria-label="آیهٔ بعد">
              <SkipBack className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 mr-2">
              <button onClick={toggleMute}
                className="rounded-full bg-white/10 backdrop-blur p-2 text-white/70 hover:bg-white/20 transition-colors" aria-label={muted ? "فعال‌سازی صدا" : "بی‌صدا"}>
                {muted || volume === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={handleVolume}
                className="w-16 h-1 accent-amber-400 cursor-pointer hidden sm:block" aria-label="بلندی صدا" />
            </div>
          </div>
        </div>
      )}

      {isFullscreen && (
        <div className="absolute top-3 left-3 text-[10px] text-white/40 pointer-events-none z-10">
          Esc برای خروج • F برای تمام‌صفحه • Space برای پخش/توقف
        </div>
      )}
    </div>
  );
}

function formatTime(s: number): string {
  if (!s || !isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}
