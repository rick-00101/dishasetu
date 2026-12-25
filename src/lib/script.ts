import { TIERS, type PathwayMatch, type UiLang } from "./types.ts";
import { COACHING, TIER_LABEL } from "./copy.ts";
import { cleanForSpeech } from "./grounding.ts";

/** Hinglish listeners still get Devanagari text: Bulbul misreads romanised Hindi. */
export function speechLang(ui: UiLang): "hi-IN" | "en-IN" {
  return ui === "en" ? "en-IN" : "hi-IN";
}

export function cardScript(m: PathwayMatch, ui: UiLang): string {
  const L = ui === "en" ? "en" : "hi";
  const p = m.pathway;
  const top = m.scholarships[0]?.scholarship;
  const parts =
    L === "en"
      ? [`${p.name.en}.`, p.todo.en, `Cost. ${p.cost.en}`, top ? `Scholarship to check: ${top.name.en}. ${top.benefit.en}` : "", `It takes ${p.duration.en}.`, p.reality ? `The hard truth. ${p.reality.en}` : "", `Work. ${p.future.en}`, `After that. ${p.next.en}.`, `Coaching. ${COACHING[p.coaching].en}`]
      : [`${p.name.hi}।`, p.todo.hi, `अब ख़र्च। ${p.cost.hi}`, top ? `यह छात्रवृत्ति देखें: ${top.name.hi}। ${top.benefit.hi}` : "", `समय। ${p.duration.hi}।`, p.reality ? `कड़वी सच्चाई। ${p.reality.hi}` : "", `आगे का काम। ${p.future.hi}`, `उसके बाद। ${p.next.hi}।`, `कोचिंग। ${COACHING[p.coaching].hi}`];
  return cleanForSpeech(parts.filter(Boolean).join(" "));
}

/** Used when the model is unavailable or its reply fails the grounding check. */
export function templateReply(matches: PathwayMatch[], ui: UiLang, vague = false): { summary: string; spoken_script: string } {
  if (vague) {
    const more = {
      hl: "Hum 10vi aur 12vi ke baad ke sarkari raaste batate hain. Sahi raasta chunne ke liye class, stream, marks aur rajya batayein. Tab tak kuch aam raaste neeche hain.",
      hi: "हम 10वीं और 12वीं के बाद के सरकारी रास्ते बताते हैं। सही रास्ता चुनने के लिए कक्षा, स्ट्रीम, अंक और राज्य बताएँ। तब तक कुछ आम रास्ते नीचे हैं।",
      en: "We explain government paths after Class 10 and 12. Tell us the class, stream, marks and state to find the right ones. Until then, here are some common paths.",
    };
    return { summary: more[ui], spoken_script: ui === "en" ? more.en : more.hi };
  }
  if (matches.length === 0) {
    const none = {
      hl: "In jaankariyon se hamare verified data mein koi raasta nahi mila. Neeche class, stream ya marks badalkar dekhein.",
      hi: "इन जानकारियों से हमारे सत्यापित डेटा में कोई रास्ता नहीं मिला। नीचे कक्षा, स्ट्रीम या अंक बदलकर देखें।",
      en: "Nothing in our verified data fits these details. Try changing the class, stream or marks below.",
    };
    return { summary: none[ui], spoken_script: ui === "en" ? none.en : none.hi };
  }
  const top = TIERS.map((t) => matches.filter((m) => m.pathway.tier === t));
  const names = (l: UiLang, i: number) => top[i].slice(0, 2).map((m) => m.pathway.name[l]).join("; ");
  const both = top[0].length > 0 && top[1].length > 0;
  const summary = {
    hl: both ? `Bada lakshya: ${names("hl", 0)}. Aasaan shuruaat: ${names("hl", 1)}. Neeche har raaste ka kharcha, exam aur scholarship dekhein.` : `Ye raaste dekhein: ${names("hl", top[0].length ? 0 : 1)}.`,
    hi: both ? `बड़ा लक्ष्य: ${names("hi", 0)}। आसान शुरुआत: ${names("hi", 1)}। नीचे हर रास्ते का ख़र्च, परीक्षा और छात्रवृत्ति देखें।` : `ये रास्ते देखें: ${names("hi", top[0].length ? 0 : 1)}।`,
    en: both ? `Ambitious: ${names("en", 0)}. Easier to enter: ${names("en", 1)}. Each path below lists the cost, exam and scholarship.` : `Look at these paths: ${names("en", top[0].length ? 0 : 1)}.`,
  }[ui];
  const L = ui === "en" ? "en" : "hi";
  const say = top.flatMap((t) => t.slice(0, 1)).map(({ pathway: p }) => `${TIER_LABEL[p.tier][L]}: ${p.name[L]}. ${p.todo[L]} ${p.reality ? p.reality[L] : p.cost[L]}`);
  const spoken = (L === "en" ? "Namaste. " : "नमस्ते। ") + say.join(" ").replace(L === "en" ? /$^/ : /([^\s।.?!])\. /g, "$1। ");
  return { summary, spoken_script: cleanForSpeech(spoken) };
}
