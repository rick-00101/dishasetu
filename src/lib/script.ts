import type { PathwayMatch, UiLang } from "./types.ts";
import { COACHING } from "./copy.ts";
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
      ? [`${p.name.en}.`, p.todo.en, `Cost. ${p.cost.en}`, top ? `Scholarship to check: ${top.name.en}. ${top.benefit.en}` : "", `Work. ${p.future.en}`, `Coaching. ${COACHING[p.coaching].en}`]
      : [`${p.name.hi}।`, p.todo.hi, `अब ख़र्च। ${p.cost.hi}`, top ? `यह छात्रवृत्ति देखें: ${top.name.hi}। ${top.benefit.hi}` : "", `आगे का काम। ${p.future.hi}`, `कोचिंग। ${COACHING[p.coaching].hi}`];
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
  const names = (l: UiLang) => matches.map((m) => m.pathway.name[l]).join(l === "hi" ? "; " : "; ");
  const first = matches[0].pathway;
  const summary = {
    hl: `Medical aur non-medical ke alawa ye raaste hain: ${names("hl")}. Har card mein kharcha, exam aur scholarship likhi hai.`,
    hi: `मेडिकल और नॉन-मेडिकल के अलावा ये रास्ते हैं: ${names("hi")}। हर कार्ड में ख़र्च, परीक्षा और छात्रवृत्ति लिखी है।`,
    en: `Beyond medical and non-medical, these paths are open: ${names("en")}. Each card lists the cost, exam and scholarship.`,
  }[ui];
  const spoken =
    ui === "en"
      ? `${summary} The first one to look at is ${first.name.en}. ${first.todo.en} ${first.cost.en}`
      : `नमस्ते। मेडिकल और नॉन-मेडिकल के अलावा ये रास्ते हैं: ${names("hi")}। सबसे पहले ${first.name.hi} देखें। ${first.todo.hi} ${first.cost.hi}`;
  return { summary, spoken_script: cleanForSpeech(spoken) };
}
