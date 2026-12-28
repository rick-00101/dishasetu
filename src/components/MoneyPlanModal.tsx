"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { HeartHandshake, MessageCircle, Trash2, TriangleAlert, X } from "lucide-react";
import { useState } from "react";
import loansJson from "../../data/loans.json";
import { fill } from "@/lib/client";
import { UI } from "@/lib/i18n";
import { todayInIndia } from "@/lib/matcher";
import { buildPlan, grantTotal, matchLoans, monthsToStart, rupees, waiverPercent, type MoneyPlan } from "@/lib/money";
import { MONEY } from "@/lib/moneyCopy";
import { speechLang } from "@/lib/script";
import type { LoanRecord, PathwayMatch, StudentProfile, Tri, UiLang } from "@/lib/types";
import { AudioPlayer } from "./AudioPlayer";
import { RichText } from "./RichText";

const STORE = "ds-money1";
type FamilyKey = "living" | "setup" | "saved" | "monthly" | "income";
type Saved = Partial<Record<FamilyKey, string>> & { fees?: Record<string, string> };

function readSaved(): Saved {
  try { return JSON.parse(localStorage.getItem(STORE) ?? "{}") as Saved; } catch { return {}; }
}
function writeSaved(s: Saved) {
  try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* storage blocked */ }
}
const num = (v: string | undefined) => Math.max(0, Number(v) || 0);

const PARTS = [
  ["waived", MONEY.p_waived, "var(--bucket-science)"],
  ["grants", MONEY.p_grants, "var(--bucket-design_tech)"],
  ["family", MONEY.p_family, "var(--brand-primary)"],
  ["gap", MONEY.p_gap, "var(--accent-warm)"],
] as const satisfies readonly (readonly [keyof MoneyPlan, Tri, string])[];

function verdict(p: MoneyPlan, l: UiLang): string {
  return fill(MONEY[`v_${p.verdict}`][l], { g: rupees(p.gap), x: rupees(p.extraMonthly) });
}

/** The plan in words, for listening and for WhatsApp. */
function inWords(p: MoneyPlan, l: UiLang): string[] {
  const colon = (label: Tri, n: number) => `${label[l]}: ${rupees(n)}${l === "hi" ? "।" : "."}`;
  return [
    verdict(p, l),
    colon(MONEY.total, p.cost),
    ...PARTS.filter(([k]) => p[k] > 0).map(([k, label]) => colon(label, p[k])),
    ...(p.verdict === "loan" || p.verdict === "heavy" ? [colon(MONEY.emi, p.emi), MONEY.emi_note[l]] : []),
  ];
}

export function MoneyPlanModal({ match, others, profile, ui, onClose, returnTo }: {
  match: PathwayMatch; others: PathwayMatch[]; profile: StudentProfile; ui: UiLang; onClose: () => void; returnTo?: React.RefObject<HTMLButtonElement | null>;
}) {
  const p = match.pathway;
  const today = todayInIndia();
  const [saved, setSaved] = useState<Saved>(readSaved);
  const [counted, setCounted] = useState<string[]>([]);
  const [useWaiver, setUseWaiver] = useState(true);
  const [rate, setRate] = useState("10");
  const [repay, setRepay] = useState("10");
  const [forgotten, setForgotten] = useState(false);

  const official = p.money.total === null ? "" : String(p.money.total);
  const fee = saved.fees?.[p.id] ?? official;
  const income = saved.income ?? (profile.annual_income_lakh ? String(Math.round((profile.annual_income_lakh * 100_000) / 12)) : "");
  const livingIncluded = p.money.covers === "everything" || p.money.covers === "tuition_hostel_food";
  const waiver = waiverPercent(p, profile);
  const grants = match.scholarships.map((s) => s.scholarship).filter((s) => s.kind === "grant" && grantTotal(s, p.money.years) > 0);

  const save = (next: Saved) => { setForgotten(false); setSaved(next); writeSaved(next); };
  const plan = buildPlan({
    fee: num(fee), living: livingIncluded ? 0 : num(saved.living), setup: num(saved.setup), saved: num(saved.saved), monthly: num(saved.monthly), income: num(income),
    waiver: useWaiver ? waiver : 0,
    grants: grants.filter((g) => counted.includes(g.id)).reduce((n, g) => n + grantTotal(g, p.money.years), 0),
    rate: num(rate), repayYears: Math.max(1, num(repay)),
  }, p.money.years, monthsToStart(p, profile, today));
  const ready = fee.trim() !== "";
  const needsLoan = ready && (plan.verdict === "loan" || plan.verdict === "heavy");
  const loans = needsLoan ? matchLoans(profile, loansJson as LoanRecord[], today) : [];
  const cheaper = plan.gap > 0
    ? others.filter((o) => o.pathway.id !== p.id && o.pathway.tier === "steady" && o.pathway.money.total !== null && o.pathway.money.total > 0 && !o.pathway.money.partial && o.pathway.money.total < num(fee) / 2)
      .sort((a, b) => a.pathway.money.total! - b.pathway.money.total!)[0]
    : undefined;

  const field = (key: FamilyKey, label: Tri, value: string, hint?: Tri) => (
    <label className="block">
      <span className="block leading-[1.6]">{label[ui]}</span>
      <input name={key} type="number" inputMode="numeric" min={0} step="any" autoComplete="off" value={value}
        onChange={(e) => save({ ...saved, [key]: e.target.value })} className="field mt-1 font-mono tabular-nums" />
      {hint && <span className="block text-[0.9375rem] leading-[1.6] text-ink-2">{hint[ui]}</span>}
    </label>
  );
  const heading = "text-xl leading-[1.5] font-medium";
  const speech = speechLang(ui) === "en-IN" ? "en" : "hi";
  const share = [`*${MONEY.title[ui]}: ${p.name[ui]}*`, ...inWords(plan, ui), ...(needsLoan ? [`${MONEY.papers_h[ui]}: ${MONEY.papers[ui]}`] : []), p.portal.url, "DishaSetu"].join("\n\n");

  return (
    <Dialog.Root open onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim fixed inset-0 z-40 bg-ink/45" />
        <Dialog.Content onCloseAutoFocus={(e) => { if (returnTo?.current) { e.preventDefault(); returnTo.current.focus(); } }} className="sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col rounded-t-card bg-surface shadow-card sm:inset-x-4 sm:top-[4dvh] sm:bottom-auto sm:mx-auto sm:max-h-[92dvh] sm:max-w-3xl sm:rounded-card">
          <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
            <div>
              <Dialog.Title className="text-xl leading-[1.5] font-medium">{MONEY.title[ui]}</Dialog.Title>
              <p className="leading-[1.6] text-ink-2">{p.name[ui]}</p>
            </div>
            <Dialog.Close aria-label={UI.close[ui]} className="press btn btn-quiet size-11 shrink-0 p-0"><X aria-hidden strokeWidth={1.75} className="size-5" /></Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
            <Dialog.Description className="max-w-[62ch] text-lg leading-[1.8]">{MONEY.intro[ui]}</Dialog.Description>

            <section aria-labelledby="m-cost">
              <h3 id="m-cost" className={heading}>{MONEY.cost_h[ui]}</h3>
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="block leading-[1.6]">{MONEY.fee[ui]}</span>
                  <input name="fee" type="number" inputMode="numeric" min={0} step="any" autoComplete="off" value={fee}
                    onChange={(e) => save({ ...saved, fees: { ...saved.fees, [p.id]: e.target.value } })} className="field mt-1 font-mono tabular-nums" />
                  <span className="block text-[0.9375rem] leading-[1.6] text-ink-2">{(p.money.total === null ? MONEY.fee_unknown : p.money.partial ? MONEY.fee_partial : MONEY.fee_known)[ui]}</span>
                </label>
                {!livingIncluded && field("living", MONEY.living, saved.living ?? "", MONEY.living_hint)}
                {field("setup", MONEY.setup, saved.setup ?? "")}
              </div>
            </section>

            <section aria-labelledby="m-have">
              <h3 id="m-have" className={heading}>{MONEY.have_h[ui]}</h3>
              <div className="mt-2 grid gap-4 sm:grid-cols-3">
                {field("saved", MONEY.saved, saved.saved ?? "")}
                {field("monthly", MONEY.monthly, saved.monthly ?? "")}
                {field("income", MONEY.income, income)}
              </div>
            </section>

            <section aria-labelledby="m-help">
              <h3 id="m-help" className={heading}>{MONEY.help_h[ui]}</h3>
              {waiver > 0 && (
                <label className="flex min-h-11 items-center gap-2.5 leading-[1.6]">
                  <input type="checkbox" name="waiver" checked={useWaiver} onChange={(e) => setUseWaiver(e.target.checked)} className="size-5 shrink-0" />
                  {fill(MONEY.waiver[ui], { p: Math.round(waiver) })}
                </label>
              )}
              {grants.map((g) => (
                <label key={g.id} className="flex min-h-11 items-center gap-2.5 leading-[1.6]">
                  <input type="checkbox" name="grant" checked={counted.includes(g.id)} className="size-5 shrink-0"
                    onChange={(e) => setCounted(e.target.checked ? [...counted, g.id] : counted.filter((x) => x !== g.id))} />
                  <span><RichText text={fill(MONEY.grant_line[ui], { n: g.name[ui], a: rupees(grantTotal(g, p.money.years)) })} /></span>
                </label>
              ))}
              <p className="max-w-[62ch] text-ink-2">{(grants.length > 0 ? MONEY.grants_hint : MONEY.no_help)[ui]}</p>
            </section>

            <section aria-labelledby="m-plan" className="border-t-4 border-brand pt-5">
              <h3 id="m-plan" className="text-2xl leading-[1.45] font-medium">{MONEY.result_h[ui]}</h3>
              {!ready ? <p className="mt-1 text-ink-2">{MONEY.need_fee[ui]}</p> : (
                <>
                  <div aria-live="polite" className="mt-2 flex gap-3">
                    <HeartHandshake aria-hidden strokeWidth={1.75} className="mt-1.5 size-6 shrink-0 text-brand" />
                    <p className="max-w-[60ch] text-lg leading-[1.8]"><RichText text={verdict(plan, ui)} /></p>
                  </div>
                  {!livingIncluded && num(saved.living) === 0 && !p.distance && <p className="mt-2 text-warm">{MONEY.no_living[ui]}</p>}

                  {plan.cost > 0 && (
                    <>
                      <p className="mt-5 flex flex-wrap items-baseline justify-between gap-x-4"><span className="font-semibold">{MONEY.bar[ui]}</span><span>{MONEY.total[ui]}: <span className="num font-semibold">{rupees(plan.cost)}</span></span></p>
                      <div aria-hidden className="mt-2 flex h-5 gap-0.5 overflow-hidden rounded-[6px] bg-subtle">
                        {PARTS.map(([k, , color]) => plan[k] > 0 && <span key={k} style={{ width: `${(plan[k] / plan.cost) * 100}%`, background: color }} />)}
                      </div>
                      <ul className="mt-3 divide-y divide-line">
                        {PARTS.map(([k, label, color]) => plan[k] > 0 && (
                          <li key={k} className="flex items-baseline justify-between gap-4 py-1.5">
                            <span><span aria-hidden className="mr-2.5 inline-block size-3 rounded-[3px]" style={{ background: color }} />{label[ui]}{k === "family" && <span className="text-[0.9375rem] text-ink-2"> ({fill(MONEY.over[ui], { m: plan.months })})</span>}</span>
                            <span className="num">{rupees(plan[k])}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <div className="mt-4"><AudioPlayer key={inWords(plan, speech).join()} text={inWords(plan, speech).join(" ")} lang={speechLang(ui)} ui={ui} label={MONEY.title[ui]} transcript="when_used" /></div>
                </>
              )}
            </section>

            {needsLoan && (
              <section aria-labelledby="m-loan">
                <h3 id="m-loan" className={heading}>{MONEY.loan_h[ui]}</h3>
                <div className="mt-2 grid gap-4 sm:grid-cols-2">
                  <label className="block"><span className="block leading-[1.6]">{MONEY.rate[ui]}</span>
                    <input name="rate" type="number" inputMode="decimal" min={0} max={40} step="any" autoComplete="off" value={rate} onChange={(e) => setRate(e.target.value)} className="field mt-1 font-mono tabular-nums" />
                    <span className="block text-[0.9375rem] leading-[1.6] text-ink-2">{MONEY.rate_hint[ui]}</span></label>
                  <label className="block"><span className="block leading-[1.6]">{MONEY.repay[ui]}</span>
                    <input name="repay" type="number" inputMode="numeric" min={1} max={15} autoComplete="off" value={repay} onChange={(e) => setRepay(e.target.value)} className="field mt-1 font-mono tabular-nums" /></label>
                </div>
                <dl className="mt-4 divide-y divide-line rounded-panel bg-subtle px-3.5 py-1">
                  {([[MONEY.emi, plan.emi], [MONEY.emi_help, plan.emiWithHelp], [MONEY.repaid, plan.totalRepaid]] as const).map(([label, n], i) => (
                    <div key={i} className="flex items-baseline justify-between gap-4 py-2"><dt className="min-w-0">{label[ui]}</dt><dd className={`num shrink-0 ${i === 0 ? "text-xl font-semibold" : ""}`}>{rupees(n)}</dd></div>
                  ))}
                </dl>
                <p className="mt-2 max-w-[62ch] text-ink-2">{MONEY.emi_note[ui]}</p>
                <p className="mt-3 flex max-w-[64ch] gap-3 rounded-panel bg-warm-soft px-3.5 py-3 leading-[1.75]"><TriangleAlert aria-hidden strokeWidth={1.75} className="mt-1 size-5 shrink-0 text-warm" />{MONEY.clash[ui]}</p>
                <ul className="mt-4 divide-y divide-line">
                  {loans.map((l) => (
                    <li key={l.id} className="py-3">
                      <a href={l.portal.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-line-strong underline-offset-4 hover:decoration-ink">{l.name[ui]}</a>
                      <p className="max-w-[64ch] leading-[1.75]"><RichText text={l.offer[ui]} /></p>
                      <p className="max-w-[64ch] text-[0.9375rem] leading-[1.7] text-ink-2"><RichText text={l.condition[ui]} /></p>
                    </li>
                  ))}
                </ul>
                <h4 className="mt-3 font-sans font-semibold">{MONEY.papers_h[ui]}</h4>
                <p className="max-w-[64ch]">{MONEY.papers[ui]}</p>
              </section>
            )}

            {ready && cheaper && (
              <section aria-labelledby="m-cheap">
                <h3 id="m-cheap" className={heading}>{MONEY.cheaper_h[ui]}</h3>
                <p className="max-w-[64ch]"><RichText text={fill(MONEY.cheaper[ui], { n: cheaper.pathway.name[ui], a: rupees(cheaper.pathway.money.total!) })} /></p>
              </section>
            )}
            <section aria-labelledby="m-never">
              <h3 id="m-never" className={heading}>{MONEY.never_h[ui]}</h3>
              <p className="max-w-[64ch]">{MONEY.never[ui]}</p>
              <p className="mt-3 max-w-[64ch] text-ink-2"><RichText text={MONEY.girl_save[ui]} /></p>
            </section>
            <p className="max-w-[64ch] border-t border-line pt-4 text-[0.9375rem] leading-[1.7] text-ink-2">{MONEY.private[ui]}</p>
          </div>

          <footer className="grid gap-2 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex sm:px-6">
            <a href={ready ? `https://wa.me/?text=${encodeURIComponent(share)}` : undefined} aria-disabled={!ready} target="_blank" rel="noopener noreferrer" className={`press btn btn-primary ${ready ? "" : "pointer-events-none opacity-55"}`}>
              <MessageCircle aria-hidden strokeWidth={1.75} className="size-5" />{MONEY.share[ui]}
            </a>
            <button type="button" onClick={() => { try { localStorage.removeItem(STORE); } catch { /* storage blocked */ } setSaved({}); setCounted([]); setForgotten(true); }} className="press btn btn-quiet">
              <Trash2 aria-hidden strokeWidth={1.75} className="size-5" /><span aria-live="polite">{forgotten ? MONEY.forgotten[ui] : MONEY.forget[ui]}</span>
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
