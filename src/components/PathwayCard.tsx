"use client";

import { useRef, useState } from "react";
import {
  BadgeCheck, Briefcase, CalendarClock, ClipboardList, ExternalLink, FlaskConical, GraduationCap, HeartPulse, IndianRupee, ListChecks, PencilRuler, Scale, ShieldCheck, Sprout, Wrench, BookOpen, Calculator, ChevronDown, MonitorPlay, RefreshCw, TriangleAlert, UserCheck, Wallet,
  type LucideIcon,
} from "lucide-react";
import { fill, formatDate } from "@/lib/client";
import { BUCKET_LABEL, COACHING, QUESTIONS, REASON_LABEL } from "@/lib/copy";
import { backupPairing, closingSoonAlerts, documentsFor, GUIDANCE, hasLoanSubsidyTrap, isOlderCycle } from "@/lib/guidance";
import { UI } from "@/lib/i18n";
import { cardScript, speechLang } from "@/lib/script";
import { isReturning, todayInIndia } from "@/lib/matcher";
import type { Bucket, MatchedScholarship, PathwayMatch, StudentProfile, UiLang } from "@/lib/types";
import { MONEY } from "@/lib/moneyCopy";
import { AudioPlayer } from "./AudioPlayer";
import { MoneyPlanModal } from "./MoneyPlanModal";
import { RichText } from "./RichText";

const BUCKET_ICON: Record<Bucket, LucideIcon> = {
  science: FlaskConical, design_tech: PencilRuler, health: HeartPulse, agriculture: Sprout, law_defence: Scale, business: Calculator, modern: MonitorPlay, skill: Wrench,
};

function Question({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3">
      <dt className="contents">
        <Icon aria-hidden strokeWidth={1.75} className="mt-1 size-5 text-ink-2" />
        <span className="font-semibold">{title}</span>
      </dt>
      <dd className="col-start-2 max-w-[64ch]">{children}</dd>
    </div>
  );
}

function CycleTag({ m, ui }: { m: PathwayMatch; ui: UiLang }) {
  const { apply_from, apply_by, date } = m.pathway.exam;
  const text =
    m.cycle === "any_time" ? UI.c_any[ui] :
    m.cycle === "opening" && apply_from ? fill(UI.c_opening[ui], { d: formatDate(apply_from, ui) }) :
    m.cycle === "open" && apply_by ? (ui === "en" ? `${UI.c_open.en} ${UI.until.en} ${formatDate(apply_by, ui)}` : `${UI.c_open[ui]}, ${formatDate(apply_by, ui)} ${UI.until[ui]}`)
    : m.cycle === "closed" ? UI.c_closed[ui]
    : m.cycle === "exam_ahead" && date ? `${UI.c_exam[ui]}: ${formatDate(date, ui)}`
    : UI.c_unknown[ui];
  return (
    <span className={`inline-flex items-center gap-1.5 ${m.cycle === "open" ? "font-semibold text-brand" : "text-ink-2"}`}>
      <CalendarClock aria-hidden strokeWidth={1.75} className="size-4" />{text}
    </span>
  );
}

function Scholarship({ s, ui, today }: { s: MatchedScholarship; ui: UiLang; today: string }) {
  const { scholarship: x, fit } = s;
  const over = x.apply_by !== null && x.apply_by < today;
  return (
    <li className="border-t border-line pt-2.5 first:border-0 first:pt-0">
      <p className="leading-[1.65]">
        <a href={x.portal.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-line-strong underline-offset-4 hover:decoration-ink">
          <RichText text={x.name[ui]} />
        </a>
        <span className={`ml-2 text-[0.9375rem] ${fit === "likely" ? "font-medium text-brand" : "text-warm"}`}>{fit === "likely" ? UI.s_likely[ui] : UI.s_check[ui]}</span>
      </p>
      <p className="leading-[1.7]"><RichText text={x.benefit[ui]} /></p>
      <p className="text-[0.9375rem] leading-[1.7] text-ink-2">
        <RichText text={x.condition[ui]} />{x.needs_otr && <> <RichText text={UI.s_otr[ui]} /></>}
      </p>
      {x.apply_by && (
        <p className={`text-[0.9375rem] font-medium ${over ? "text-ink-2" : "text-warm"}`}>
          {over ? UI.s_closed[ui] : <>{UI.s_last[ui]}: <span className="num">{formatDate(x.apply_by, ui)}</span></>}
        </p>
      )}
    </li>
  );
}

/** Start, entry, course and what follows, so the family sees the whole road. */
function Ladder({ m, ui }: { m: PathwayMatch; ui: UiLang }) {
  const p = m.pathway;
  const start = `${p.entry_level === "after_10" ? UI.after_10[ui] : UI.after_12[ui]}${p.min_percent ? `, ${p.min_percent}%+` : ""}`;
  const steps = [
    [UI.l_start[ui], start],
    [UI.l_entry[ui], p.exam.code],
    [UI.l_course[ui], p.duration[ui]],
    [UI.l_next[ui], p.next[ui]],
  ];
  return (
    <ol aria-label={UI.ladder[ui]} className="mt-4 grid gap-x-4 sm:grid-cols-[auto_auto_auto_minmax(0,1fr)]">
      {steps.map(([label, value], i) => (
        <li key={label} className="relative border-l-2 border-brand pb-3 pl-4 last:pb-0 sm:border-t-2 sm:border-l-0 sm:pt-2.5 sm:pb-0 sm:pl-0">
          <span aria-hidden className={`absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-brand sm:-top-[7px] sm:left-0 ${i === 0 ? "bg-brand" : "bg-surface"}`} />
          <span className="block text-[0.9375rem] leading-[1.6] text-ink-2">{label}</span>
          <span className="block leading-[1.6] font-medium"><RichText text={value} /></span>
        </li>
      ))}
    </ol>
  );
}

function whoCanApply(m: PathwayMatch, ui: UiLang): string {
  const { entry_rule: r, female_only, male_only } = m.pathway;
  const age =
    r.age === "none" ? UI.age_none[ui]
    : r.max_age === null ? UI.age_unknown[ui]
    : r.max_age_sc_st ? fill(UI.age_upto_r[ui], { a: r.max_age, b: r.max_age_sc_st })
    : fill(UI.age_upto[ui], { a: r.max_age });
  return [female_only ? UI.women[ui] : male_only ? UI.men[ui] : "", age, r.max_gap ? fill(UI.gap[ui], { g: r.max_gap }) : ""].filter(Boolean).join(ui === "hi" ? "। " : ". ");
}

export function PathwayCard({ match: m, ui, profile, others, startOpen }: {
  match: PathwayMatch; ui: UiLang; profile: StudentProfile; others: PathwayMatch[]; startOpen: boolean;
}) {
  const [money, setMoney] = useState(false);
  const moneyButton = useRef<HTMLButtonElement>(null);
  const stateKnown = profile.state !== null;
  const [open, setOpen] = useState(startOpen);
  const p = m.pathway;
  const BucketIcon = BUCKET_ICON[p.bucket];
  const today = todayInIndia();
  const closing = closingSoonAlerts(m, today);
  const older = isOlderCycle(p.academic_year);
  const trap = hasLoanSubsidyTrap(m);
  const docs = documentsFor(m, profile, isReturning(profile, today));
  const backup = backupPairing(m, others);
  return (
    <article aria-labelledby={`p-${p.id}`} className="card p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem]">
        <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: `var(--bucket-${p.bucket})` }}>
          <BucketIcon aria-hidden strokeWidth={1.75} className="size-4" />{BUCKET_LABEL[p.bucket][ui]}
        </span>
        {m.later && <span className="font-medium text-warm">{UI.later[ui]}</span>}
        <CycleTag m={m} ui={ui} />
      </div>
      {closing.length > 0 && (
        <p className="mt-2 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-control bg-warm-soft px-2.5 py-1 text-[0.9375rem] font-semibold text-warm">
          <CalendarClock aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />
          <span className="min-w-0">
            {closing[0].daysLeft === 0
              ? fill(GUIDANCE.closing_today[ui], { l: closing[0].label[ui] })
              : fill(GUIDANCE.closing_soon[ui], { l: closing[0].label[ui], d: closing[0].daysLeft })}
          </span>
        </p>
      )}
      <h3 id={`p-${p.id}`} className="mt-1 text-[1.4375rem] leading-[1.45] font-medium"><RichText text={p.name[ui]} /></h3>
      {m.reasons.length > 0 && <p className="text-[0.9375rem] text-ink-2">{m.reasons.map((r, i) => (i ? REASON_LABEL[r][ui].replace(/^[A-Z]/, (c) => c.toLowerCase()) : REASON_LABEL[r][ui])).join(", ")}</p>}
      <Ladder m={m} ui={ui} />
      <div className="mt-4 flex flex-wrap items-start gap-3">
        <button type="button" aria-expanded={open} aria-controls={`d-${p.id}`} onClick={() => setOpen(!open)} className="press btn btn-quiet">
          {open ? UI.less[ui] : UI.more[ui]}<span className="sr-only">: {p.name[ui]}</span>
          <ChevronDown aria-hidden strokeWidth={1.75} className={`size-5 transition-transform duration-200 ease-out ${open ? "rotate-180" : ""}`} />
        </button>
        <button ref={moneyButton} type="button" onClick={() => setMoney(true)} className="press btn btn-quiet">
          <Wallet aria-hidden strokeWidth={1.75} className="size-5" />{MONEY.open[ui]}<span className="sr-only">: {p.name[ui]}</span>
        </button>
        <AudioPlayer key={`${p.id}-${ui}`} text={cardScript(m, ui)} lang={speechLang(ui)} ui={ui} label={p.name[ui]} transcript="when_used" />
      </div>

      <div id={`d-${p.id}`} hidden={!open}>
      <dl className="mt-5 space-y-4">
        <Question icon={UserCheck} title={UI.who[ui]}>{whoCanApply(m, ui)}</Question>
        <Question icon={ListChecks} title={QUESTIONS.todo[ui]}><RichText text={p.todo[ui]} /></Question>
        <Question icon={IndianRupee} title={QUESTIONS.cost[ui]}>
          <RichText text={p.cost[ui]} />
          {older && (
            <p className="mt-2 rounded-panel bg-warm-soft/75 px-3 py-2 text-[0.9375rem] leading-[1.7] text-ink">
              <RichText text={fill(GUIDANCE.older_cycle[ui], { y: p.academic_year })} />
            </p>
          )}
          {(m.scholarships.length > 0 || p.fee_level !== "free") && <div className="mt-2.5 -ml-9 rounded-panel bg-subtle px-3.5 py-3 sm:ml-0">
            {m.scholarships.length > 0
              ? <>
                  <ul className="space-y-2.5">{m.scholarships.slice(0, 1).map((s) => <Scholarship key={s.scholarship.id} s={s} ui={ui} today={today} />)}</ul>
                  {m.scholarships.length > 1 && (
                    <details className="mt-2 border-t border-line pt-1">
                      <summary className="min-h-11 py-2 font-semibold text-brand">{UI.s_more[ui]} <span className="num">({m.scholarships.length - 1})</span></summary>
                      <ul className="space-y-2.5">{m.scholarships.slice(1).map((s) => <Scholarship key={s.scholarship.id} s={s} ui={ui} today={today} />)}</ul>
                    </details>
                  )}
                </>
              : <p className="text-ink-2">{UI.s_none[ui]}</p>}
            {trap && <p className="mt-2.5 border-t border-line pt-2 text-[0.9375rem] leading-[1.7] text-warm">{GUIDANCE.subsidy_trap[ui]}</p>}
            {!stateKnown && <p className="mt-2 text-[0.9375rem] text-ink-2">{UI.s_state_hint[ui]}</p>}
          </div>}
        </Question>
        {p.reality && <Question icon={TriangleAlert} title={UI.reality[ui]}><RichText text={p.reality[ui]} /></Question>}
        <Question icon={Briefcase} title={QUESTIONS.future[ui]}><RichText text={p.future[ui]} /><span className="block text-[0.9375rem] text-ink-2">{UI.general_note[ui]}</span></Question>
        <Question icon={ClipboardList} title={GUIDANCE.docs_h[ui]}>
          <ul className="list-disc space-y-1 pl-5 text-[0.96rem] leading-[1.7]">
            {docs.map((d) => <li key={d.en}><RichText text={d[ui]} /></li>)}
          </ul>
        </Question>
        {backup && (
          <Question icon={ShieldCheck} title={GUIDANCE.backup_h[ui]}>
            <RichText text={fill(GUIDANCE.backup_note[ui], { n: backup.pathway.name[ui], e: backup.pathway.exam.code })} />
          </Question>
        )}
        <Question icon={RefreshCw} title={UI.varies[ui]}><RichText text={fill(UI.varies_body[ui], { y: p.academic_year })} /></Question>
        <Question icon={BookOpen} title={QUESTIONS.coaching[ui]}>
          <RichText text={COACHING[p.coaching][ui]} />
          <span className="mt-1 block text-[0.9375rem] text-ink-2">{GUIDANCE.avoid_trap[ui]}</span>
        </Question>
        <Question icon={GraduationCap} title={UI.where[ui]}>
          <span translate="no">{p.institutes.map((i) => `${i.name} (${i.place})`).join(", ")}</span>
        </Question>
      </dl>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-3.5">
        <div className="text-[0.9375rem] leading-[1.6]">
          <p className="inline-flex items-center gap-1.5 rounded-control bg-brand-soft px-2 py-0.5 font-semibold text-brand-hover">
            <BadgeCheck aria-hidden strokeWidth={1.75} className="size-4" />{UI.verified[ui]}
          </p>
          <details className="mt-1 text-ink-2">
            <summary className="min-h-7">{UI.checked_on[ui]} <span className="num">{formatDate(p.verified_on, ui)}</span>, {UI.session[ui].toLowerCase()} <span className="num">{p.academic_year}</span>. {UI.sources[ui]}</summary>
            <ul className="mt-1 space-y-1">
              {p.source_urls.map((u) => (
                <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" translate="no" className="break-all underline underline-offset-4">{new URL(u).hostname + decodeURIComponent(new URL(u).pathname)}</a></li>
              ))}
            </ul>
          </details>
        </div>
        <a href={p.portal.url} target="_blank" rel="noopener noreferrer" className="press btn btn-quiet max-w-full">
          <span className="min-w-0 break-words">{UI.portal[ui]}: <span translate="no">{p.portal.label}</span></span>
          <ExternalLink aria-hidden strokeWidth={1.75} className="size-4 shrink-0" />
        </a>
      </div>
      </div>
      {money && <MoneyPlanModal match={m} others={others} profile={profile} ui={ui} onClose={() => setMoney(false)} returnTo={moneyButton} />}
    </article>
  );
}

export function PathwaySkeleton() {
  return (
    <div aria-hidden className="card p-4 sm:p-6">
      <div className="bone h-5 w-40" />
      <div className="bone mt-3 h-8 w-4/5" />
      <div className="bone mt-3 h-11 w-28" />
      {[3, 5, 2, 2].map((lines, i) => (
        <div key={i} className="mt-5 pl-9">
          <div className="bone h-5 w-48" />
          {Array.from({ length: lines }, (_, j) => <div key={j} className={`bone mt-2.5 h-4 ${j === lines - 1 ? "w-2/3" : "w-full"}`} />)}
        </div>
      ))}
      <div className="bone mt-6 h-11 w-full" />
    </div>
  );
}
