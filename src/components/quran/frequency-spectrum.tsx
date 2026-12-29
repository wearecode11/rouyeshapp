"use client";

import * as React from "react";
import type { AudioAnalyzer } from "@/lib/cymatics/audio-analyzer";
import { toFa } from "@/lib/quran-data";
import { cn } from "@/lib/utils";

/**
 * FrequencySpectrum — a minimal, elegant live frequency visualization.
 *
 * Reads REAL FFT data from the AudioAnalyzer (getFloatFrequencyData via a
 * shared ref). NOT a fake animation.
 *
 * Renders a smooth spectrum curve (not gaming-style equalizer bars).
 * Shows a single dominant-frequency label (e.g., "۲.۴ kHz") when active.
 *
 * Designed to be a subtle informational layer beneath the Cymatics visualizer,
 * never competing with it.
 */
export function FrequencySpectrum({
  analyzerRef,
  audioReady,
  className,
}: {
  analyzerRef: React.MutableRefObject<AudioAnalyzer | null>;
  audioReady: boolean;
  className?: string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [domFreq, setDomFreq] = React.useState(0);
  const [isActive, setIsActive] = React.useState(false);

  // Animation loop — reads real FFT data each frame
  React.useEffect(() => {
    let raf = 0;
    let lastDomUpdate = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      const analyzer = analyzerRef.current;
      if (!canvas || !analyzer || !analyzer.isReady()) {
        drawIdle(canvas);
        return;
      }

      const freqData = analyzer.getFrequencyData();
      if (!freqData) {
        drawIdle(canvas);
        return;
      }

      drawSpectrum(canvas, freqData);

      // Update dominant frequency label at ~10Hz (not every frame)
      if (now - lastDomUpdate > 100) {
        const features = analyzer.getLastFeatures();
        if (features && features.dominantPeaks.length > 0) {
          setDomFreq(features.dominantPeaks[0].freqHz);
          setIsActive(features.isActive);
        } else {
          setIsActive(false);
        }
        lastDomUpdate = now;
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [analyzerRef]);

  return (
    <div className={cn("relative", className)}>
      <div className="flex items-center justify-between mb-1.5 px-1">
        <div className="flex items-center gap-1.5">
          <span className={cn(
            "h-1.5 w-1.5 rounded-full transition-colors",
            isActive ? "bg-amber-400 animate-soft-pulse" : "bg-muted-foreground/30"
          )} />
          <span className="text-[10px] text-muted-foreground">طیف فرکانس زنده</span>
        </div>
        {isActive && audioReady && domFreq > 0 && (
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {formatFreq(domFreq)}
          </span>
        )}
      </div>
      <canvas
        ref={canvasRef}
        className="w-full h-10 rounded-md bg-secondary/40"
        aria-label="نمایش طیف فرکانس صوتی"
      />
    </div>
  );
}

// ── Canvas drawing ─────────────────────────────────────────

function drawIdle(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  // Flat line
  ctx.strokeStyle = "rgba(128,128,128,0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
}

function drawSpectrum(canvas: HTMLCanvasElement | null, freqData: Float32Array) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Use only the meaningful portion of the spectrum (skip inaudible high bins)
  // freqData is in dBFS (-100..maxDb). We use a slice up to ~8kHz for display.
  const bins = freqData.length;
  const sampleRate = 44100; // typical
  const nyquist = sampleRate / 2;
  const maxDisplayHz = 8000;
  const displayBins = Math.min(bins, Math.floor((maxDisplayHz / nyquist) * bins));
  const usableBins = Math.max(64, displayBins);

  // Convert dB → normalized magnitude (0..1)
  const minDb = -100;
  const maxDb = -10;
  const range = maxDb - minDb;

  // Downsample to ~80 points for smooth curve
  const pointCount = 80;
  const points: number[] = [];
  const binsPerPoint = Math.max(1, Math.floor(usableBins / pointCount));
  for (let i = 0; i < pointCount; i++) {
    let sum = 0;
    let count = 0;
    const start = i * binsPerPoint;
    const end = Math.min(usableBins, start + binsPerPoint);
    for (let j = start; j < end; j++) {
      const db = freqData[j];
      const clamped = Math.max(minDb, db);
      const norm = (clamped - minDb) / range;
      sum += norm;
      count++;
    }
    points.push(count > 0 ? sum / count : 0);
  }

  // Draw smooth filled curve
  const stepX = w / (pointCount - 1);

  // Gradient fill
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, "rgba(245, 158, 11, 0.25)");
  gradient.addColorStop(0.5, "rgba(245, 158, 11, 0.10)");
  gradient.addColorStop(1, "rgba(245, 158, 11, 0)");

  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let i = 0; i < pointCount; i++) {
    const x = i * stepX;
    const y = h - points[i] * h * 0.9;
    if (i === 0) ctx.lineTo(x, y);
    else {
      // Smooth with quadratic curve through midpoints
      const prevX = (i - 1) * stepX;
      const prevY = h - points[i - 1] * h * 0.9;
      const midX = (prevX + x) / 2;
      const midY = (prevY + y) / 2;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
    }
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Stroke the top edge
  ctx.beginPath();
  for (let i = 0; i < pointCount; i++) {
    const x = i * stepX;
    const y = h - points[i] * h * 0.9;
    if (i === 0) ctx.moveTo(x, y);
    else {
      const prevX = (i - 1) * stepX;
      const prevY = h - points[i - 1] * h * 0.9;
      const midX = (prevX + x) / 2;
      const midY = (prevY + y) / 2;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
    }
  }
  ctx.strokeStyle = "rgba(245, 158, 11, 0.6)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function formatFreq(hz: number): string {
  if (hz >= 1000) {
    return `${toFa((hz / 1000).toFixed(1))} kHz`;
  }
  return `${toFa(Math.round(hz))} Hz`;
}
