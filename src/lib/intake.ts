import type { LikeKey, MatterKey, StudentProfile, Tri } from "./types.ts";

/**
 * What to ask before any advice is given. Plain rules, no model, so the next
 * question appears at once and works the same way every time.
 */
export type AskKey = "class" | "stream" | "likes" | "matters" | "state";

/** `goal` is true when the family already named what they want, such as engineering. */
function missing(s: StudentProfile, goal: boolean): Record<AskKey, boolean> {
  return {
    class: s.class_level === null,
    stream: s.stream === null && s.class_level !== "10",
    likes: !goal && s.interests.length === 0 && s.likes.length === 0,
    matters: s.matters.length === 0 && !s.low_budget,
    // Useful for scholarships, but never a reason to hold back an answer.
    state: s.state === null,
  };
}

const ORDER: AskKey[] = ["class", "stream", "likes", "matters", "state"];

/** True when advice now would be a guess. */
export function needsAsking(s: StudentProfile, goal: boolean): boolean {
  const m = missing(s, goal);
  return m.class || m.stream || m.likes || m.matters;
}

/** Questions still to ask, leaving out any already answered or skipped. */
export function questionsLeft(s: StudentProfile, goal: boolean, done: AskKey[]): AskKey[] {
  const m = missing(s, goal);
  return ORDER.filter((k) => m[k] && !done.includes(k));
}

/** With nothing about the child known, any list of paths is only general. */
export const isGeneral = (s: StudentProfile, goal: boolean) => missing(s, goal).likes;

const t = (hl: string, hi: string, en: string): Tri => ({ hl, hi, en });

/** Everyday words, not course names. `paths` is our own judgement of what each one suits. */
export const LIKES: Record<LikeKey, { label: Tri; paths: string[] }> = {
  fixing: { label: t("Machine, bijli ya phone theek karna", "मशीन, बिजली या फ़ोन ठीक करना", "Fixing machines, wiring or phones"), paths: ["jee-engineering", "polytechnic-diploma", "iti-trade", "cipet-dpt", "imu-marine", "iitm-bs-electronics", "nsti-newage", "solar-suryamitra", "drone-pilot"] },
  computers: { label: t("Computer par kaam karna", "कंप्यूटर पर काम करना", "Working on a computer"), paths: ["jee-engineering", "iitm-bs-data", "ignou-bca", "nielit-olevel", "nfsu-cyber", "yuva-ai", "polytechnic-diploma", "isi-bstat"] },
  why: { label: t("Cheezein kaise aur kyun hoti hain, yeh samajhna", "चीज़ें कैसे और क्यों होती हैं, यह समझना", "Working out how and why things happen"), paths: ["iiser-bsms", "niser-msc", "iisc-bs", "isi-bstat", "cuet-bsc", "ignou-bsc", "nfsu-forensic", "iitm-bs-data"] },
  caring: { label: t("Bimaar ya zarooratmand ki madad karna", "बीमार या ज़रूरतमंद की मदद करना", "Caring for people who are ill or need help"), paths: ["neet-mbbs", "aiims-nursing", "aiims-paramedical", "pgimer-nursing", "svnirtar-physio", "gnm-nursing", "ignou-nutrition", "ignou-childcare"] },
  farm: { label: t("Khet, paudhe ya janwar", "खेत, पौधे या जानवर", "Fields, plants or animals"), paths: ["icar-bsc-agri", "ndri-dairy", "icar-food-engg", "ignou-dairy", "hau-agrochem"] },
  drawing: { label: t("Drawing ya design banana", "ड्रॉइंग या डिज़ाइन बनाना", "Drawing or designing things"), paths: ["nid-design", "nift-bdes", "uceed-bdes", "iict-avgc", "polytechnic-diploma"] },
  numbers: { label: t("Hisaab-kitaab ya dukaan sambhalna", "हिसाब-किताब या दुकान सँभालना", "Accounts, or running a shop"), paths: ["ca-foundation", "cs-cseet", "iim-ipm", "ignou-bcom", "ignou-bba", "cuet-ba-bcom"] },
  teaching: { label: t("Doosron ko padhana, bhasha seekhna", "दूसरों को पढ़ाना, भाषा सीखना", "Teaching others, or learning languages"), paths: ["ncet-itep", "rie-bed", "jnu-languages", "ignou-ba", "cuet-ba-bcom", "ignou-childcare"] },
  justice: { label: t("Apni baat rakhna, haq ke liye ladna", "अपनी बात रखना, हक़ के लिए लड़ना", "Arguing a point, standing up for rights"), paths: ["clat-nlu", "cuet-ba-bcom", "ignou-ba", "nfsu-forensic"] },
  uniform: { label: t("Vardi, daud aur anushasan", "वर्दी, दौड़ और अनुशासन", "Uniform, fitness and discipline"), paths: ["nda", "agniveer-army", "imu-marine"] },
  video: { label: t("Video, game ya animation banana", "वीडियो, गेम या एनिमेशन बनाना", "Making videos, games or animation"), paths: ["iict-avgc", "creator-side", "nid-design", "yuva-ai"] },
  hosting: { label: t("Khana banana, mehmaan ya program sambhalna", "खाना बनाना, मेहमान या कार्यक्रम सँभालना", "Cooking, hosting or running events"), paths: ["nchm-hotel", "food-craft", "ignou-event"] },
};

/** Points for each path that suits what they enjoy. The lists run from closest fit to loosest. */
export function likedPaths(likes: LikeKey[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const k of likes) LIKES[k].paths.forEach((id, i) => out.set(id, Math.max(out.get(id) ?? 0, 12 - Math.min(i, 4))));
  return out;
}

export const MATTERS: Record<MatterKey, Tri> = {
  earn_soon: t("Jaldi kaam shuru ho", "जल्दी काम शुरू हो", "Starting work soon"),
  big_goal: t("Bada lakshya, chahe saal lagein", "बड़ा लक्ष्य, चाहे साल लगें", "A big goal, even if it takes years"),
  near_home: t("Ghar ke paas rehna", "घर के पास रहना", "Staying near home"),
};

export const ASK = {
  class: t("Abhi kaunsi class mein hain, ya kaunsi pass ki hai?", "अभी कौन सी कक्षा में हैं, या कौन सी पास की है?", "Which class are they in, or which did they finish?"),
  stream: t("12vi mein kaunse subject hain?", "12वीं में कौन से विषय हैं?", "Which subjects in Class 12?"),
  likes: t("Kis kaam mein mann lagta hai?", "किस काम में मन लगता है?", "What do they enjoy doing?"),
  matters: t("Aapke liye sabse zaroori kya hai?", "आपके लिए सबसे ज़रूरी क्या है?", "What matters most to you?"),
  state: t("Aap kis rajya se hain?", "आप किस राज्य से हैं?", "Which state are you from?"),
} satisfies Record<AskKey, Tri>;

export const ASK_HELP: Partial<Record<AskKey, Tri>> = {
  likes: t("Teen tak chunein. Bachcha saath ho to usi se poochein.", "तीन तक चुनें। बच्चा साथ हो तो उसी से पूछें।", "Pick up to three. If the child is with you, let them choose."),
  matters: t("Do tak chunein.", "दो तक चुनें।", "Pick up to two."),
  state: t("Isse rajya ki scholarship dikhegi.", "इससे राज्य की छात्रवृत्ति दिखेगी।", "This adds your state’s scholarships."),
};

export const INTAKE = {
  why: t("Sahi raasta batane se pehle thoda jaanna zaroori hai.", "सही रास्ता बताने से पहले थोड़ा जानना ज़रूरी है।", "We need to know a little more before suggesting a path."),
  step: t("Sawaal {n} / {m}", "सवाल {n} / {m}", "Question {n} of {m}"),
  low_cost: t("Kam kharcha", "कम ख़र्च", "Low cost"),
  next: t("Aage", "आगे", "Continue"),
  back: t("Peeche", "पीछे", "Back"),
  skip: t("Pata nahi, aage badhein", "पता नहीं, आगे बढ़ें", "Not sure, go on"),
  now: t("Bas abhi raaste dikhayein", "बस अभी रास्ते दिखाएँ", "Just show me paths now"),
  speak: t("Bolkar bhi jawab de sakte hain.", "बोलकर भी जवाब दे सकते हैं।", "You can also answer by speaking."),
  general_title: t("Yeh aam raaste hain, abhi aapke liye chune hue nahi", "ये आम रास्ते हैं, अभी आपके लिए चुने हुए नहीं", "These are general paths, not chosen for you yet"),
  general_body: t("Humein abhi nahi pata ki kis kaam mein mann lagta hai. Batayenge to list badal jaayegi.", "हमें अभी नहीं पता कि किस काम में मन लगता है। बताएँगे तो सूची बदल जाएगी।", "We do not know yet what the student enjoys. Tell us and the list will change."),
  general_button: t("Sawaalon ke jawab dein", "सवालों के जवाब दें", "Answer the questions"),
  f_likes: t("Kis kaam mein mann lagta hai", "किस काम में मन लगता है", "What they enjoy"),
  f_matters: t("Kya zaroori hai", "क्या ज़रूरी है", "What matters"),
  blocked_stream: t("{p} ke liye {s} chahiye. Aapke bataye subject se yeh raasta nahi khulta.", "{p} के लिए {s} चाहिए। आपके बताए विषयों से यह रास्ता नहीं खुलता।", "{p} needs {s}. The subjects you gave do not open this path."),
  blocked_marks: t("{p} ke liye kam se kam {n}% chahiye.", "{p} के लिए कम से कम {n}% चाहिए।", "{p} needs at least {n}%."),
  blocked_age: t("{p} mein umar ya passing year ki seema hai, jo aapke liye nikal chuki lagti hai.", "{p} में उम्र या पासिंग ईयर की सीमा है, जो आपके लिए निकल चुकी लगती है।", "{p} has an age or passing-year limit that seems to have passed for you."),
} satisfies Record<string, Tri>;
