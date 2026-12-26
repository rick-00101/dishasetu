"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, ExternalLink, FileText, MessageCircle, Phone, Printer, ShieldAlert, X } from "lucide-react";
import { useRef, useState } from "react";
import { formatDate } from "@/lib/client";
import { loans } from "@/lib/data";
import { buildHandoff, HANDOFF, handoffText, NCS } from "@/lib/handoff";
import { UI } from "@/lib/i18n";
import { todayInIndia } from "@/lib/matcher";
import type { DocFacts, PathwayMatch, StudentProfile, UiLang } from "@/lib/types";
import { RichText } from "./RichText";

export interface Family { profile: StudentProfile; doc: DocFacts | null; matches: PathwayMatch[]; words: string }

/** A real person, one tap away. `family` adds the page they can hand over. */
export function CounsellorHelp({ ui, family }: { ui: UiLang; family: Family | null }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <section aria-labelledby="ncs-title" className="card p-4 sm:p-6">
      <h2 id="ncs-title" className="text-[1.4375rem] leading-[1.45] font-medium">{NCS.title[ui]}</h2>
      <p className="mt-1 max-w-[62ch]">{NCS.body[ui]}</p>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <a href="tel:1514" className="press btn btn-primary min-h-13 text-lg"><Phone aria-hidden strokeWidth={1.75} className="size-5" />{NCS.call[ui]}</a>
        <a href={NCS.directory} target="_blank" rel="noopener noreferrer" className="press btn btn-quiet min-h-13">{NCS.find[ui]}<ExternalLink aria-hidden strokeWidth={1.75} className="size-4 shrink-0" /></a>
      </div>
      <p className="mt-1.5 text-[0.9375rem] text-ink-2">{NCS.hours[ui]} {UI.checked_on[ui]} <span className="num">{formatDate(NCS.checked, ui)}</span>, <span translate="no">ncs.gov.in</span></p>
      {family && family.matches.length > 0 && (
        <button ref={button} type="button" onClick={() => setOpen(true)} className="press btn btn-quiet mt-3 w-full"><FileText aria-hidden strokeWidth={1.75} className="size-5" />{HANDOFF.title[ui]}</button>
      )}
      <div className="mt-4 flex gap-3 rounded-panel bg-warm-soft/70 px-3.5 py-3">
        <ShieldAlert aria-hidden strokeWidth={1.75} className="mt-1 size-5 shrink-0 text-warm" />
        <div className="min-w-0">
          <h3 className="font-sans font-semibold">{NCS.fraud_title[ui]}</h3>
          <p className="max-w-[62ch] leading-[1.75]">{NCS.fraud[ui]}</p>
          <a href="tel:1930" className="press inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{NCS.report[ui]}</a>
        </div>
      </div>
      {open && family && <HandoffSheet ui={ui} family={family} onClose={() => { setOpen(false); }} returnTo={button} />}
    </section>
  );
}

function HandoffSheet({ ui, family, onClose, returnTo }: {
  ui: UiLang; family: Family; onClose: () => void; returnTo: React.RefObject<HTMLButtonElement | null>;
}) {
  const [withWords, setWithWords] = useState(true);
  const [copied, setCopied] = useState(false);
  const h = buildHandoff(family.profile, family.doc, family.matches, loans, todayInIndia());
  const words = withWords ? family.words : "";
  const text = handoffText(h, words, ui);
  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  }
  const row = "border-t border-line pt-4 mt-4";
  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay data-print-hide className="scrim fixed inset-0 z-40 bg-ink/45" />
        <Dialog.Content data-print-root onCloseAutoFocus={(e) => { e.preventDefault(); returnTo.current?.focus(); }} className="sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col rounded-t-card bg-surface shadow-card sm:inset-x-4 sm:top-[4dvh] sm:bottom-auto sm:mx-auto sm:max-h-[92dvh] sm:max-w-3xl sm:rounded-card">
          <header data-print-hide className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
            <div>
              <Dialog.Title className="text-xl leading-[1.5] font-medium">{HANDOFF.title[ui]}</Dialog.Title>
              <Dialog.Description className="leading-[1.6] text-ink-2">{HANDOFF.help[ui]}</Dialog.Description>
            </div>
            <Dialog.Close aria-label={UI.close[ui]} className="press btn btn-quiet size-11 shrink-0 p-0"><X aria-hidden strokeWidth={1.75} className="size-5" /></Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
            {family.words && (
              <label data-print-hide className="mb-3 flex min-h-11 items-center gap-2.5">
                <input type="checkbox" name="words" checked={withWords} onChange={(e) => { setWithWords(e.target.checked); setCopied(false); }} className="size-5" />{HANDOFF.words[ui]}
              </label>
            )}
            <article data-print-compact>
              <section lang="en" translate="no" className="leading-[1.65]">
                <h2 className="text-xl leading-[1.5] font-medium">Student summary for the counsellor</h2>
                <dl className="mt-2 space-y-1">
                  {h.facts.map(([k, v]) => <div key={k} className="grid gap-x-3 sm:grid-cols-[11rem_minmax(0,1fr)]"><dt className="text-ink-2">{k}</dt><dd className="font-medium"><RichText text={v} /></dd></div>)}
                </dl>
                {h.missing.length > 0 && <p className="mt-2 text-ink-2">Not given: {h.missing.join(", ")}</p>}
                {words && <p className="mt-2 break-words">In the family’s words: “{words}”</p>}
                <h3 className={`font-sans font-semibold ${row}`}>Paths matched</h3>
                <ol className="mt-1 list-decimal space-y-1 pl-5">{h.paths.map((p) => <li key={p.name}><span className="font-medium">{p.name}</span>. {p.exam}, {p.portal}, data for {p.source_year}</li>)}</ol>
                {h.schemes.length > 0 && <>
                  <h3 className={`font-sans font-semibold ${row}`}>Schemes to check</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5">{h.schemes.map((s) => <li key={s.name}><span className="font-medium">{s.name}</span>: {s.note}, {s.portal}</li>)}</ul>
                </>}
              </section>
              <section className={row}>
                <h2 className="text-xl leading-[1.5] font-medium">{HANDOFF.ask[ui]}</h2>
                <ol className="mt-1.5 list-decimal space-y-2.5 pl-5 text-lg leading-[1.75]">
                  {h.questions.map((q) => <li key={q.en}>{q[ui]}{ui !== "en" && <span lang="en" className="block text-[0.9375rem] text-ink-2">{q.en}</span>}</li>)}
                </ol>
              </section>
              <p lang="en" className={`text-[0.9375rem] text-ink-2 ${row}`}>Prepared with DishaSetu. Details are as told by the family and not verified. Please confirm fees, dates and eligibility on the official portals.</p>
            </article>
          </div>
          <footer data-print-hide className="grid grid-cols-2 gap-2 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex sm:px-6">
            <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="press btn btn-primary col-span-2"><MessageCircle aria-hidden strokeWidth={1.75} className="size-5" />{UI.whatsapp[ui]}</a>
            <button type="button" onClick={() => window.print()} className="press btn btn-quiet"><Printer aria-hidden strokeWidth={1.75} className="size-5" />{UI.print[ui]}</button>
            <button type="button" onClick={copy} className="press btn btn-quiet">
              {copied ? <Check aria-hidden strokeWidth={1.75} className="size-5 text-brand" /> : <Copy aria-hidden strokeWidth={1.75} className="size-5" />}
              <span aria-live="polite">{copied ? UI.copied[ui] : UI.copy[ui]}</span>
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
