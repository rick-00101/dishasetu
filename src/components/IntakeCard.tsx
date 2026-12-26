"use client";

import { ArrowLeft, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fill } from "@/lib/client";
import { STATE_LABEL, STREAM_LABEL } from "@/lib/copy";
import { ASK, ASK_HELP, INTAKE, LIKES, MATTERS, questionsLeft, type AskKey } from "@/lib/intake";
import { LIKE_KEYS, MATTER_KEYS, STATES, STREAMS, type StudentProfile, type Tri, type UiLang } from "@/lib/types";
import { speechLang } from "@/lib/script";
import { AudioPlayer } from "./AudioPlayer";

const MAX = { likes: 3, matters: 2 } as const;

/** One question at a time. Everything here runs on the phone. */
export function IntakeCard({ start, goal, opening, ui, onChange, onDone }: {
  start: StudentProfile; goal: boolean; opening: Tri; ui: UiLang;
  onChange: (p: StudentProfile) => void; onDone: (p: StudentProfile) => void;
}) {
  const [p, setP] = useState(start);
  const [trail, setTrail] = useState<{ step: AskKey; before: StudentProfile }[]>([]);
  const [step, setStep] = useState<AskKey | undefined>(() => questionsLeft(start, goal, [])[0]);
  const title = useRef<HTMLHeadingElement>(null);
  const [moved, setMoved] = useState(false);
  useEffect(() => { if (moved) title.current?.focus(); }, [step, moved]);

  if (!step) return null;
  const done = trail.map((x) => x.step);
  const total = done.length + new Set([step, ...questionsLeft(p, goal, done)]).size;

  function edit(next: StudentProfile) { setP(next); onChange(next); }
  function forward(next: StudentProfile) {
    setMoved(true);
    const after = questionsLeft(next, goal, [...done, step!])[0];
    edit(next);
    if (!after) return onDone(next);
    setTrail([...trail, { step: step!, before: p }]);
    setStep(after);
  }
  function back() {
    const last = trail.at(-1);
    if (!last) return;
    setMoved(true);
    edit(last.before); setStep(last.step); setTrail(trail.slice(0, -1));
  }
  const clear = (): StudentProfile => (step === "likes" ? { ...p, likes: [] } : step === "matters" ? { ...p, matters: [], low_budget: start.low_budget } : p);

  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const picked = step === "likes" ? p.likes.length : p.matters.length + Number(p.low_budget);
  const multi = step === "likes" || step === "matters";

  const options: { key: string; label: string; on: boolean; pick: () => void }[] =
    step === "class" ? (["10", "12"] as const).map((c) => ({ key: c, label: ui === "en" ? `Class ${c}` : ui === "hi" ? `${c}वीं` : `${c}vi`, on: false, pick: () => forward({ ...p, class_level: c }) }))
    : step === "stream" ? STREAMS.map((s) => ({ key: s, label: STREAM_LABEL[s][ui], on: false, pick: () => forward({ ...p, stream: s }) }))
    : step === "state" ? STATES.map((s) => ({ key: s, label: STATE_LABEL[s][ui], on: false, pick: () => forward({ ...p, state: s }) }))
    : step === "likes" ? LIKE_KEYS.map((k) => ({ key: k, label: LIKES[k].label[ui], on: p.likes.includes(k), pick: () => edit({ ...p, likes: toggle(p.likes, k) }) }))
    : [
        ...MATTER_KEYS.map((k) => ({ key: k, label: MATTERS[k][ui], on: p.matters.includes(k), pick: () => edit({ ...p, matters: toggle(p.matters, k) }) })),
        { key: "low_cost", label: INTAKE.low_cost[ui], on: p.low_budget, pick: () => edit({ ...p, low_budget: !p.low_budget }) },
      ];
  const full = multi && picked >= MAX[step];
  const L = ui === "en" ? "en" : "hi";
  const spoken = [trail.length === 0 ? opening[L] : "", ASK[step][L], ASK_HELP[step]?.[L] ?? ""].filter(Boolean).join(" ");

  return (
    <section aria-labelledby="intake-title" className="card p-4 sm:p-6">
      {trail.length === 0 && <p className="mb-4 max-w-[62ch] text-lg leading-[1.8]">{opening[ui]} {INTAKE.why[ui]}</p>}
      <p className="text-[0.9375rem] font-medium text-warm tabular-nums">{fill(INTAKE.step[ui], { n: done.length + 1, m: total })}</p>
      <h2 id="intake-title" ref={title} tabIndex={-1} className="text-[1.625rem] leading-[1.45] font-medium outline-none">{ASK[step][ui]}</h2>
      {ASK_HELP[step] && <p className="text-ink-2">{ASK_HELP[step][ui]}</p>}
      <div className="mt-2"><AudioPlayer key={`${step}-${ui}`} text={spoken} lang={speechLang(ui)} ui={ui} label={ASK[step][ui]} transcript="elsewhere" /></div>

      <div role="group" aria-labelledby="intake-title" className="mt-4 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <button key={o.key} type="button" onClick={o.pick} aria-pressed={multi ? o.on : undefined} disabled={full && !o.on}
            className={`press flex min-h-13 items-center justify-between gap-3 rounded-control border px-3.5 py-2 text-left leading-[1.55] disabled:opacity-55 ${o.on ? "border-brand bg-brand-soft font-semibold" : "border-line-strong bg-surface hover:bg-subtle"}`}>
            {o.label}{o.on && <Check aria-hidden strokeWidth={2} className="size-5 shrink-0 text-brand" />}
          </button>
        ))}
      </div>

      {multi && <button type="button" disabled={picked === 0} onClick={() => forward(p)} className="press btn btn-primary mt-4 min-h-13 w-full text-lg">{INTAKE.next[ui]}</button>}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
        {trail.length > 0 && <button type="button" onClick={back} className="press inline-flex min-h-11 items-center gap-1.5 font-semibold"><ArrowLeft aria-hidden strokeWidth={1.75} className="size-5" />{INTAKE.back[ui]}</button>}
        <button type="button" onClick={() => forward(clear())} className="press min-h-11 font-semibold text-brand underline underline-offset-4 hover:text-brand-hover">{INTAKE.skip[ui]}</button>
        {total > done.length + 1 && <button type="button" onClick={() => onDone(p)} className="press min-h-11 text-ink-2 underline underline-offset-4 hover:text-ink">{INTAKE.now[ui]}</button>}
      </div>
      <p className="mt-1 text-[0.9375rem] text-ink-2">{INTAKE.speak[ui]}</p>
    </section>
  );
}
