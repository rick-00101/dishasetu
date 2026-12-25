"use client";

import { Phone } from "lucide-react";
import { useEffect, useRef } from "react";
import { CARE, type CareCheck } from "@/lib/care";
import type { UiLang } from "@/lib/types";

/** Replaces everything else when someone may be in danger. No advice, no cards, no model text. */
export function CareScreen({ about, ui, onLater }: { about: CareCheck["about"]; ui: UiLang; onLater: () => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView({ block: "center" }); }, []);

  const blocks = [
    { key: "self", heading: CARE.self_h, lines: [CARE.self_1, CARE.self_2] },
    { key: "other", heading: CARE.other_h, lines: [CARE.other_1, CARE.other_2] },
  ].sort((a) => (a.key === about ? -1 : 1));

  return (
    <section role="alert" aria-labelledby="care-title" className="card mx-auto max-w-2xl p-5 sm:p-8">
      <h2 id="care-title" ref={title} tabIndex={-1} className="text-[1.75rem] leading-[1.45] font-medium outline-none">{CARE.title[ui]}</h2>
      {blocks[0].lines.map((l) => <p key={l.en} className="mt-3 max-w-[60ch] text-lg leading-[1.85]">{l[ui]}</p>)}

      <a href="tel:14416" className="press btn btn-primary mt-6 min-h-16 w-full text-xl"><Phone aria-hidden strokeWidth={1.75} className="size-6" />{CARE.manas[ui]}</a>
      <p className="mt-2 text-ink-2">{CARE.manas_note[ui]}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <a href="tel:112" className="press btn min-h-13 bg-danger text-white"><Phone aria-hidden strokeWidth={1.75} className="size-5" />{CARE.emergency[ui]}</a>
        <a href="tel:1098" className="press btn btn-quiet min-h-13"><Phone aria-hidden strokeWidth={1.75} className="size-5" />{CARE.child[ui]}</a>
      </div>

      <h3 className="mt-7 font-sans text-lg font-semibold">{blocks[1].heading[ui]}</h3>
      {blocks[1].lines.map((l) => <p key={l.en} className="mt-1.5 max-w-[60ch]">{l[ui]}</p>)}

      <p className="mt-6 max-w-[60ch] border-t border-line pt-5 text-ink-2">{CARE.honest[ui]}</p>
      <button type="button" onClick={onLater} className="press mt-3 min-h-11 font-semibold text-brand underline underline-offset-4 hover:text-brand-hover">{CARE.later[ui]}</button>
    </section>
  );
}
