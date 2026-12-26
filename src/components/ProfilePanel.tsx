"use client";

import { useState } from "react";
import { BUCKET_LABEL, CATEGORY_LABEL, STATE_LABEL, STREAM_LABEL } from "@/lib/copy";
import { UI } from "@/lib/i18n";
import { INTAKE, LIKES, MATTERS } from "@/lib/intake";
import { BUCKETS, CATEGORIES, LIKE_KEYS, MATTER_KEYS, STATES, STREAMS, type StudentProfile, type UiLang } from "@/lib/types";

/** Mount with a `key` that changes with the profile, so edits start from the latest one. */
export function ProfilePanel({ profile, ui, busy, onApply }: {
  profile: StudentProfile; ui: UiLang; busy: boolean; onApply: (p: StudentProfile) => void;
}) {
  const [p, setP] = useState(profile);
  const [percent, setPercent] = useState(profile.percent?.toString() ?? "");
  const [year, setYear] = useState(profile.pass_year?.toString() ?? "");
  const [age, setAge] = useState(profile.age?.toString() ?? "");
  const [income, setIncome] = useState(profile.annual_income_lakh?.toString() ?? "");
  const set = <K extends keyof StudentProfile>(k: K, v: StudentProfile[K]) => setP((old) => ({ ...old, [k]: v }));
  const number = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? null : Number(v));

  const select = <K extends "class_level" | "stream" | "state" | "category" | "gender">(k: K, label: string, options: [string, string][]) => (
    <label className="block min-w-0">
      <span className="block text-[0.9375rem] text-ink-2">{label}</span>
      <select name={k} value={p[k] ?? ""} onChange={(e) => set(k, (e.target.value || null) as StudentProfile[K])} className="field">
        <option value="">{UI.not_said[ui]}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  const chips = <T extends string>(legend: string, all: readonly T[], value: T[], label: (v: T) => string, change: (v: T[]) => void) => (
    <fieldset className="mt-3.5">
      <legend className="text-[0.9375rem] text-ink-2">{legend}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {all.map((v) => {
          const on = value.includes(v);
          return (
            <button key={v} type="button" aria-pressed={on} onClick={() => change(on ? value.filter((x) => x !== v) : [...value, v])}
              className={`press min-h-11 rounded-control border px-3 py-1 text-left leading-normal ${on ? "border-brand bg-brand-soft font-semibold" : "border-line bg-subtle hover:border-line-strong"}`}>
              {label(v)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );

  return (
    <form className="card p-4 sm:p-5" onSubmit={(e) => { e.preventDefault(); onApply({ ...p, percent: number(percent), pass_year: number(year), age: number(age), annual_income_lakh: number(income) }); }}>
      <h2 className="text-xl leading-[1.5] font-medium">{UI.profile_title[ui]}</h2>
      <p className="mb-3 text-ink-2">{UI.profile_help[ui]}</p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {select("class_level", UI.f_class[ui], [["10", "10"], ["12", "12"]])}
        {select("stream", UI.f_stream[ui], STREAMS.map((s) => [s, STREAM_LABEL[s][ui]]))}
        <label className="block">
          <span className="block text-[0.9375rem] text-ink-2">{UI.f_percent[ui]}</span>
          <input name="percent" type="number" inputMode="decimal" min={0} max={100} step="any" autoComplete="off" value={percent} onChange={(e) => setPercent(e.target.value)} className="field font-mono tabular-nums" />
        </label>
        <label className="block">
          <span className="block text-[0.9375rem] text-ink-2">{UI.f_year[ui]}</span>
          <input name="pass_year" type="number" inputMode="numeric" min={1950} max={2100} step={1} autoComplete="off" value={year} onChange={(e) => setYear(e.target.value)} className="field font-mono tabular-nums" />
        </label>
        <label className="block">
          <span className="block text-[0.9375rem] text-ink-2">{UI.f_age[ui]}</span>
          <input name="age" type="number" inputMode="numeric" min={8} max={100} step={1} autoComplete="off" value={age} onChange={(e) => setAge(e.target.value)} className="field font-mono tabular-nums" />
        </label>
        {select("state", UI.f_state[ui], STATES.map((s) => [s, STATE_LABEL[s][ui]]))}
        <label className="block">
          <span className="block text-[0.9375rem] text-ink-2">{UI.f_income[ui]}</span>
          <input name="income" type="number" inputMode="decimal" min={0} max={1000} step="any" autoComplete="off" value={income} onChange={(e) => setIncome(e.target.value)} className="field font-mono tabular-nums" />
        </label>
        {select("category", UI.f_category[ui], CATEGORIES.map((c) => [c, CATEGORY_LABEL[c]]))}
        {select("gender", UI.f_gender[ui], [["female", UI.girl[ui]], ["male", UI.boy[ui]]])}
      </div>
      {/* Tapped answers and fields named in speech are both kept; the everyday list is the one shown unless only fields are known. */}
      {p.interests.length > 0 && p.likes.length === 0
        ? chips(UI.f_interest[ui], BUCKETS, p.interests, (b) => BUCKET_LABEL[b][ui], (v) => set("interests", v))
        : chips(INTAKE.f_likes[ui], LIKE_KEYS, p.likes, (k) => LIKES[k].label[ui], (v) => set("likes", v))}
      {chips(INTAKE.f_matters[ui], MATTER_KEYS, p.matters, (k) => MATTERS[k][ui], (v) => set("matters", v))}
      <label className="mt-2 flex min-h-11 items-center gap-2.5">
        <input type="checkbox" name="low_budget" checked={p.low_budget} onChange={(e) => set("low_budget", e.target.checked)} className="size-5" />
        {UI.f_budget[ui]}
      </label>
      <button type="submit" disabled={busy} className="press btn btn-primary mt-2 w-full">{busy ? UI.finding[ui] : UI.update[ui]}</button>
    </form>
  );
}
