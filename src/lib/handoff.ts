import { CATEGORY_LABEL, STATE_LABEL, STREAM_LABEL } from "./copy.ts";
import { LIKES, MATTERS } from "./intake.ts";
import { matchLoans } from "./money.ts";
import type { DocFacts, LoanRecord, PathwayMatch, StudentProfile, Tri, UiLang } from "./types.ts";

/**
 * One page a family can hand to a human counsellor. Built on the phone from
 * their answers and our records; nothing is sent anywhere and no model is used.
 */
export interface Handoff {
  /** English, for the counsellor. Only what the family actually gave. */
  facts: [string, string][];
  missing: string[];
  paths: { name: string; exam: string; portal: string; source_year: string }[];
  schemes: { name: string; note: string; portal: string }[];
  /** For the parent to ask, in their language with English beside it. */
  questions: Tri[];
}

const t = (hl: string, hi: string, en: string): Tri => ({ hl, hi, en });

/** The first ambitious and first steady path, then the next best. */
export function topThree(matches: PathwayMatch[]): PathwayMatch[] {
  const a = matches.filter((m) => m.pathway.tier === "ambitious");
  const s = matches.filter((m) => m.pathway.tier === "steady");
  return [a[0], s[0], a[1] ?? s[1]].filter((m) => m !== undefined);
}

function parentQuestions(s: StudentProfile, top: PathwayMatch[]): Tri[] {
  const first = top[0];
  const check = top.flatMap((m) => m.scholarships).find((x) => x.fit === "check")?.scholarship;
  const long = top.find((m) => m.pathway.long_odds_exam)?.pathway;
  const old = top.some((m) => m.check_age);
  const fees = t(
    "Poore course ka kul kharcha kitna hai, hostel, khana aur exam fees milakar? Kya likhkar mil sakta hai?",
    "पूरे कोर्स का कुल ख़र्च कितना है, हॉस्टल, खाना और परीक्षा फ़ीस मिलाकर? क्या लिखकर मिल सकता है?",
    "What is the total cost of the full course, with hostel, food and exam fees? Can we have it in writing?");
  // Always there: it protects a family being pushed towards a private college.
  const approved = t(
    "Yeh college sarkari hai ya private? Iski manyata hum khud kahan jaanch sakte hain?",
    "यह कॉलेज सरकारी है या प्राइवेट? इसकी मान्यता हम ख़ुद कहाँ जाँच सकते हैं?",
    "Is this college government or private? Where can we check its approval ourselves?");
  const options: (Tri | null)[] = [
    old ? t("Umar ya padhai ke beech ke gap ki wajah se form to nahi rukega?", "उम्र या पढ़ाई के बीच के गैप की वजह से फ़ॉर्म तो नहीं रुकेगा?", "Will age or the gap in studies stop us from applying?") : null,
    check ? t(`Kya humein “${check.name.hl}” mil sakti hai? Kaunse kaagaz lagenge?`, `क्या हमें “${check.name.hi}” मिल सकती है? कौन से काग़ज़ लगेंगे?`, `Can we get “${check.name.en}”? Which papers do we need?`) : null,
    s.matters.includes("near_home") || s.gender === "female"
      ? t("Ghar ke paas kaunsa sarkari college hai, aur hostel surakshit hai ya nahi, yeh kaise pata karein?", "घर के पास कौन सा सरकारी कॉलेज है, और हॉस्टल सुरक्षित है या नहीं, यह कैसे पता करें?", "Which government college is near home, and how do we find out if its hostel is safe?") : null,
    long ? t("Agar entrance exam mein number na aaye, to saath mein kaunsa form bharna chahiye?", "अगर प्रवेश परीक्षा में नंबर न आए, तो साथ में कौन सा फ़ॉर्म भरना चाहिए?", "If the entrance exam does not work out, which other form should we fill now?") : null,
    first ? t("Kya is course mein apne rajya ke bachchon ke liye alag seat hoti hain?", "क्या इस कोर्स में अपने राज्य के बच्चों के लिए अलग सीट होती हैं?", "Are there separate seats in this course for students from our state?") : null,
    fees,
  ];
  return [...options.filter((q) => q !== null).slice(0, 1), fees, approved].filter((q, i, all) => all.indexOf(q) === i).concat(options.filter((q) => q !== null).slice(1)).slice(0, 3);
}

export function buildHandoff(s: StudentProfile, doc: DocFacts | null, matches: PathwayMatch[], loans: LoanRecord[], today: string): Handoff {
  const top = topThree(matches);
  const facts: [string, string][] = [];
  const missing: string[] = [];
  const add = (label: string, value: string | null) => { if (value) facts.push([label, value]); else missing.push(label.toLowerCase()); };

  add("Class", s.class_level && `Class ${s.class_level}`);
  if (s.class_level !== "10") add("Stream", s.stream && STREAM_LABEL[s.stream].en);
  add("Marks", s.percent === null ? null : `${s.percent}%`);
  if (s.pass_year !== null) add("Passed in", String(s.pass_year));
  if (s.age !== null) add("Age", String(s.age));
  add("State", s.state && STATE_LABEL[s.state].en);
  add("Family income", s.annual_income_lakh === null ? null : `₹${s.annual_income_lakh} lakh a year`);
  add("Category", s.category && CATEGORY_LABEL[s.category]);
  if (s.likes.length > 0) add("Student enjoys", s.likes.map((k) => LIKES[k].label.en).join("; "));
  const matters = [...s.matters.map((k) => MATTERS[k].en), ...(s.low_budget ? ["Low cost"] : [])];
  if (matters.length > 0) add("Family wants", matters.join("; "));
  if (doc?.kind === "marksheet" && doc.subjects.length > 0) {
    const marks = doc.subjects.filter((x) => x.obtained !== null).map((x) => `${x.name} ${x.obtained}${x.max ? `/${x.max}` : ""}`);
    if (marks.length > 0) add("Marksheet (read by app, please check)", marks.join(", "));
  }

  const seen = new Map(top.flatMap((m) => m.scholarships).map((x) => [x.scholarship.id, x]));
  const grants = [...seen.values()].slice(0, 3).map(({ scholarship: x, fit }) => ({
    name: x.name.en, note: fit === "likely" ? "conditions seem to fit" : "eligibility to be checked", portal: x.portal.label,
  }));
  const loan = matchLoans(s, loans, today)[0];
  return {
    facts, missing,
    paths: top.map(({ pathway: p }) => ({ name: p.name.en, exam: p.exam.code, portal: p.portal.label, source_year: p.academic_year })),
    schemes: [...grants, ...(loan ? [{ name: loan.name.en, note: "loan, eligibility to be checked", portal: loan.portal.label }] : [])],
    questions: parentQuestions(s, top),
  };
}

/** Income ₹200 a session and ₹300 with tests appear in NCS's own FAQs, so "free" is said only of what is free. */
export const NCS = {
  checked: "2026-12-26",
  directory: "https://ncs.gov.in/career-counsellors",
  title: t("Kisi asli counsellor se baat karein", "किसी असली काउंसलर से बात करें", "Talk to a real counsellor"),
  body: t(
    "National Career Service (NCS) Bharat Sarkar ki seva hai. Phone par madad lein, ya website par apne paas ka career counsellor dhoondhein.",
    "नेशनल करियर सर्विस (NCS) भारत सरकार की सेवा है। फ़ोन पर मदद लें, या वेबसाइट पर अपने पास का करियर काउंसलर ढूँढें।",
    "National Career Service (NCS) is run by the Government of India. Get help by phone, or find a career counsellor on its website."),
  call: t("1514 par phone karein", "1514 पर फ़ोन करें", "Call 1514"),
  hours: t("Toll-free. Mangalvaar se ravivaar, subah 8 se raat 8 baje.", "टोल-फ़्री। मंगलवार से रविवार, सुबह 8 से रात 8 बजे।", "Toll-free. Tuesday to Sunday, 8 am to 8 pm."),
  find: t("Counsellor ki sarkari list", "काउंसलर की सरकारी सूची", "Official counsellor list"),
  fraud_title: t("Paise maangein to saavdhaan", "पैसे माँगें तो सावधान", "Be careful if asked for money"),
  fraud: t(
    "NCS registration, naukri ya interview ke liye koi paisa nahi leta. Counsellor ki baatcheet ki chhoti fees ho sakti hai, isliye pehle pooch lein. NCS ke naam par koi aur paisa maange to 1930 par shikayat karein.",
    "NCS रजिस्ट्रेशन, नौकरी या इंटरव्यू के लिए कोई पैसा नहीं लेता। काउंसलर की बातचीत की छोटी फ़ीस हो सकती है, इसलिए पहले पूछ लें। NCS के नाम पर कोई और पैसा माँगे तो 1930 पर शिकायत करें।",
    "NCS takes no money for registration, jobs or interviews. A counselling session may have a small fee, so ask first. If anyone demands other money in the name of NCS, report it to 1930."),
  report: t("1930 par shikayat karein", "1930 पर शिकायत करें", "Report to 1930"),
} satisfies Record<string, Tri | string>;

export const HANDOFF = {
  title: t("Counsellor ke liye ek panna", "काउंसलर के लिए एक पन्ना", "One page for the counsellor"),
  help: t("Isse counsellor ko sab dobara nahi batana padega. Yeh aapke phone par hi bana hai, aap bhejenge tabhi jaayega.", "इससे काउंसलर को सब दोबारा नहीं बताना पड़ेगा। यह आपके फ़ोन पर ही बना है, आप भेजेंगे तभी जाएगा।", "So you need not explain everything again. It was made on your phone and goes nowhere unless you send it."),
  words: t("Hamare apne shabd bhi likhein", "हमारे अपने शब्द भी लिखें", "Include our own words"),
  ask: t("Counsellor se yeh 3 sawaal poochein", "काउंसलर से ये 3 सवाल पूछें", "Ask the counsellor these 3 questions"),
} satisfies Record<string, Tri>;

export function handoffText(h: Handoff, words: string, ui: UiLang): string {
  const lines = [
    "*Student summary for the counsellor*",
    ...h.facts.map(([k, v]) => `${k}: ${v}`),
    ...(h.missing.length ? [`Not given: ${h.missing.join(", ")}`] : []),
    ...(words ? [`In the family's words: "${words}"`] : []),
    "", "*Paths matched*", ...h.paths.map((p, i) => `${i + 1}. ${p.name} (${p.exam}), ${p.portal}, data for ${p.source_year}`),
    ...(h.schemes.length ? ["", "*Schemes to check*", ...h.schemes.map((s) => `- ${s.name}: ${s.note}, ${s.portal}`)] : []),
    "", `*${HANDOFF.ask[ui]}*`, ...h.questions.map((q, i) => `${i + 1}. ${q[ui]}${ui === "en" ? "" : ` (${q.en})`}`),
    "", "Prepared with DishaSetu. Details are as told by the family and not verified. Please confirm fees, dates and eligibility on the official portals.",
  ];
  return lines.join("\n");
}
