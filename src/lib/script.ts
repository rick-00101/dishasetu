import { TIERS, type PathwayMatch, type BlockedGoal, type StudentProfile, type Tri, type UiLang } from "./types.ts";
import { INTAKE } from "./intake.ts";
import { ruledOutByFamily } from "./matcher.ts";
import { COACHING, STREAM_LABEL, TIER_LABEL } from "./copy.ts";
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

/** Someone who did not pass Class 10 or 12 yet. Losing an entrance exam is a different thing. */
export function schoolNotPassed(question: string): boolean {
  const cls = "(?:10|12|दस|बारह|das|barah)\\s*(?:th|vi|vin|वीं|वी|vīn)?|board|class|कक्षा|बोर्ड";
  const fail = "fail|not pass|didn.?t pass|pass nahi|compartment|फ़ेल|फेल|पास नहीं|कंपार्टमेंट";
  const plain = question.normalize("NFC").replace(/(?:NEET|JEE|CUET|CLAT|NDA|नीट|जेईई)[^.।?!,]{0,20}(?:fail|फ़ेल|फेल|pass nahi|पास नहीं)/gi, " ");
  return new RegExp(`(?:${cls})[^.।?!]{0,25}(?:${fail})|(?:${fail})[^.।?!]{0,25}(?:${cls})`, "i").test(plain);
}

const NOT_PASSED: Tri = {
  hl: "Pehle class poori karna zaroori hai, aur yeh ho sakta hai. School se supplementary ya compartment exam ke baare mein poochein, ya NIOS open school (nios.ac.in) se dobara exam dein. Neeche ke kuch raaste pass hone ke baad hi khulte hain.",
  hi: "पहले कक्षा पूरी करना ज़रूरी है, और यह हो सकता है। स्कूल से सप्लीमेंट्री या कंपार्टमेंट परीक्षा के बारे में पूछें, या NIOS ओपन स्कूल (nios.ac.in) से दोबारा परीक्षा दें। नीचे के कुछ रास्ते पास होने के बाद ही खुलते हैं।",
  en: "The class has to be completed first, and that can be done. Ask the school about the supplementary or compartment exam, or sit it again through the NIOS open school (nios.ac.in). Some paths below open only once it is passed.",
};

/** Said in fixed words, on screen and aloud, so the model can never leave them out. */
export function notesFor(question: string, blocked: BlockedGoal[]): Tri[] {
  const each = (text: Tri, value: (l: UiLang) => Record<string, string>): Tri => {
    const one = (l: UiLang) => text[l].replace(/\{(\w)\}/g, (_, k: string) => value(l)[k] ?? "");
    return { hl: one("hl"), hi: one("hi"), en: one("en") };
  };
  return [
    ...(schoolNotPassed(question) ? [NOT_PASSED] : []),
    ...blocked.map((b) => each(
      b.why === "stream" ? INTAKE.blocked_stream : b.why === "marks" ? INTAKE.blocked_marks : INTAKE.blocked_age,
      (l) => ({ p: b.name[l], s: b.streams.map((x) => STREAM_LABEL[x][l]).join(" / "), n: String(b.min_percent ?? "") }))),
  ];
}

/** A kind first sentence for the template, chosen from what the family told us. */
export function openingLine(question: string, s: StudentProfile, care: string, returningYears: number | null): Tri {
  if (care === "low") return {
    hl: "Yeh waqt mushkil hai, aur aisa lagna galat nahi hai. Aaj kisi apne ke saath baithiye. Raaste abhi khule hain, aaram se dekhte hain.",
    hi: "यह वक़्त मुश्किल है, और ऐसा लगना ग़लत नहीं है। आज किसी अपने के साथ बैठिए। रास्ते अभी खुले हैं, आराम से देखते हैं।",
    en: "This is a hard time, and it is all right to feel this way. Sit with someone close to you today. There are still paths open, and we can look at them slowly.",
  };
  if (ruledOutByFamily(question).length > 0) return {
    hl: "Itni mehnat ke baad ek exam ka na ho paana dil dukhaata hai. Par raasta yahin khatam nahi hota.",
    hi: "इतनी मेहनत के बाद एक परीक्षा का न हो पाना दिल दुखाता है। पर रास्ता यहीं ख़त्म नहीं होता।",
    en: "It hurts when an exam does not work out after so much effort. But the road does not end here.",
  };
  if (returningYears !== null) return {
    hl: "Itne saal baad phir se padhne ka sochna himmat ki baat hai. Der nahi hui hai.",
    hi: "इतने साल बाद फिर से पढ़ने का सोचना हिम्मत की बात है। देर नहीं हुई है।",
    en: "It takes courage to think of studying again after so many years. It is not too late.",
  };
  if (s.low_budget) return {
    hl: "Paise ki chinta ke beech bhi aap padhai ka soch rahe hain, yeh badi baat hai. Kam kharche ke raaste hain.",
    hi: "पैसे की चिंता के बीच भी आप पढ़ाई का सोच रहे हैं, यह बड़ी बात है। कम ख़र्च के रास्ते हैं।",
    en: "You are thinking about education even while money is a worry, and that means a lot. There are paths that cost little.",
  };
  return {
    hl: "Achha kiya ki aapne poocha. Chaliye aaram se, ek ek karke dekhte hain.",
    hi: "अच्छा किया कि आपने पूछा। चलिए आराम से, एक-एक करके देखते हैं।",
    en: "It is good that you asked. Let us look at this slowly, one step at a time.",
  };
}

/** Used when the model is unavailable or its reply fails the grounding check. */
export function templateReply(matches: PathwayMatch[], ui: UiLang, vague = false, opening: Tri | null = null): { summary: string; spoken_script: string } {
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
  const spoken = say.join(" ").replace(L === "en" ? /$^/ : /([^\s।.?!])\. /g, "$1। ");
  const first = opening ? `${opening[ui]} ` : "";
  const firstSpoken = opening ? `${opening[L]} ` : "";
  return { summary: first + summary, spoken_script: cleanForSpeech(firstSpoken + spoken) };
}
