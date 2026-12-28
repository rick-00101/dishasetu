"use client";

import { LoaderCircle, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, errorKey, HTML_LANG } from "@/lib/client";
import { UI, type ErrorKey } from "@/lib/i18n";
import { PRESETS, type Preset } from "@/lib/presets";
import type { UiLang } from "@/lib/types";
import { ErrorBanner } from "./ErrorBanner";

const MAX_SECONDS = 28; // The speech API accepts up to 30.
const FORMATS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const BARS = 20;

type Phase = "idle" | "starting" | "recording" | "transcribing";

export function VoiceBar({ ui, question, onQuestion, onAsk, onPreset, busy }: {
  ui: UiLang; question: string; onQuestion: (q: string) => void;
  onAsk: (q: string) => void; onPreset: (p: Preset) => void; busy: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<ErrorKey | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const mounted = useRef(true);
  const bars = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current) recorder.current.onstop = null;
      cleanup.current();
    };
  }, []);

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setError("mic_missing");
    setPhase("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      setPhase("idle");
      return setError(e instanceof DOMException && e.name === "NotFoundError" ? "mic_missing" : "mic_denied");
    }
    if (!mounted.current) return stream.getTracks().forEach((t) => t.stop());

    const mimeType = FORMATS.find((f) => MediaRecorder.isTypeSupported(f));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

    const stopClock = clock((s) => {
      setSeconds(s);
      if (s >= MAX_SECONDS && rec.state === "recording") rec.stop();
    });
    const stopMeter = meter(stream, bars);
    cleanup.current = () => {
      stopClock();
      stopMeter();
      stream.getTracks().forEach((t) => t.stop());
      cleanup.current = () => {};
    };
    rec.onstop = () => {
      cleanup.current();
      const type = rec.mimeType || mimeType || "audio/webm";
      void transcribe(new Blob(chunks, { type }));
    };
    recorder.current = rec;
    rec.start(1000);
    setSeconds(0);
    setPhase("recording");
  }

  async function transcribe(audio: Blob) {
    setPhase("transcribing");
    try {
      const form = new FormData();
      form.append("audio", new File([audio], "question", { type: audio.type }));
      const { transcript } = await api<{ transcript: string }>("/api/sarvam/stt", { method: "POST", body: form });
      if (!mounted.current) return;
      onQuestion(transcript);
      onAsk(transcript);
    } catch (e) {
      if (mounted.current) setError(errorKey(e));
    } finally {
      if (mounted.current) setPhase("idle");
    }
  }

  const recording = phase === "recording";
  const waiting = phase === "starting" || phase === "transcribing";
  const Icon = recording ? Square : waiting ? LoaderCircle : Mic;
  const label = recording ? UI.stop : phase === "starting" ? UI.starting : phase === "transcribing" ? UI.transcribing : UI.speak;

  return (
    <section aria-labelledby="ask-title" className="card p-4 sm:p-5">
      <h1 id="ask-title" className="text-[1.625rem] leading-[1.45] font-medium">{UI.ask_title[ui]}</h1>
      <p className="mb-4 text-ink-2">{UI.ask_help[ui]}</p>

      <button type="button" disabled={waiting || busy} onClick={() => (recording ? recorder.current?.stop() : start())}
        className={`press btn relative min-h-16 w-full text-xl ${recording ? "record-ring bg-danger text-white" : "btn-primary"}`}>
        <Icon aria-hidden strokeWidth={1.75} className={`size-6 ${waiting ? "motion-safe:animate-spin" : ""}`} />
        <span lang={phase === "idle" && ui === "hl" ? "hi" : undefined}>
          {/* The main button stays in Devanagari for Hinglish users too. */}
          {phase === "idle" && ui === "hl" ? UI.speak.hi : label[ui]}
        </span>
      </button>

      <div className={`mt-3 flex items-center gap-3 ${recording ? "" : "hidden"}`}>
        <div ref={bars} aria-hidden className="flex h-8 flex-1 items-center gap-[3px]">
          {Array.from({ length: BARS }, (_, i) => <span key={i} className="h-full flex-1 origin-center scale-y-[0.12] rounded-full bg-warm" />)}
        </div>
        <span className="num text-ink-2">0:{String(seconds).padStart(2, "0")} / 0:{MAX_SECONDS}</span>
      </div>
      <p role="status" className={recording ? "mt-1 text-ink-2" : "sr-only"}>
        {recording ? UI.listening[ui] : phase === "transcribing" ? UI.transcribing[ui] : ""}
      </p>
      {error && <div className="mt-3"><ErrorBanner error={error} ui={ui} /></div>}

      <h2 className="mt-5 mb-2 font-sans text-base font-semibold">{UI.presets[ui]}</h2>
      <ul className="space-y-2">
        {PRESETS.map((p) => (
          <li key={p.id}>
            <button type="button" disabled={busy || phase !== "idle"} onClick={() => { setError(null); onPreset(p); }}
              className="press min-h-11 w-full rounded-control border border-line bg-subtle px-3 py-2 text-left leading-[1.6] hover:border-line-strong disabled:opacity-55">
              <RichLabel text={p.label[ui]} />
            </button>
          </li>
        ))}
      </ul>

      <form className="mt-5" onSubmit={(e) => { e.preventDefault(); setError(null); if (question.trim()) onAsk(question.trim()); }}>
        <label htmlFor="question" className="mb-1.5 block font-semibold">{UI.type_label[ui]}</label>
        <textarea id="question" name="question" rows={3} maxLength={1500} autoComplete="off" required
          value={question} onChange={(e) => onQuestion(e.target.value)} placeholder={UI.type_placeholder[ui]} lang={HTML_LANG[ui]}
          className="field resize-y py-2 leading-[1.7] placeholder:text-ink-2/80" />
        <button type="submit" disabled={busy || phase !== "idle"} className="press btn btn-quiet mt-2 w-full">
          {busy ? UI.finding[ui] : UI.send[ui]}
        </button>
      </form>
    </section>
  );
}

function RichLabel({ text }: { text: string }) {
  return text.split(/(\d+%)/).map((part, i) => (i % 2 ? <span key={i} className="num">{part}</span> : part));
}

/** Measured from a start time, because timers slow down in background tabs. */
function clock(onTick: (seconds: number) => void): () => void {
  const began = Date.now();
  const id = setInterval(() => onTick(Math.floor((Date.now() - began) / 1000)), 250);
  return () => clearInterval(id);
}

/** Drives the level bars straight on the DOM, so speaking does not re-render the page. */
function meter(stream: MediaStream, bars: React.RefObject<HTMLDivElement | null>): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};
  let ctx: AudioContext;
  try {
    ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const levels = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const draw = () => {
      analyser.getByteFrequencyData(levels);
      Array.from(bars.current?.children ?? []).forEach((bar, i) => {
        const level = levels[2 + i * 3] / 255;
        (bar as HTMLElement).style.transform = `scaleY(${Math.max(0.12, level)})`;
      });
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(frame); void ctx.close(); };
  } catch {
    return () => {};
  }
}
