"use client";

import * as React from "react";
import type { AgentState } from "@/lib/agent/types";

/**
 * Agent Orb — هسته بصری زنده یار رشد
 * رندر Canvas با ۹ وضعیت، واکنش به موج صوتی و نورپردازی نرم.
 */
export interface AgentOrbHandle {
  setLevel: (v: number) => void; // 0..1 سطح صدا برای واکنش بصری
}

const STATE_COLORS: Record<AgentState, { core: string; ring: string; glow: string }> = {
  idle: { core: "#22d3ee", ring: "#0ea5e9", glow: "rgba(34,211,238,0.35)" },
  listening: { core: "#34d399", ring: "#10b981", glow: "rgba(52,211,153,0.4)" },
  processing: { core: "#fbbf24", ring: "#f59e0b", glow: "rgba(251,191,36,0.35)" },
  planning: { core: "#a78bfa", ring: "#8b5cf6", glow: "rgba(167,139,250,0.35)" },
  executing: { core: "#60a5fa", ring: "#3b82f6", glow: "rgba(96,165,250,0.4)" },
  speaking: { core: "#fb7185", ring: "#f43f5e", glow: "rgba(251,113,133,0.4)" },
  displaying: { core: "#38bdf8", ring: "#0ea5e9", glow: "rgba(56,189,248,0.35)" },
  error: { core: "#f87171", ring: "#ef4444", glow: "rgba(248,113,113,0.4)" },
  reconnecting: { core: "#94a3b8", ring: "#64748b", glow: "rgba(148,163,184,0.3)" },
};

export const AgentOrb = React.forwardRef<AgentOrbHandle, { state: AgentState; size?: number }>(
  function AgentOrb({ state, size = 260 }, ref) {
    const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
    const stateRef = React.useRef<AgentState>(state);
    const levelRef = React.useRef(0.12);
    const tRef = React.useRef(0);

    React.useEffect(() => { stateRef.current = state; }, [state]);
    React.useImperativeHandle(ref, () => ({ setLevel: (v) => { levelRef.current = Math.max(0, Math.min(1, v)); } }), []);

    React.useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      ctx.scale(dpr, dpr);

      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      let raf = 0;
      let last = performance.now();

      const draw = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        tRef.current += dt;
        const t = tRef.current;
        const st = stateRef.current;
        const c = STATE_COLORS[st];
        const level = levelRef.current;
        const cx = size / 2;
        const cy = size / 2;
        const baseR = size * 0.26;

        ctx.clearRect(0, 0, size, size);

        // ── هاله بیرونی
        const glowR = size * (0.44 + level * 0.06);
        const grad = ctx.createRadialGradient(cx, cy, baseR * 0.4, cx, cy, glowR);
        grad.addColorStop(0, c.glow);
        grad.addColorStop(0.6, c.glow.replace(/[\d.]+\)$/, "0.12)"));
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // ── حلقه‌های مداری
        const rings = st === "error" ? 2 : st === "idle" ? 3 : 4;
        for (let i = 0; i < rings; i++) {
          const speed = (st === "idle" ? 0.12 : st === "processing" || st === "planning" ? 0.9 : 0.45) * (i % 2 === 0 ? 1 : -1);
          const r = baseR + size * 0.075 * (i + 1) + Math.sin(t * 1.4 + i) * size * 0.008;
          const alpha = st === "reconnecting" ? 0.25 + 0.2 * Math.abs(Math.sin(t * 3)) : 0.28 + i * 0.08;
          ctx.beginPath();
          if (st === "reconnecting") ctx.setLineDash([6, 8]);
          ctx.strokeStyle = hexA(c.ring, alpha);
          ctx.lineWidth = 1.2;
          const start = t * speed + (i * Math.PI) / rings;
          ctx.arc(cx, cy, r, start, start + Math.PI * 1.45);
          ctx.stroke();
          ctx.setLineDash([]);
          // نقطه روی مدار
          const px = cx + Math.cos(start + Math.PI * 1.45) * r;
          const py = cy + Math.sin(start + Math.PI * 1.45) * r;
          ctx.beginPath();
          ctx.fillStyle = hexA(c.core, 0.85);
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // ── هسته
        const coreR = baseR * (1 + Math.sin(t * (st === "idle" ? 1.1 : 2.6)) * 0.045 + level * 0.18);
        const coreGrad = ctx.createRadialGradient(cx, cy - coreR * 0.3, coreR * 0.1, cx, cy, coreR);
        coreGrad.addColorStop(0, "#ffffff");
        coreGrad.addColorStop(0.25, c.core);
        coreGrad.addColorStop(0.85, c.ring);
        coreGrad.addColorStop(1, "rgba(2,6,23,0.9)");
        ctx.beginPath();
        ctx.fillStyle = coreGrad;
        ctx.shadowColor = c.glow;
        ctx.shadowBlur = 30 + level * 50;
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // ── موج صوتی دور هسته (سپکتروم دایره‌ای)
        if (st === "listening" || st === "speaking") {
          const bars = 48;
          for (let i = 0; i < bars; i++) {
            const a = (i / bars) * Math.PI * 2 + t * 0.2;
            const h = (0.15 + Math.abs(Math.sin(i * 1.7 + t * 6)) * 0.85) * level * size * 0.09;
            const r1 = coreR + 6;
            const r2 = r1 + 4 + h;
            ctx.beginPath();
            ctx.strokeStyle = hexA(c.core, 0.5);
            ctx.lineWidth = 1.4;
            ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
            ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
            ctx.stroke();
          }
        }

        // ── ذرات
        const pCount = reduced ? 0 : 14;
        for (let i = 0; i < pCount; i++) {
          const seed = i * 2.399;
          const pr = baseR + size * 0.18 + Math.sin(t * 0.7 + seed) * size * 0.05;
          const pa = t * 0.25 * (i % 2 ? 1 : -1) + seed;
          const px = cx + Math.cos(pa) * pr;
          const py = cy + Math.sin(pa) * pr * 0.85;
          ctx.beginPath();
          ctx.fillStyle = hexA(c.core, 0.35 + 0.3 * Math.abs(Math.sin(t + seed)));
          ctx.arc(px, py, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
      return () => cancelAnimationFrame(raf);
    }, [size]);

    return (
      <div className="relative select-none" style={{ width: size, height: size }}>
        <canvas ref={canvasRef} style={{ width: size, height: size }} aria-label="هسته بصری یار رشد" />
      </div>
    );
  }
);

function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}
