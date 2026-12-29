/**
 * Gemini Live Client — اتصال زنده صوتی به Gemini Live API
 * مسیر پیشنهادی امن در تولید: Ephemeral Token (مستندشده در AGENT-ARCHITECTURE.md)
 * این کلاینت با WebSocket مستقیم کار می‌کند و PCM16/16k می‌فرستد و PCM/24k دریافت می‌کند.
 */

export type GeminiLiveState = "disconnected" | "connecting" | "connected" | "listening" | "speaking" | "error";

export interface GeminiLiveHandlers {
  onStateChange?: (state: GeminiLiveState, detail?: string) => void;
  onUserTranscript?: (text: string, isFinal: boolean) => void;
  onAgentTranscript?: (text: string, isFinal: boolean) => void;
  onInterrupted?: () => void;
}

const LIVE_WS =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent";

export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private audioCtx: AudioContext | null = null;
  private playbackCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextPlayTime = 0;
  private state: GeminiLiveState = "disconnected";
  private handlers: GeminiLiveHandlers;
  private model: string;
  private voice: string;
  private stopped = false;

  constructor(cfg: { apiKey: string; model?: string; voice?: string; handlers?: GeminiLiveHandlers }) {
    this.model = cfg.model ?? "gemini-2.0-flash-live-001";
    this.voice = cfg.voice ?? "Puck";
    this.handlers = cfg.handlers ?? {};
    void cfg.apiKey;
  }

  getState() {
    return this.state;
  }

  private set(state: GeminiLiveState, detail?: string) {
    this.state = state;
    this.handlers.onStateChange?.(state, detail);
  }

  async connect(apiKey: string) {
    if (this.ws) return;
    this.stopped = false;
    this.set("connecting");
    const url = `${LIVE_WS}?key=${encodeURIComponent(apiKey)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.send({
        setup: {
          model: `models/${this.model}`,
          generation_config: {
            response_modalities: ["AUDIO"],
            speech_config: { voice_config: { prebuilt_voice_config: { voice_name: this.voice } } },
          },
        },
      });
      this.set("connected");
      void this.startMic();
    };
    ws.onmessage = (ev) => this.onMessage(ev);
    ws.onerror = () => this.set("error", "خطای اتصال به Gemini Live");
    ws.onclose = () => {
      if (!this.stopped) this.set("error", "اتصال Gemini Live بسته شد");
      this.cleanupAudio();
    };
  }

  private send(obj: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  private onMessage(ev: MessageEvent) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    const serverContent = msg.serverContent as Record<string, unknown> | undefined;
    if (serverContent?.interruption === true || serverContent?.interrupted === true) {
      this.stopPlayback();
      this.handlers.onInterrupted?.();
      this.set("listening");
    }
    const inputT = serverContent?.inputTranscription as { text?: string } | undefined;
    if (inputT?.text) this.handlers.onUserTranscript?.(inputT.text, false);
    const outputT = serverContent?.outputTranscription as { text?: string } | undefined;
    if (outputT?.text) this.handlers.onAgentTranscript?.(outputT.text, false);
    if (serverContent?.turnComplete === true) {
      this.set("listening");
    }
    const modelTurn = serverContent?.modelTurn as { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } | undefined;
    const parts = modelTurn?.parts ?? [];
    for (const p of parts) {
      if (p.inlineData?.data) {
        this.set("speaking");
        this.enqueueAudio(p.inlineData.data);
      }
    }
  }

  // ── Microphone → PCM16 16kHz ─────────────────────────────
  private async startMic() {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 } });
      this.audioCtx = new AudioContext({ sampleRate: 16000 });
      await this.audioCtx.resume();
      this.sourceNode = this.audioCtx.createMediaStreamSource(this.mediaStream);
      // ScriptProcessor deprecated اما سازگارترین راه بدون Worklet build step
      this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
      this.processor.onaudioprocess = (e) => {
        if (this.ws?.readyState !== WebSocket.OPEN) return;
        const input = e.inputBuffer.getChannelData(0);
        const pcm = floatTo16BitPCM(input);
        this.send({ realtime_input: { audio: { mime_type: "audio/pcm;rate=16000", data: base64FromArrayBuffer(pcm) } } });
      };
      this.sourceNode.connect(this.processor);
      this.processor.connect(this.audioCtx.destination);
      this.set("listening");
    } catch {
      this.set("error", "دسترسی به میکروفون ممکن نشد");
    }
  }

  // ── Playback PCM 24kHz ────────────────────────────────────
  private enqueueAudio(base64: string) {
    try {
      const bytes = atob(base64);
      const int16 = new Int16Array(bytes.length / 2);
      for (let i = 0; i < int16.length; i++) {
        int16[i] = (bytes.charCodeAt(i * 2) & 0xff) | (bytes.charCodeAt(i * 2 + 1) << 8);
      }
      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;
      void this.playChunk(float32);
    } catch {
      // نادیده گرفتن chunk خراب
    }
  }

  private async playChunk(samples: Float32Array) {
    if (!this.playbackCtx) this.playbackCtx = new AudioContext({ sampleRate: 24000 });
    const ctx = this.playbackCtx;
    await ctx.resume();
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.copyToChannel(new Float32Array(samples), 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    if (this.nextPlayTime < ctx.currentTime) this.nextPlayTime = ctx.currentTime + 0.02;
    src.start(this.nextPlayTime);
    this.nextPlayTime += buffer.duration;
  }

  stopPlayback() {
    if (this.playbackCtx) {
      this.nextPlayTime = 0;
      try {
        this.playbackCtx.close();
      } catch {}
      this.playbackCtx = null;
    }
  }

  /** قطع صحبت ایجنت و شروع نوبت کاربر (Barge-in) */
  interrupt() {
    this.stopPlayback();
    this.set("listening");
  }

  disconnect() {
    this.stopped = true;
    this.stopPlayback();
    this.cleanupAudio();
    try {
      this.ws?.close();
    } catch {}
    this.ws = null;
    this.set("disconnected");
  }

  private cleanupAudio() {
    try {
      this.processor?.disconnect();
      this.sourceNode?.disconnect();
      this.mediaStream?.getTracks().forEach((t) => t.stop());
      this.audioCtx?.close();
    } catch {}
    this.processor = null;
    this.sourceNode = null;
    this.mediaStream = null;
    this.audioCtx = null;
  }
}

// ── Helpers ─────────────────────────────────────────────────
function floatTo16BitPCM(input: Float32Array): ArrayBuffer {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buf;
}

function base64FromArrayBuffer(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}
