"use client";

import { History, Mountain, Footprints, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { fill } from "@/lib/client";
import { TIER_HELP, TIER_LABEL } from "@/lib/copy";
import { UI } from "@/lib/i18n";
import { TIERS, type CounselorResponse, type Tier, type UiLang } from "@/lib/types";
import { PathwayCard } from "./PathwayCard";

const ICON: Record<Tier, LucideIcon> = { ambitious: Mountain, steady: Footprints };

/** The two levels, with a switch to look at one at a time. */
export function PathwayLevels({ answer, ui }: { answer: CounselorResponse; ui: UiLang }) {
  const [show, setShow] = useState<Tier | "all">("all");
  const options: ["all" | Tier, string][] = [["all", UI.tier_all[ui]], ...TIERS.map((t): [Tier, string] => [t, TIER_LABEL[t][ui]])];

  return (
    <div className="space-y-8">
      <div role="group" aria-label={UI.tier_pick[ui]} className="flex gap-1 rounded-panel bg-subtle p-1">
        {options.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={show === value} onClick={() => setShow(value)}
            className={`press min-h-11 flex-1 rounded-control px-2 leading-[1.4] ${show === value ? "bg-surface font-semibold shadow-card" : "text-ink-2 hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
      {TIERS.filter((t) => show === "all" || show === t).map((tier) => {
        const Icon = ICON[tier];
        const list = answer.matches.filter((m) => m.pathway.tier === tier);
        return (
          <section key={tier} aria-labelledby={`tier-${tier}`}>
            <h2 id={`tier-${tier}`} className="flex items-center gap-2.5 text-[1.625rem] leading-[1.45] font-medium">
              <Icon aria-hidden strokeWidth={1.75} className={`size-6 ${tier === "ambitious" ? "text-warm" : "text-brand"}`} />
              {TIER_LABEL[tier][ui]}
            </h2>
            <p className="mb-4 max-w-[64ch] text-ink-2">{list.length > 0 ? TIER_HELP[tier][ui] : UI.tier_none[ui]}</p>
            <div className="space-y-5">
              {list.map((m, i) => (
                <PathwayCard key={m.pathway.id} match={m} ui={ui} profile={answer.profile} others={answer.matches} startOpen={i === 0} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Says plainly that an old marksheet changed the advice, and offers the other reading. */
export function ReturningNotice({ year, years, ui, onChild }: { year: number; years: number; ui: UiLang; onChild: () => void }) {
  return (
    <section aria-labelledby="returning-title" className="flex gap-3.5 rounded-card border border-warm/35 bg-warm-soft/55 p-4 sm:p-5">
      <History aria-hidden strokeWidth={1.75} className="mt-1 size-5 shrink-0 text-warm" />
      <div className="min-w-0">
        <h2 id="returning-title" className="font-sans text-lg leading-[1.6] font-semibold">{fill(UI.old_title[ui], { n: years })}</h2>
        <p className="max-w-[64ch]">{fill(UI.old_body[ui], { y: year })}</p>
        <button type="button" onClick={onChild} className="press btn btn-quiet mt-3">{UI.old_other[ui]}</button>
      </div>
    </section>
  );
}
