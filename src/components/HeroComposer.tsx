"use client";

import { ArrowDown, ArrowUp, BadgeCheck, BookOpenCheck, Camera, Compass, HeartPulse, LoaderCircle, Mic, Scale, ShieldCheck, Square, Video, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, errorKey, HTML_LANG } from "@/lib/client";
import { UI, type ErrorKey } from "@/lib/i18n";
import { PRESETS, type Preset } from "@/lib/presets";
import type { Tri, UiLang } from "@/lib/types";
import { ErrorBanner } from "./ErrorBanner";

const MAX_SECONDS = 28;
const FORMATS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

const t = (hl: string, hi: string, en: string): Tri => ({ hl, hi, en });

const HERO = {
  line1: t("Sahi raasta.", "सही रास्ता।", "Right direction."),
  line2: t("Kam chinta.", "कम चिंता।", "Less worry."),
  sub: t(
    "10vi aur 12vi ke baad jaanche hue sarkari raaste — fees, scholarship aur sachche ank, aasaan bhasha mein.",
    "10वीं और 12वीं के बाद जाँचे हुए सरकारी रास्ते — फ़ीस, छात्रवृत्ति और सच्चे आँकड़े, आसान भाषा में।",
    "Checked government paths after Class 10 and 12 — fees, scholarships and honest odds, in plain words.",
  ),
  placeholder: t(
    "10vi ya 12vi ke baad kya poochhna hai?",
    "10वीं या 12वीं के बाद क्या पूछना है?",
    "What would you like to ask after 10th or 12th?",
  ),
  scan_btn: t("Marksheet ya brochure scan karein", "मार्कशीट या ब्रोशर स्कैन करें", "Scan marksheet or brochure"),
  voice_hint: t("Bina login, muft", "बिना लॉगिन, मुफ़्त", "No login, free"),
  send_label: t("Sawaal bhejein", "सवाल भेजें", "Send question"),
  how: t("Yeh kaise kaam karta hai", "यह कैसे काम करता है", "How it works"),
  demo: t("Udaharan dekhein", "उदाहरण देखें", "Try demo"),
  why_title: t("Aam chatbot se alag kyun?", "आम चैटबॉट से अलग क्यों?", "Why this is safer than a chatbot"),
  p1_t: t("Sirf official site ke ank", "सिर्फ़ आधिकारिक साइट के आँकड़े", "Official figures only"),
  p1_b: t("Fees, tareekh aur scholarship data se aati hain, AI se nahi. Galat ank dikhe to jawab roka jaata hai.", "फ़ीस, तारीख़ और छात्रवृत्ति डेटा से आती हैं, AI से नहीं। ग़लत अंक दिखे तो जवाब रोका जाता है।", "Fees, dates and scholarships come from our checked records, not the model. Made-up figures are blocked."),
  p2_t: t("Pehle poochhna, phir salah", "पहले पूछना, फिर सलाह", "Asks before advising"),
  p2_b: t("Sirf marks dekhkar JEE ya NEET nahi thopte. Subject, pasand aur ghar ki zaroorat samajhkar list banti hai.", "सिर्फ़ अंक देखकर JEE या NEET नहीं थोपते। विषय, पसंद और घर की ज़रूरत समझकर सूची बनती है।", "Marks alone never trigger a generic list. Subjects, interests and family priorities shape what you see."),
  p3_t: t("Kaagaz, deadline aur trap alert", "काग़ज़, तारीख़ और सावधानी", "Papers, deadlines and traps"),
  p3_b: t("Har card par zaroori kaagaz, kareebi aakhri tareekh, backup form aur scholarship-loan ki chetavni milti hai.", "हर कार्ड पर ज़रूरी काग़ज़, क़रीबी आख़िरी तारीख़, बैकअप फ़ॉर्म और छात्रवृत्ति-लोन की चेतावनी मिलती है।", "Every card lists exact documents, closing-soon dates, backup options and the scholarship-vs-loan warning."),
} satisfies Record<string, Tri>;

const PRESET_STYLE: Record<string, { icon: typeof HeartPulse; short: Tri; tint: string }> = {
  "girl-pcb-haryana": { icon: HeartPulse, short: t("12vi Medical, 68%", "12वीं मेडिकल, 68%", "12th PCB, 68%"), tint: "text-[#047857]" },
  "boy-ten-up": { icon: Wrench, short: t("10vi, jaldi kaam", "10वीं, जल्दी काम", "Class 10 trade"), tint: "text-[#b45309]" },
  "girl-arts-rajasthan": { icon: Scale, short: t("12vi Arts: Law / NDA", "12वीं आर्ट्स: लॉ / NDA", "12th Arts: Law / NDA"), tint: "text-[#9a3412]" },
  "boy-youtuber-mp": { icon: Video, short: t("YouTuber banna hai?", "यूट्यूबर बनना है?", "YouTuber plan?"), tint: "text-[#be185d]" },
};

type Phase = "idle" | "starting" | "recording" | "transcribing";

export function HeroComposer({ ui, question, onQuestion, onAsk, onPreset, onScanTab, busy, header }: {
  ui: UiLang; question: string; onQuestion: (q: string) => void;
  onAsk: (q: string) => void; onPreset: (p: Preset) => void; onScanTab: () => void; busy: boolean;
  header: React.ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<ErrorKey | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const cleanup = useRef<() => void>(() => {});
  const mounted = useRef(true);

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
    cleanup.current = () => {
      stopClock();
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
  const MicIcon = recording ? Square : waiting ? LoaderCircle : Mic;
  const submit = () => {
    setError(null);
    if (question.trim() && !busy && phase === "idle") onAsk(question.trim());
  };

  return (
    <>
      <section className="relative overflow-hidden bg-[#d4e9fb]">
        {/* Sunlit meadow background with soft felt companions positioned along the outer edges */}
        {/* eslint-disable-next-line @next/next/no-img-element -- static local artwork */}
        <img
          src="/hero-scene.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-bottom"
        />
        {/* Gentle readability veil over the open sky center while keeping edge companions vivid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_65%_at_50%_46%,rgba(248,251,255,0.72)_0%,rgba(248,251,255,0.18)_70%,rgba(248,251,255,0)_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-canvas to-transparent"
        />

        <div className="relative z-10 flex min-h-[min(92dvh,46rem)] flex-col justify-between px-3 pt-3 pb-8 sm:px-6 sm:pt-5 sm:pb-10">
          {header}

          <div className="mx-auto my-auto flex w-full max-w-4xl flex-col items-center py-6 text-center sm:py-8">
            <h1 className="relative font-display text-[clamp(2.35rem,6vw,4.35rem)] leading-[1.12] font-semibold tracking-[-0.025em] text-[#171717]">
              <span className="relative inline-block">
                {HERO.line1[ui]}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 36 32"
                  fill="none"
                  className="pointer-events-none absolute -top-2 -right-8 hidden size-7 text-[#e09112] sm:block"
                >
                  <path d="M5 17L15 5" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                  <path d="M13 21L29 14" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                  <path d="M15 28L28 27" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              </span>
              <span className="mt-0.5 block">
                <span className="relative inline-block pb-2">
                  {HERO.line2[ui]}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 280 18"
                    preserveAspectRatio="none"
                    fill="none"
                    className="pointer-events-none absolute right-0 -bottom-0.5 left-0 h-3 w-full text-[#e59a1a]"
                  >
                    <path d="M3 13C72 5 188 3 277 9" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
                  </svg>
                </span>
              </span>
            </h1>

            <p className="mt-3 max-w-[44ch] text-[1.0625rem] leading-[1.7] font-medium text-[#2c2a27] sm:text-lg">
              {HERO.sub[ui]}
            </p>

            {/* Floating calm composer */}
            <form
              onSubmit={(e) => { e.preventDefault(); submit(); }}
              className="mt-6 w-full max-w-[39rem] rounded-[24px] border border-white/90 bg-white/95 p-3 text-left shadow-[0_14px_40px_-14px_rgba(28,25,23,0.18),0_2px_6px_rgba(28,25,23,0.06)] backdrop-blur-md sm:p-3.5"
            >
              <label htmlFor="hero-question" className="sr-only">{UI.type_label[ui]}</label>
              <textarea
                id="hero-question"
                name="question"
                rows={2}
                maxLength={1500}
                autoComplete="off"
                value={question}
                onChange={(e) => onQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    submit();
                  }
                }}
                placeholder={HERO.placeholder[ui]}
                lang={HTML_LANG[ui]}
                className="w-full resize-none bg-transparent px-2 pt-1.5 pb-2 text-[1.0625rem] leading-[1.65] text-ink outline-none placeholder:text-ink-2/80"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onScanTab}
                    aria-label={HERO.scan_btn[ui]}
                    title={HERO.scan_btn[ui]}
                    className="press inline-flex size-11 items-center justify-center rounded-full bg-[#f4f2ee] text-ink hover:bg-[#eae6df]"
                  >
                    <Camera aria-hidden strokeWidth={1.85} className="size-5" />
                  </button>
                  <button
                    type="button"
                    disabled={waiting || busy}
                    onClick={() => (recording ? recorder.current?.stop() : start())}
                    aria-label={recording ? UI.stop[ui] : UI.speak[ui]}
                    className={`press inline-flex h-11 items-center gap-2 rounded-full px-3.5 text-[0.9375rem] font-semibold disabled:opacity-55 ${
                      recording
                        ? "bg-danger text-white"
                        : "bg-brand-soft text-brand-hover hover:bg-[#c8f5d8]"
                    }`}
                  >
                    <MicIcon aria-hidden strokeWidth={1.9} className={`size-4.5 ${waiting ? "motion-safe:animate-spin" : ""}`} />
                    <span>{recording ? `0:${String(seconds).padStart(2, "0")}` : phase === "transcribing" ? "…" : ui === "hl" ? UI.speak.hi : UI.speak[ui]}</span>
                  </button>
                  <span className="hidden pl-1.5 text-[0.875rem] text-ink-2 sm:inline">{HERO.voice_hint[ui]}</span>
                </div>

                <button
                  type="submit"
                  disabled={busy || waiting || !question.trim()}
                  aria-label={HERO.send_label[ui]}
                  className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[#1c1917] text-white hover:bg-[#322e2b] disabled:opacity-35"
                >
                  {busy ? <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" /> : <ArrowUp aria-hidden strokeWidth={2.2} className="size-5" />}
                </button>
              </div>
              {error && <div className="mt-2.5"><ErrorBanner error={error} ui={ui} /></div>}
              <p role="status" className={recording || phase === "transcribing" ? "mt-2 px-2 text-[0.9375rem] text-ink-2" : "sr-only"}>
                {recording ? UI.listening[ui] : phase === "transcribing" ? UI.transcribing[ui] : ""}
              </p>
            </form>

            {/* Four quick-start pill presets: one balanced row on desktop, tidy grid on mobile */}
            <ul className="mt-4 flex max-w-4xl flex-wrap items-center justify-center gap-2 sm:flex-nowrap sm:gap-2.5">
              {PRESETS.map((p) => {
                const style = PRESET_STYLE[p.id] ?? { icon: Compass, short: p.label, tint: "text-brand" };
                const Icon = style.icon;
                return (
                  <li key={p.id} className="shrink-0">
                    <button
                      type="button"
                      disabled={busy || phase !== "idle"}
                      onClick={() => { setError(null); onPreset(p); }}
                      className="press inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/85 bg-white/90 px-3.5 py-2 text-[0.9375rem] font-medium text-ink shadow-[0_6px_18px_-10px_rgba(28,25,23,0.18)] backdrop-blur-sm hover:bg-white disabled:opacity-55"
                    >
                      <Icon aria-hidden strokeWidth={1.9} className={`size-4 shrink-0 ${style.tint}`} />
                      <span>{style.short[ui]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex justify-center pt-2">
            <a
              href="#how-it-works"
              className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/70 px-4 py-1.5 text-[0.9375rem] font-medium text-ink backdrop-blur-sm hover:bg-white/90"
            >
              {HERO.how[ui]}
              <ArrowDown aria-hidden strokeWidth={1.9} className="size-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Calm, trustworthy paper-canvas strip explaining why DishaSetu beats a generic chatbot */}
      <section id="how-it-works" aria-labelledby="why-title" className="mx-auto max-w-5xl px-4 pt-12 pb-8 sm:px-6">
        <h2 id="why-title" className="text-center font-display text-[1.75rem] leading-[1.4] font-medium sm:text-[2rem]">
          {HERO.why_title[ui]}
        </h2>
        <div className="mt-7 grid gap-5 sm:grid-cols-3">
          {([
            [BadgeCheck, HERO.p1_t, HERO.p1_b, "text-brand bg-brand-soft"],
            [BookOpenCheck, HERO.p2_t, HERO.p2_b, "text-warm bg-warm-soft"],
            [ShieldCheck, HERO.p3_t, HERO.p3_b, "text-[#1d4ed8] bg-[#dbeafe]"],
          ] as const).map(([Icon, title, body, badge]) => (
            <div key={title.en} className="card p-5">
              <span className={`inline-flex size-10 items-center justify-center rounded-full ${badge}`}>
                <Icon aria-hidden strokeWidth={1.85} className="size-5" />
              </span>
              <h3 className="mt-3 font-sans text-lg leading-[1.45] font-semibold">{title[ui]}</h3>
              <p className="mt-1.5 max-w-[44ch] text-[0.98rem] leading-[1.75] text-ink-2">{body[ui]}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export const HERO_DEMO_LABEL = HERO.demo;

function clock(onTick: (seconds: number) => void): () => void {
  const began = Date.now();
  const id = setInterval(() => onTick(Math.floor((Date.now() - began) / 1000)), 250);
  return () => clearInterval(id);
}
