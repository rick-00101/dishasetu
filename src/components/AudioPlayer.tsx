"use client";

import { LoaderCircle, Pause, Volume2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { errorKey, postJson } from "@/lib/client";
import { UI, type ErrorKey } from "@/lib/i18n";
import type { SpeechCode } from "@/lib/languages";
import type { UiLang } from "@/lib/types";
import { ErrorBanner } from "./ErrorBanner";

/** One clip per text and language for the session, so replays cost nothing. */
const clips = new Map<string, Promise<string>>();
let playing: HTMLAudioElement | null = null;

function clipUrl(text: string, lang: SpeechCode): Promise<string> {
  const key = `${lang}\n${text}`;
  let clip = clips.get(key);
  if (!clip) {
    clip = postJson<{ audio: string; mime: string }>("/api/sarvam/tts", { text, lang }).then(({ audio, mime }) => {
      const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
      return URL.createObjectURL(new Blob([bytes], { type: mime }));
    });
    clips.set(key, clip);
    clip.catch(() => clips.delete(key));
  }
  return clip;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function AudioPlayer({ text, lang, ui, label, transcript = "always", primary = false }: {
  text: string; lang: SpeechCode; ui: UiLang;
  /** Names the clip for screen readers, for example the pathway title. */
  label: string;
  /** "when_used" shows the words once the listener presses play; "elsewhere" when the page already shows them. */
  transcript?: "always" | "when_used" | "elsewhere";
  primary?: boolean;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const wanted = useRef(false);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "paused">("idle");
  const [time, setTime] = useState({ now: 0, total: 0 });
  const [error, setError] = useState<ErrorKey | null>(null);
  const [src, setSrc] = useState<string>();
  const words = useId();

  useEffect(() => {
    const el = ref.current;
    return () => { wanted.current = false; el?.pause(); if (playing === el) playing = null; };
  }, []);

  async function toggle() {
    const el = ref.current;
    if (!el) return;
    if (state === "playing") { el.pause(); return; }
    if (state === "loading") return;
    setError(null);
    wanted.current = true;
    try {
      if (!src) {
        setState("loading");
        const url = await clipUrl(text, lang);
        if (!wanted.current) return;
        setSrc(url);
        el.src = url;
      }
      if (playing && playing !== el) playing.pause();
      playing = el;
      await el.play();
    } catch (e) {
      // Some phones block playback after a slow load; a second tap then works.
      if (e instanceof DOMException) setState("paused");
      else { setState("idle"); setError(errorKey(e)); }
    }
  }

  const used = src !== undefined;
  const Icon = state === "loading" ? LoaderCircle : state === "playing" ? Pause : Volume2;
  const verb = state === "loading" ? UI.loading_audio[ui] : state === "playing" ? UI.pause[ui] : UI.listen[ui];

  return (
    <div data-print-hide>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={toggle} aria-label={`${verb}: ${label}`} aria-busy={state === "loading"}
          className={`press btn ${primary ? "btn-primary" : "btn-quiet"}`}>
          <Icon aria-hidden strokeWidth={1.75} className={`size-5 ${state === "loading" ? "motion-safe:animate-spin" : ""}`} />
          {verb}
        </button>
        {used && (
          <div className="flex min-w-44 flex-1 items-center gap-2.5">
            <input type="range" min={0} max={time.total || 1} step={0.1} value={time.now} aria-label={UI.seek[ui]}
              aria-valuetext={`${clock(time.now)} / ${clock(time.total)}`} className="h-11 min-w-0 flex-1"
              onChange={(e) => { if (ref.current) ref.current.currentTime = Number(e.target.value); }} />
            <span className="num text-ink-2">{clock(time.now)} / {clock(time.total)}</span>
          </div>
        )}
      </div>
      <audio ref={ref} preload="none" aria-describedby={transcript === "elsewhere" ? undefined : words}
        onPlay={() => setState("playing")} onPause={() => setState("paused")}
        onEnded={() => { setState("paused"); setTime((t) => ({ ...t, now: 0 })); }}
        onLoadedMetadata={(e) => { const total = e.currentTarget.duration; setTime({ now: 0, total: Number.isFinite(total) ? total : 0 }); }}
        onTimeUpdate={(e) => { const now = e.currentTarget.currentTime; setTime((t) => ({ ...t, now })); }} />
      {(transcript === "always" || (transcript === "when_used" && used)) && (
        <div className="mt-3 border-l-2 border-warm pl-3.5">
          <p className="text-[0.9375rem] font-medium text-ink-2">{UI.transcript[ui]}</p>
          <p id={words} lang={lang} className="max-w-[64ch]">{text}</p>
        </div>
      )}
      {error && <div className="mt-3"><ErrorBanner error={error} ui={ui} onRetry={toggle} /></div>}
    </div>
  );
}
