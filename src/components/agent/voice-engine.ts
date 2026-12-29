"use client";

/**
 * Voice Engine — موتور صوتی محلی (بدون نیاز به کلید)
 * - تشخیص گفتار فارسی با Web Speech API
 * - گفتار ایجنت با SpeechSynthesis فارسی
 * - تحلیل سطح صدا برای واکنش بصری Orb
 * - تشخیص نوبت صحبت (VAD ساده مبتنی بر انرژی)
 */

export type LocalVoiceState = "idle" | "listening" | "speaking";

export interface VoiceEngineHandlers {
  onState?: (s: LocalVoiceState) => void;
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onLevel?: (level: number) => void;
}

type SRWindow = Window & {
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  SpeechRecognition?: new () => SpeechRecognitionLike;
};

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string }; length: number }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
};

export class LocalVoiceEngine {
  private rec: SpeechRecognitionLike | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private raf = 0;
  private stream: MediaStream | null = null;
  private handlers: VoiceEngineHandlers;
  private manualStop = false;

  constructor(handlers: VoiceEngineHandlers = {}) {
    this.handlers = handlers;
  }

  get supported(): boolean {
    const w = window as SRWindow;
    return Boolean(w.webkitSpeechRecognition || w.SpeechRecognition);
  }

  get ttsSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  async startListening(lang = "fa-IR") {
    if (!this.supported) return false;
    this.manualStop = false;
    await this.startLevelMeter();
    const w = window as SRWindow;
    const Ctor = w.webkitSpeechRecognition || w.SpeechRecognition;
    if (!Ctor) return false;
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => this.handlers.onState?.("listening");
    rec.onresult = (ev) => {
      let interim = "";
      let finalText = "";
      for (let i = 0; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      if (interim) this.handlers.onInterim?.(interim);
      if (finalText) this.handlers.onFinal?.(finalText.trim());
    };
    rec.onerror = (ev) => {
      if (ev.error === "not-allowed") this.handlers.onFinal?.("__MIC_DENIED__");
    };
    rec.onend = () => {
      this.stopLevelMeter();
      if (!this.manualStop) this.handlers.onState?.("idle");
    };
    this.rec = rec;
    try {
      rec.start();
      return true;
    } catch {
      return false;
    }
  }

  stopListening() {
    this.manualStop = true;
    try {
      this.rec?.abort();
    } catch {}
    this.rec = null;
    this.stopLevelMeter();
  }

  /** گفتن متن با صدای فارسی؛ resolve پس از پایان پخش */
  speak(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (!this.ttsSupported || !text.trim()) return resolve();
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.slice(0, 600));
      u.lang = "fa-IR";
      u.rate = 1;
      u.pitch = 1;
      const voices = window.speechSynthesis.getVoices();
      const fa = voices.find((v) => v.lang?.toLowerCase().startsWith("fa"));
      if (fa) u.voice = fa;
      u.onstart = () => this.handlers.onState?.("speaking");
      u.onend = () => {
        this.handlers.onState?.("idle");
        resolve();
      };
      u.onerror = () => {
        this.handlers.onState?.("idle");
        resolve();
      };
      window.speechSynthesis.speak(u);
      // برخی مرورگرها onend را در قطع صدا صدا نمی‌زنند
      setTimeout(resolve, Math.min(30_000, text.length * 90));
    });
  }

  stopSpeaking() {
    if (this.ttsSupported) window.speechSynthesis.cancel();
    this.handlers.onState?.("idle");
  }

  private async startLevelMeter() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioCtx = new AudioContext();
      await this.audioCtx.resume();
      const src = this.audioCtx.createMediaStreamSource(this.stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      src.connect(this.analyser);
      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const loop = () => {
        this.analyser?.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const level = Math.min(1, sum / data.length / 128);
        this.handlers.onLevel?.(level);
        this.raf = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      // بدون میکروفون هم متن کار می‌کند
    }
  }

  private stopLevelMeter() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.audioCtx?.close().catch(() => {});
    this.audioCtx = null;
    this.analyser = null;
    this.handlers.onLevel?.(0.08);
  }

  dispose() {
    this.stopListening();
    this.stopSpeaking();
  }
}

/** تبدیل اعداد فارسی به لاتین برای پردازش */
export function faToEnDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}
