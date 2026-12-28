"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, MessageCircle, Printer, X } from "lucide-react";
import { useRef, useState } from "react";
import { errorKey, postJson } from "@/lib/client";
import { UI, type ErrorKey } from "@/lib/i18n";
import { canSpeak, isRtl, LANGUAGES, type LanguageCode } from "@/lib/languages";
import { buildCard, cardSentences, cardSpeech, cardText, readTranslations, saveTranslations } from "@/lib/roadmap";
import { scriptFontVars } from "@/lib/scriptFonts";
import type { PathwayMatch, UiLang } from "@/lib/types";
import { AudioPlayer } from "./AudioPlayer";
import { ErrorBanner } from "./ErrorBanner";
import { RichText } from "./RichText";

export function FamilyRoadmapModal({ matches, ui, onClose, returnTo }: {
  matches: PathwayMatch[]; ui: UiLang; onClose: () => void; returnTo: React.RefObject<HTMLButtonElement | null>;
}) {
  const [picked, setPicked] = useState(() => matches.slice(0, 3).map((m) => m.pathway.id));
  const [lang, setLang] = useState<LanguageCode>(ui === "en" ? "en-IN" : "hi-IN");
  const [words, setWords] = useState<Record<string, string>>({});
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [copied, setCopied] = useState(false);
  const request = useRef<AbortController | null>(null);

  const chosen = matches.filter((m) => picked.includes(m.pathway.id));

  /** Hindi and English ship with the data; the other languages are translated once. */
  async function load(next: LanguageCode, ids: string[]) {
    request.current?.abort();
    setLang(next); setPicked(ids); setError(null); setCopied(false); setLoading(false);
    if (next === "hi-IN" || next === "en-IN" || ids.length === 0) return;
    const saved = readTranslations(next);
    const need = cardSentences(matches.filter((m) => ids.includes(m.pathway.id)));
    const missing = need.filter((s) => !(s in saved));
    setWords(saved);
    if (missing.length === 0) return;

    const ctl = new AbortController();
    request.current = ctl;
    setLoading(true);
    try {
      const { texts, untranslated, failed } = await postJson<{ texts: string[]; untranslated: number[]; failed: number[] }>(
        "/api/sarvam/translate", { texts: missing, target: next }, ctl.signal);
      const bad = new Set(untranslated.map((i) => missing[i]));
      const lost = new Set(failed.map((i) => missing[i]));
      const fresh = Object.fromEntries(missing.map((s, i) => [s, texts[i]] as const).filter(([s]) => !bad.has(s) && !lost.has(s)));
      const all = { ...saved, ...fresh };
      saveTranslations(next, all);
      setWords(all);
      setKept(bad);
      // What did arrive is saved, so trying again only asks for the rest.
      if (lost.size > 0) setError("busy");
    } catch (e) {
      if (!ctl.signal.aborted) setError(errorKey(e));
    } finally {
      if (request.current === ctl) setLoading(false);
    }
  }

  const card = buildCard(chosen, (t) => (lang === "hi-IN" ? t.hi : lang === "en-IN" ? t.en : (words[t.en] ?? t.en)));
  const partial = lang !== "hi-IN" && lang !== "en-IN" && cardSentences(chosen).some((s) => kept.has(s));
  const rtl = isRtl(card.intro);
  // Show already-saved/partial translations even when some lines hit a temporary error.
  const ready = chosen.length > 0 && !loading && (error === null || Object.keys(words).length > 0 || lang === "hi-IN" || lang === "en-IN");
  const text = cardText(card);

  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) { request.current?.abort(); onClose(); } }}>
      <Dialog.Portal>
        <Dialog.Overlay data-print-hide className="scrim fixed inset-0 z-40 bg-ink/45" />
        <Dialog.Content data-print-root onCloseAutoFocus={(e) => { e.preventDefault(); returnTo.current?.focus(); }} className="sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col rounded-t-card bg-surface shadow-card sm:inset-x-4 sm:top-[4dvh] sm:bottom-auto sm:mx-auto sm:max-h-[92dvh] sm:max-w-3xl sm:rounded-card">
          <header data-print-hide className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
            <div>
              <Dialog.Title className="text-xl leading-[1.5] font-medium">{UI.rm_title[ui]}</Dialog.Title>
              <Dialog.Description className="leading-[1.6] text-ink-2">{UI.rm_help[ui]}</Dialog.Description>
            </div>
            <Dialog.Close aria-label={UI.close[ui]} className="press btn btn-quiet size-11 shrink-0 p-0"><X aria-hidden strokeWidth={1.75} className="size-5" /></Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            <div data-print-hide className="space-y-4">
              <label className="block sm:max-w-xs">
                <span className="block font-semibold">{UI.rm_lang[ui]}</span>
                <select name="card_language" value={lang} onChange={(e) => load(e.target.value as LanguageCode, picked)} className={`field any-script ${scriptFontVars}`} translate="no">
                  {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name === l.en ? l.en : `${l.name} (${l.en})`}</option>)}
                </select>
              </label>
              <fieldset>
                <legend className="font-semibold">{UI.rm_paths[ui]}</legend>
                {matches.map((m) => {
                  const id = m.pathway.id;
                  return (
                    <label key={id} className="flex min-h-11 items-center gap-2.5 leading-[1.5]">
                      <input type="checkbox" name="paths" checked={picked.includes(id)} className="size-5 shrink-0"
                        onChange={(e) => load(lang, e.target.checked ? [...picked, id] : picked.filter((x) => x !== id))} />
                      {m.pathway.name[ui]}
                    </label>
                  );
                })}
              </fieldset>
              <p role="status" className={loading ? "font-medium text-warm" : "sr-only"}>{loading ? UI.rm_translating[ui] : ""}</p>
              {error && <ErrorBanner error={error} ui={ui} onRetry={() => load(lang, picked)} />}
              {ready && partial && <p className="rounded-panel bg-warm-soft px-3.5 py-2.5 leading-[1.7]">{UI.rm_partial[ui]}</p>}
              {chosen.length === 0 && <p>{UI.rm_none[ui]}</p>}
              {ready && (canSpeak(lang)
                ? <AudioPlayer key={`${lang}|${picked.join()}`} text={cardSpeech(card)} lang={lang} ui={ui} label={UI.rm_title[ui]} transcript="elsewhere" />
                : <p className="text-ink-2">{UI.rm_no_audio[ui]}</p>)}
            </div>

            {loading && chosen.length > 0 && (
              <div aria-hidden className="mt-5 space-y-3 border-t-4 border-brand pt-5">
                <div className="bone h-8 w-3/5" />
                {chosen.flatMap((m) => [0, 1, 2, 3, 4].map((i) => <div key={`${m.pathway.id}${i}`} className={`bone h-4 ${i ? "w-full" : "mt-6 h-6 w-2/3"}`} />))}
              </div>
            )}
            {ready && (
              <article lang={lang} dir={rtl ? "rtl" : "ltr"} translate="no" className={`any-script ${scriptFontVars} mt-5 border-t-4 border-brand pt-4`}>
                <h2 className="any-script text-2xl leading-[1.6] font-semibold">{card.heading}</h2>
                <p className="max-w-[64ch]">{card.intro}</p>
                {card.sections.map((s, i) => (
                  <section key={s.id} data-print-card className="mt-5 border-t border-line pt-4">
                    <h3 className="any-script text-xl leading-[1.6] font-semibold text-brand-hover"><span className="num">{i + 1}.</span> {s.title}</h3>
                    <dl className="mt-2 space-y-2.5">
                      {s.rows.map((r, j) => (
                        <div key={j}><dt className="font-semibold">{r.q}</dt><dd dir="auto" className="max-w-[66ch]"><RichText text={r.a} /></dd></div>
                      ))}
                    </dl>
                    <p dir="ltr" className={`mt-2.5 text-ink-2 ${rtl ? "text-right" : ""}`}><span className="font-semibold text-ink">{s.exam}</span>, {s.portal}</p>
                  </section>
                ))}
                <p className="mt-5 max-w-[64ch] border-t border-line pt-3">{card.note}</p>
                <p dir="ltr" className="text-ink-2">DishaSetu</p>
              </article>
            )}
          </div>

          <footer data-print-hide className="grid grid-cols-2 gap-2 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex sm:px-6">
            <a href={ready ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined} aria-disabled={!ready} target="_blank" rel="noopener noreferrer"
              className={`press btn btn-primary col-span-2 ${ready ? "" : "pointer-events-none opacity-55"}`}>
              <MessageCircle aria-hidden strokeWidth={1.75} className="size-5" />{UI.whatsapp[ui]}
            </a>
            <button type="button" disabled={!ready} onClick={() => window.print()} className="press btn btn-quiet"><Printer aria-hidden strokeWidth={1.75} className="size-5" />{UI.print[ui]}</button>
            <button type="button" disabled={!ready} onClick={copy} className="press btn btn-quiet">
              {copied ? <Check aria-hidden strokeWidth={1.75} className="size-5 text-brand" /> : <Copy aria-hidden strokeWidth={1.75} className="size-5" />}
              <span aria-live="polite">{copied ? UI.copied[ui] : UI.copy[ui]}</span>
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
