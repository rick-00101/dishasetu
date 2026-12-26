"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { Camera, Mic, ScrollText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { errorKey, HTML_LANG, postJson, setTab, setUiLang, useTab, useUiLang, type Tab } from "@/lib/client";
import { UI, type ErrorKey } from "@/lib/i18n";
import type { Preset } from "@/lib/presets";
import type { CounselorResponse, DocFacts, StudentProfile, UiLang } from "@/lib/types";
import { INTAKE } from "@/lib/intake";
import { isReturning, namedGoals, todayInIndia, yearsAgo } from "@/lib/matcher";
import { openingLine } from "@/lib/script";
import { CARE, checkCare, type CareCheck } from "@/lib/care";
import { AudioPlayer } from "./AudioPlayer";
import { CareScreen } from "./CareScreen";
import { CounsellorHelp } from "./CounsellorHelp";
import { DocSummary, DocumentScanner } from "./DocumentScanner";
import { ErrorBanner } from "./ErrorBanner";
import { FamilyRoadmapModal } from "./FamilyRoadmapModal";
import { IntakeCard } from "./IntakeCard";
import { PathwaySkeleton } from "./PathwayCard";
import { PathwayLevels, ReturningNotice } from "./PathwayLevels";
import { ProfilePanel } from "./ProfilePanel";
import { VoiceBar } from "./VoiceBar";

interface Ask {
  question: string; profile: StudentProfile | null; doc: DocFacts | null;
  /** Our questions are answered, skipped or not needed. */
  asked: boolean;
  /** Answers tapped before the family chose to speak or type instead. */
  known?: StudentProfile;
}

const LANGS: [UiLang, string][] = [["hl", "Hinglish"], ["hi", "हिंदी"], ["en", "English"]];

export function Studio() {
  const ui = useUiLang();
  const tab = useTab();
  const [question, setQuestion] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const [answer, setAnswer] = useState<CounselorResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [roadmap, setRoadmap] = useState(false);
  const [crisis, setCrisis] = useState<CareCheck["about"] | null>(null);
  const request = useRef<AbortController | null>(null);
  const answers = useRef(new Map<string, CounselorResponse>());
  const results = useRef<HTMLElement>(null);
  /** What has been tapped so far, kept in case they speak the next answer. */
  const tapped = useRef<StudentProfile | null>(null);
  const roadmapButton = useRef<HTMLButtonElement>(null);

  useEffect(() => { document.documentElement.lang = HTML_LANG[ui]; }, [ui]);

  async function counsel(next: Ask, lang: UiLang, reveal = true) {
    request.current?.abort();
    // Checked on the phone first, so it works offline and nothing is sent anywhere.
    const care = checkCare(next.question);
    if (care.care === "crisis") { setBusy(false); setError(null); setAnswer(null); setAsk(null); setCrisis(care.about); return; }
    setCrisis(null);
    const ctl = new AbortController();
    request.current = ctl;
    setAsk(next);
    setError(null);
    tapped.current = null;
    const key = JSON.stringify([next, lang]);
    const known = answers.current.get(key);
    if (known) { setAnswer(known); setBusy(false); return; }
    setBusy(true);
    if (reveal && (matchMedia("(max-width: 1023px)").matches || (results.current?.getBoundingClientRect().top ?? 0) < 0)) {
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => results.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" }));
    }
    try {
      const res = await postJson<CounselorResponse>("/api/sarvam/counsel", { ...next, ui: lang }, ctl.signal);
      if (ctl.signal.aborted) return;
      if (res.care === "crisis") { setAnswer(null); setAsk(null); setCrisis(res.care_about); return; }
      answers.current.set(key, res);
      setAnswer(res);
      // Remember what was understood, so a language change does not read the question again.
      const read = { ...next, profile: res.profile, known: undefined };
      setAsk(read);
      answers.current.set(JSON.stringify([read, lang]), res);
    } catch (e) {
      if (!ctl.signal.aborted) { setError(errorKey(e)); setAnswer(null); }
    } finally {
      if (request.current === ctl) setBusy(false);
    }
  }

  function changeLang(l: UiLang) {
    setUiLang(l);
    // The question cards hold all three languages already.
    if (ask && !answer?.ask) void counsel(ask, l, false);
  }
  function pickPreset(p: Preset) {
    setQuestion(p.question[ui]);
    void counsel({ question: p.question[ui], profile: p.profile, doc: null, asked: true }, ui);
  }

  /** While we are asking, a new sentence adds to the last one instead of starting over. */
  function speak(q: string) {
    if (!answer?.ask || !ask) return void counsel({ question: q, profile: null, doc: null, asked: false }, ui);
    const question = [ask.question, q].filter(Boolean).join(". ").slice(-1500);
    void counsel({ question, profile: null, doc: ask.doc, asked: false, known: tapped.current ?? answer.profile }, ui);
  }

  function opening(res: CounselorResponse, question: string) {
    const today = todayInIndia();
    const years = res.profile.pass_year !== null && isReturning(res.profile, today) ? yearsAgo(res.profile.pass_year, today) : null;
    return openingLine(question, res.profile, res.care, years);
  }

  const panel = answer && !answer.ask && (
    <ProfilePanel key={JSON.stringify(answer.profile)} profile={answer.profile} ui={ui} busy={busy}
      onApply={(profile) => counsel({ question: ask?.question ?? "", doc: ask?.doc ?? null, profile, asked: true }, ui)} />
  );

  return (
    <Tabs.Root value={tab} onValueChange={(v) => setTab(v as Tab)} className="min-h-dvh">
      <a href="#results" className="sr-only z-30 rounded-control bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">{UI.skip[ui]}</a>
      <header className="sticky top-0 z-20 border-b border-line bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <span translate="no" className="font-display text-xl leading-none sm:text-[1.3125rem] font-semibold text-brand">DishaSetu</span>
          <Tabs.List className="flex h-full" aria-label="DishaSetu">
            {([["ask", Mic, UI.tab_ask, UI.tab_ask_short], ["scan", Camera, UI.tab_scan, UI.tab_scan_short]] as const).map(([v, Icon, long, short]) => (
              <Tabs.Trigger key={v} value={v} aria-label={long[ui]}
                className="press flex h-full items-center gap-1.5 border-b-[3px] border-transparent px-2 leading-none font-medium text-ink-2 hover:text-ink data-[state=active]:border-brand data-[state=active]:font-semibold data-[state=active]:text-ink sm:px-4">
                <Icon aria-hidden strokeWidth={1.75} className="hidden size-4.5 sm:block" />
                <span className="md:hidden">{short[ui]}</span><span className="hidden md:inline">{long[ui]}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <select aria-label={UI.language[ui]} name="ui_language" value={ui} onChange={(e) => changeLang(e.target.value as UiLang)} translate="no"
            className="press min-h-11 rounded-control border border-line-strong bg-surface px-1.5 text-[0.9375rem]">
            {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </header>

      {crisis && <main className="px-3 py-6 sm:px-6 sm:py-10"><CareScreen about={crisis} ui={ui} onLater={() => { setCrisis(null); setQuestion(""); }} /></main>}
      <main hidden={crisis !== null} className="mx-auto grid max-w-7xl gap-6 px-3 py-4 sm:px-6 sm:py-6 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-5">
          <Tabs.Content value="ask" forceMount className="data-[state=inactive]:hidden">
            <VoiceBar ui={ui} question={question} onQuestion={setQuestion} busy={busy} onPreset={pickPreset}
              onAsk={speak} />
          </Tabs.Content>
          <Tabs.Content value="scan" forceMount className="data-[state=inactive]:hidden">
            <DocumentScanner ui={ui} busy={busy} onRead={(doc, profile) => counsel({ question: "", profile, doc, asked: false }, ui)} />
          </Tabs.Content>
          {/* On phones the answer comes first, so this sits below the results there. */}
          <div className="hidden lg:block">{panel}</div>
        </div>

        <section id="results" ref={results} tabIndex={-1} aria-labelledby="results-title" aria-busy={busy} className="min-w-0 scroll-mt-18 outline-none">
          <h2 id="results-title" className="sr-only">{UI.results[ui]}</h2>
          <p role="status" className="sr-only">
            {busy ? UI.finding[ui] : answer ? `${UI.results[ui]}: ${answer.matches.map((m) => m.pathway.name[ui]).join(", ")}` : ""}
          </p>
          {error && <ErrorBanner error={error} ui={ui} onRetry={() => ask && counsel(ask, ui)} />}

          {busy ? (
            <div className="space-y-5">
              <p aria-hidden className="font-semibold text-warm">{UI.finding[ui]}</p>
              {ask?.doc && <DocSummary doc={ask.doc} ui={ui} />}
              <PathwaySkeleton /><PathwaySkeleton />
            </div>
          ) : answer?.ask ? (
            <div className="space-y-5">
              {ask?.doc && <DocSummary doc={ask.doc} ui={ui} />}
              {answer.care === "low" && <LowNote ui={ui} />}
              <Notes notes={answer.notes} ui={ui} />
              <IntakeCard key={JSON.stringify([ask?.question, answer.profile])} start={answer.profile} goal={namedGoals(ask?.question ?? "").length > 0} ui={ui}
                opening={opening(answer, ask?.question ?? "")} onChange={(p) => { tapped.current = p; }}
                onDone={(profile) => counsel({ question: ask?.question ?? "", doc: ask?.doc ?? null, profile, asked: true }, ui)} />
              <CounsellorHelp ui={ui} family={null} />
            </div>
          ) : answer ? (
            <div className="space-y-5">
              {ask?.doc && <DocSummary doc={ask.doc} ui={ui} />}
              {answer.years_since_school !== null && answer.profile.pass_year !== null && (
                <ReturningNotice year={answer.profile.pass_year} years={answer.years_since_school} ui={ui}
                  onChild={() => counsel({ question: "", doc: null, asked: false, profile: { ...answer.profile, pass_year: null, age: null, percent: null } }, ui)} />
              )}
              <Notes notes={answer.notes} ui={ui} />
              {answer.general && answer.matches.length > 0 && (
                <section aria-labelledby="general-title" className="rounded-card border border-warm/35 bg-warm-soft/55 p-4 sm:p-5">
                  <h2 id="general-title" className="font-sans text-lg leading-[1.6] font-semibold">{INTAKE.general_title[ui]}</h2>
                  <p className="max-w-[62ch]">{INTAKE.general_body[ui]}</p>
                  <button type="button" onClick={() => counsel({ question: ask?.question ?? "", doc: ask?.doc ?? null, profile: answer.profile, asked: false }, ui)} className="press btn btn-quiet mt-3">{INTAKE.general_button[ui]}</button>
                </section>
              )}
              <section aria-labelledby="answer-title">
                <h2 id="answer-title" className="text-2xl leading-[1.45] font-medium">{answer.matches.length ? UI.answer[ui] : UI.no_match_title[ui]}</h2>
                <p className="mt-1 max-w-[64ch] text-lg leading-[1.8]">{answer.summary}</p>
                {answer.care === "low" && <LowNote ui={ui} />}
                {answer.source === "template" && answer.matches.length > 0 && <p className="text-[0.9375rem] text-ink-2">{UI.template_note[ui]}</p>}
                <div className="mt-3">
                  <AudioPlayer key={answer.spoken_script} text={answer.spoken_script} lang={answer.spoken_lang} ui={ui} label={UI.answer[ui]} primary />
                </div>
                {answer.matches.length > 0 && (
                  <button ref={roadmapButton} type="button" onClick={() => setRoadmap(true)} className="press btn btn-quiet mt-4">
                    <ScrollText aria-hidden strokeWidth={1.75} className="size-5" />{UI.roadmap[ui]}
                  </button>
                )}
              </section>
              {answer.matches.length > 0 && <PathwayLevels key={JSON.stringify(answer.profile)} answer={answer} ui={ui} />}
              <CounsellorHelp ui={ui} family={{ profile: answer.profile, doc: ask?.doc ?? null, matches: answer.matches, words: ask?.question ?? "" }} />
              <div className="lg:hidden">{panel}</div>
            </div>
          ) : !error && (
            <div className="py-2 lg:py-16">
              <p className="font-display text-2xl leading-[1.5]">{UI.empty_title[ui]}</p>
              <p className="mt-1 max-w-[60ch] text-ink-2">{UI.empty_body[ui]}</p>
              <div className="mt-6"><CounsellorHelp ui={ui} family={null} /></div>
            </div>
          )}
        </section>
      </main>
      <footer className="mx-auto max-w-7xl border-t border-line px-3 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] text-ink-2 sm:px-6">
        <p className="max-w-[68ch]">{UI.footer[ui]}</p>
      </footer>
      {roadmap && answer && <FamilyRoadmapModal matches={answer.matches} ui={ui} onClose={() => setRoadmap(false)} returnTo={roadmapButton} />}
    </Tabs.Root>
  );
}

function LowNote({ ui }: { ui: UiLang }) {
  const [before, after] = CARE.low[ui].split("14416");
  return <p className="mt-3 max-w-[62ch] rounded-panel bg-brand-soft px-3.5 py-3 leading-[1.8]">{before}<a href="tel:14416" className="font-semibold underline underline-offset-4">14416</a>{after}</p>;
}

/** Said before any advice: a goal their subjects rule out, or a class still to be passed. */
function Notes({ notes, ui }: { notes: CounselorResponse["notes"]; ui: UiLang }) {
  if (notes.length === 0) return null;
  return <div className="space-y-1.5 rounded-card border border-warm/35 bg-warm-soft/55 p-4">{notes.map((n) => <p key={n.en} className="max-w-[62ch]">{n[ui]}</p>)}</div>;
}
