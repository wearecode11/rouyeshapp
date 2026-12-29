"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import type { AudioAnalyzer } from "@/lib/cymatics/audio-analyzer";
import {
  type CymaticsState, createState, setFrequency, amplitudeAt, spectrum, nearestMode,
} from "@/lib/cymatics/cymatics-math";

/**
 * CymaticsCanvas — real sand-grain simulation on a vibrating drumhead.
 *
 * Adapted from evoluteur/cymatics (MIT, Olivier Giulieri).
 *
 * The standing-wave field is computed from the wave equation (Bessel
 * functions). Real audio frequency selects which mode resonates.
 * Sand grains are shaken where the plate moves and stay where it
 * doesn't, so they walk downhill to the nodal lines. The Chladni
 * figure emerges from physics, not from a pre-drawn pattern.
 *
 * When audio is silent, the plate still shows its last pattern
 * (settled grains) but no new shaking occurs.
 */

interface Grain {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

const PALETTE = {
  sand: "#ffd77a",
  crest: "#d4af37",
  trough: "#4a6fd4",
  ink: "#0b0b18",
  border: "#ffffff26",
};

export function CymaticsCanvas({
  analyzerRef,
  className,
}: {
  analyzerRef: React.MutableRefObject<AudioAnalyzer | null>;
  className?: string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const stateRef = React.useRef<CymaticsState>(createState(0.3, 20000));
  const grainsRef = React.useRef<Grain[]>([]);
  const fieldCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const runningRef = React.useRef(true);
  const rafRef = React.useRef(0);

  // ── Scatter grains randomly on the plate ────────────────
  const scatter = React.useCallback(() => {
    const grains: Grain[] = [];
    const count = stateRef.current.grains;
    while (grains.length < count) {
      const x = Math.random();
      const y = Math.random();
      const dx = x * 2 - 1;
      const dy = y * 2 - 1;
      if (dx * dx + dy * dy <= 1) {
        grains.push({
          x, y,
          ox: (Math.random() - 0.5) * 0.006,
          oy: (Math.random() - 0.5) * 0.006,
        });
      }
    }
    grainsRef.current = grains;
  }, []);

  // ── Distance to nearest nodal line ────────────────────────
  const toNode = (x: number, y: number) => {
    const h = 0.0025;
    const at = (px: number, py: number) => Math.abs(amplitudeAt(stateRef.current, px, py)) || 0;
    const gx = (at(x + h, y) - at(x - h, y)) / (2 * h);
    const gy = (at(x, y + h) - at(x, y - h)) / (2 * h);
    const length = Math.hypot(gx, gy) + 1e-9;
    return {
      distance: Math.min(at(x, y) / length, 1),
      gx: gx / length,
      gy: gy / length,
    };
  };

  // ── Shake grains toward nodal lines ────────────────────────
  const shake = React.useCallback((energy: number) => {
    const grains = grainsRef.current;
    const step = 0.006 * energy;
    const jitter = 0.10 * energy;
    const reach = 0.09;
    for (let i = 0; i < grains.length; i++) {
      const g = grains[i];
      const { distance, gx, gy } = toNode(g.x, g.y);
      if (distance < 0.0012) continue;
      const drive = Math.min(distance / reach, 1);
      const nx = g.x - step * drive * gx + (Math.random() - 0.5) * jitter * drive * distance;
      const ny = g.y - step * drive * gy + (Math.random() - 0.5) * jitter * drive * distance;
      const dx = nx * 2 - 1;
      const dy = ny * 2 - 1;
      if (dx * dx + dy * dy <= 1) {
        grains[i] = { ...g, x: nx, y: ny };
      }
    }
  }, []);

  // ── Build the standing-wave field (offscreen canvas) ──────
  const buildField = React.useCallback(() => {
    const n = 260;
    const field = document.createElement("canvas");
    field.width = field.height = n;
    const ctx = field.getContext("2d")!;
    const image = ctx.createImageData(n, n);
    let peak = 0;
    const values = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const v = amplitudeAt(stateRef.current, i / (n - 1), j / (n - 1));
        values[j * n + i] = v;
        if (!isNaN(v)) peak = Math.max(peak, Math.abs(v));
      }
    }
    const crest = [212, 175, 55];
    const trough = [74, 111, 212];
    for (let k = 0; k < n * n; k++) {
      const v = values[k];
      const p = k * 4;
      if (isNaN(v)) {
        image.data[p + 3] = 0;
        continue;
      }
      const t = Math.abs(v) / (peak || 1);
      const c = v >= 0 ? crest : trough;
      image.data[p] = c[0] * t;
      image.data[p + 1] = c[1] * t;
      image.data[p + 2] = c[2] * t;
      image.data[p + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    fieldCanvasRef.current = field;
  }, []);

  // ── Draw ──────────────────────────────────────────────────
  const draw = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    ctx.clearRect(0, 0, w, w);

    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w / 2 - 1, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(0, 0, w, w);

    const state = stateRef.current;
    if (state.render !== "sand" && fieldCanvasRef.current) {
      ctx.globalAlpha = state.render === "both" ? 0.5 : 1;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(fieldCanvasRef.current, 0, 0, w, w);
      ctx.globalAlpha = 1;
    }

    if (state.render !== "field") {
      ctx.fillStyle = PALETTE.sand;
      const r = Math.max(0.9, w / 900);
      for (const g of grainsRef.current) {
        ctx.fillRect((g.x + g.ox) * w - r, (g.y + g.oy) * w - r, r * 2, r * 2);
      }
    }
    ctx.restore();

    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, w / 2, w / 2 - 1, 0, Math.PI * 2);
    ctx.stroke();
  }, []);

  // ── Resize ────────────────────────────────────────────────
  const resize = React.useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const box = container.getBoundingClientRect();
    const side = Math.round(Math.min(box.width, box.height) * (window.devicePixelRatio || 1));
    canvas.width = canvas.height = Math.max(side, 200);
    draw();
  }, [draw]);

  // ── Init ──────────────────────────────────────────────────
  React.useEffect(() => {
    scatter();
    buildField();
    resize();
    const ro = new ResizeObserver(resize);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [scatter, buildField, resize]);

  // ── Animation loop: read audio → update mode → shake → draw ─
  React.useEffect(() => {
    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      if (!runningRef.current) return;

      // Read real audio features
      const analyzer = analyzerRef.current;
      let energy = 0;
      if (analyzer && analyzer.isReady()) {
        const features = analyzer.getLastFeatures();
        if (features && features.isActive) {
          energy = Math.min(1, features.rms * 8);

          // Map dominant frequency to mode
          if (features.dominantPeaks.length > 0) {
            const domFreq = features.dominantPeaks[0].freqHz;
            // Clamp to a meaningful range for our membrane modes
            const clampedFreq = Math.max(40, Math.min(4000, domFreq));
            const oldMode = stateRef.current.mode;
            const newMode = setFrequency(stateRef.current, clampedFreq);
            if (oldMode.n !== newMode.n || oldMode.s !== newMode.s) {
              buildField();
            }
          }
        }
      }

      // Shake grains (only when there's audio energy)
      if (energy > 0.01) {
        shake(energy);
      }

      draw();
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [buildField, draw]);

  return (
    <div ref={containerRef} className={cn("relative flex items-center justify-center w-full h-full", className)}>
      <canvas ref={canvasRef} className="block max-w-full max-h-full" style={{ aspectRatio: "1" }} />
    </div>
  );
}
