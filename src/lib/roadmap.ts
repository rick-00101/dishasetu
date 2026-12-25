import { COACHING, QUESTIONS } from "./copy.ts";
import type { LanguageCode } from "./languages.ts";
import type { PathwayMatch, Tri } from "./types.ts";

export interface RoadmapSection {
  id: string;
  title: string;
  rows: { q: string; a: string }[];
  /** Shown exactly as is, never translated. */
  exam: string;
  portal: string;
}
export interface RoadmapCard { heading: string; intro: string; sections: RoadmapSection[]; note: string }

const HEADING: Tri = { hl: "Parivar ka shiksha roadmap", hi: "परिवार का शिक्षा रोडमैप", en: "Family education roadmap" };
const INTRO: Tri = {
  hl: "Medical aur non-medical ke alawa bhi raaste hain. Parivar saath baithkar yeh card dekhe.",
  hi: "मेडिकल और नॉन-मेडिकल के अलावा भी रास्ते हैं। परिवार साथ बैठकर यह कार्ड देखे।",
  en: "There are paths beyond medical and engineering. Sit together as a family and look at this card.",
};
const NOTE: Tri = {
  hl: "Fees aur tareekh badalti hain. Form bharne se pehle official portal dekhein.",
  hi: "फ़ीस और तारीख़ बदलती हैं। फ़ॉर्म भरने से पहले आधिकारिक पोर्टल देखें।",
  en: "Fees and dates change. Check the official portal before you apply.",
};
const REALITY: Tri = { hl: "Kadvi sachchai", hi: "कड़वी सच्चाई", en: "The hard truth" };
const SCHOLARSHIP: Tri = { hl: "Scholarship", hi: "छात्रवृत्ति", en: "Scholarship" };

/** Builds the card through `say`, which returns each sentence in the card's language. */
export function buildCard(matches: PathwayMatch[], say: (t: Tri) => string): RoadmapCard {
  return {
    heading: say(HEADING), intro: say(INTRO), note: say(NOTE),
    sections: matches.map((m) => {
      const p = m.pathway;
      const top = m.scholarships[0]?.scholarship;
      return {
        id: p.id, title: say(p.name), exam: p.exam.code, portal: p.portal.label,
        rows: [
          { q: say(QUESTIONS.todo), a: say(p.todo) },
          { q: say(QUESTIONS.cost), a: say(p.cost) },
          ...(top ? [{ q: say(SCHOLARSHIP), a: `${say(top.name)}: ${say(top.benefit)} ${say(top.condition)}` }] : []),
          ...(p.reality ? [{ q: say(REALITY), a: say(p.reality) }] : []),
          { q: say(QUESTIONS.future), a: say(p.future) },
          { q: say(QUESTIONS.coaching), a: say(COACHING[p.coaching]) },
        ],
      };
    }),
  };
}

/** Every sentence the card needs, once each. */
export function cardSentences(matches: PathwayMatch[]): string[] {
  const seen = new Set<string>();
  buildCard(matches, (t) => { seen.add(t.en); return t.en; });
  return [...seen];
}

export function cardText(c: RoadmapCard): string {
  const body = c.sections.map((s, i) =>
    [`*${i + 1}. ${s.title}*`, ...s.rows.map((r) => `${r.q}\n${r.a}`), `${s.exam} | ${s.portal}`].join("\n"));
  return [`*${c.heading}*`, c.intro, ...body, c.note, "DishaSetu"].join("\n\n");
}

/** Short enough for one audio clip: what to do and what it costs. */
export function cardSpeech(c: RoadmapCard): string {
  return [c.heading, ...c.sections.flatMap((s) => [s.title, s.rows[0].a, s.rows[1].a])]
    .map((x) => (/[.।?؟۔!]$/.test(x.trim()) ? x.trim() : `${x.trim()}.`)).join(" ");
}

/* Translations are kept on the phone, so reopening a card costs nothing. */
const key = (lang: LanguageCode) => `ds-tr1:${lang}`;
export function readTranslations(lang: LanguageCode): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(key(lang)) ?? "{}") as Record<string, string>; } catch { return {}; }
}
export function saveTranslations(lang: LanguageCode, map: Record<string, string>) {
  try { localStorage.setItem(key(lang), JSON.stringify(map)); } catch { /* storage full or blocked */ }
}
