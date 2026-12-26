import type { Bucket, Category, CoachingKey, MatchReason, StateCode, Stream, Tier, Tri } from "./types.ts";

export const BUCKET_LABEL: Record<Bucket, Tri> = {
  science: { hl: "Pure sciences", hi: "शुद्ध विज्ञान", en: "Pure sciences" },
  design_tech: { hl: "Design aur tech", hi: "डिज़ाइन और टेक", en: "Design and tech" },
  health: { hl: "Allied health", hi: "स्वास्थ्य सेवा", en: "Allied health" },
  agriculture: { hl: "Krishi", hi: "कृषि", en: "Agriculture" },
  law_defence: { hl: "Law aur defence", hi: "कानून और रक्षा", en: "Law and defence" },
  business: { hl: "Commerce aur business", hi: "कॉमर्स और बिज़नेस", en: "Commerce and business" },
  modern: { hl: "Naye zamane ke kaam", hi: "नए ज़माने के काम", en: "New-age jobs" },
  skill: { hl: "Skill aur degree", hi: "कौशल और डिग्री", en: "Skills and degrees" },
};

export const STREAM_LABEL: Record<Stream, Tri> = {
  pcm: { hl: "Non-medical (PCM)", hi: "नॉन-मेडिकल (PCM)", en: "Non-medical (PCM)" },
  pcb: { hl: "Medical (PCB)", hi: "मेडिकल (PCB)", en: "Medical (PCB)" },
  pcmb: { hl: "Dono (PCMB)", hi: "दोनों (PCMB)", en: "Both (PCMB)" },
  commerce: { hl: "Commerce", hi: "कॉमर्स", en: "Commerce" },
  arts: { hl: "Arts", hi: "आर्ट्स", en: "Arts" },
};

export const STATE_LABEL: Record<StateCode, Tri> = {
  haryana: { hl: "Haryana", hi: "हरियाणा", en: "Haryana" },
  punjab: { hl: "Punjab", hi: "पंजाब", en: "Punjab" },
  himachal: { hl: "Himachal Pradesh", hi: "हिमाचल प्रदेश", en: "Himachal Pradesh" },
  delhi: { hl: "Delhi", hi: "दिल्ली", en: "Delhi" },
  up: { hl: "Uttar Pradesh", hi: "उत्तर प्रदेश", en: "Uttar Pradesh" },
  rajasthan: { hl: "Rajasthan", hi: "राजस्थान", en: "Rajasthan" },
  bihar: { hl: "Bihar", hi: "बिहार", en: "Bihar" },
  mp: { hl: "Madhya Pradesh", hi: "मध्य प्रदेश", en: "Madhya Pradesh" },
  other: { hl: "Doosra rajya", hi: "दूसरा राज्य", en: "Another state" },
};

export const CATEGORY_LABEL: Record<Category, string> = {
  general: "General", ews: "EWS", obc: "OBC", sc: "SC", st: "ST",
};

export const REASON_LABEL: Record<MatchReason, Tri> = {
  stream: { hl: "Aapki stream se match", hi: "आपकी स्ट्रीम से मेल", en: "Fits your stream" },
  marks: { hl: "Marks kaafi hain", hi: "अंक पर्याप्त हैं", en: "Marks are enough" },
  interest: { hl: "Aapki pasand", hi: "आपकी पसंद", en: "Matches your interest" },
  low_cost: { hl: "Kam kharcha", hi: "कम खर्च", en: "Low cost" },
  near_home: { hl: "Aapke rajya mein", hi: "आपके राज्य में", en: "In your state" },
  any_stream: { hl: "Kisi bhi stream se", hi: "किसी भी स्ट्रीम से", en: "Open to any stream" },
  liked: { hl: "Mann lagne wala kaam", hi: "मन लगने वाला काम", en: "Goes with what they enjoy" },
  short: { hl: "Chhota course", hi: "छोटा कोर्स", en: "Shorter course" },
  apply_open: { hl: "Form abhi khula hai", hi: "फ़ॉर्म अभी खुला है", en: "Applications open now" },
};

/** Free, official preparation routes. No private coaching is ever named. */
export const COACHING: Record<CoachingKey, Tri> = {
  ncert: {
    hl: "Zaroori nahi. Class 11-12 ki NCERT kitabein aur official purane paper se shuruaat karein. NCERT PDF aur SWAYAM ke course free hain.",
    hi: "ज़रूरी नहीं। कक्षा 11-12 की NCERT किताबों और आधिकारिक पुराने पेपर से शुरुआत करें। NCERT की PDF और SWAYAM के कोर्स मुफ़्त हैं।",
    en: "Not essential. Start with Class 11-12 NCERT books and official past papers. NCERT PDFs and SWAYAM courses are free.",
  },
  sathee: {
    hl: "Paise dekar coaching lena zaroori nahi, par lambi aur niyamit taiyari zaroori hai. IIT Kanpur ka SATHEE portal free hai, saath mein NCERT aur official purane paper karein.",
    hi: "पैसे देकर कोचिंग लेना ज़रूरी नहीं, पर लंबी और नियमित तैयारी ज़रूरी है। IIT कानपुर का SATHEE पोर्टल मुफ़्त है, साथ में NCERT और आधिकारिक पुराने पेपर करें।",
    en: "Paid coaching is not compulsory, but long and steady preparation is. IIT Kanpur's SATHEE portal is free; use it with NCERT and official past papers.",
  },
  ncert10: {
    hl: "Zaroori nahi. Class 9-10 ki NCERT Maths aur Science dohrayein aur official purane paper hal karein. NCERT PDF free hain.",
    hi: "ज़रूरी नहीं। कक्षा 9-10 की NCERT गणित और विज्ञान दोहराएँ और आधिकारिक पुराने पेपर हल करें। NCERT की PDF मुफ़्त हैं।",
    en: "Not essential. Revise Class 9-10 NCERT maths and science and solve official past papers. NCERT PDFs are free.",
  },
  maths: {
    hl: "Zaroori nahi, par Class 11-12 ki Maths pakki honi chahiye. NCERT, official purane paper aur NPTEL ke free lecture se taiyari karein.",
    hi: "ज़रूरी नहीं, पर कक्षा 11-12 का गणित पक्का होना चाहिए। NCERT, आधिकारिक पुराने पेपर और NPTEL के मुफ़्त लेक्चर से तैयारी करें।",
    en: "Not essential, but Class 11-12 maths must be solid. Use NCERT, official past papers and free NPTEL lectures.",
  },
  aptitude: {
    hl: "Zaroori nahi. Roz akhbaar padhein, NCERT dohrayein aur official sample paper samay lagakar hal karein.",
    hi: "ज़रूरी नहीं। रोज़ अख़बार पढ़ें, NCERT दोहराएँ और आधिकारिक सैंपल पेपर समय लगाकर हल करें।",
    en: "Not essential. Read a newspaper daily, revise NCERT and solve official sample papers against the clock.",
  },
  design: {
    hl: "Zaroori nahi. Roz drawing aur aas-paas ki cheezon ko dekhkar sketch karein, aur official sample paper hal karein.",
    hi: "ज़रूरी नहीं। रोज़ ड्रॉइंग करें, आस-पास की चीज़ें देखकर स्केच बनाएँ और आधिकारिक सैंपल पेपर हल करें।",
    en: "Not essential. Draw every day, sketch objects around you and solve the official sample papers.",
  },
  none_needed: {
    hl: "Nahi. Iske liye coaching ki zaroorat nahi hai. Form aur kaagaz samay par poore rakhein.",
    hi: "नहीं। इसके लिए कोचिंग की ज़रूरत नहीं है। फ़ॉर्म और काग़ज़ समय पर पूरे रखें।",
    en: "No. Coaching is not needed for this. Keep the form and documents ready on time.",
  },
};

export const QUESTIONS = {
  todo: { hl: "Kya karna padega?", hi: "क्या करना पड़ेगा?", en: "What do we need to do?" },
  cost: { hl: "Kitna kharcha aur scholarship?", hi: "कितना ख़र्च और छात्रवृत्ति?", en: "What does it cost, and is there a scholarship?" },
  future: { hl: "Future aur naukri kya hai?", hi: "भविष्य और नौकरी क्या है?", en: "What work does it lead to?" },
  coaching: { hl: "Coaching zaroori hai?", hi: "क्या कोचिंग ज़रूरी है?", en: "Is coaching necessary?" },
} satisfies Record<string, Tri>;

export const TIER_LABEL: Record<Tier, Tri> = {
  ambitious: { hl: "Bada lakshya", hi: "बड़ा लक्ष्य", en: "Ambitious" },
  steady: { hl: "Aasaan shuruaat", hi: "आसान शुरुआत", en: "Easier to enter" },
};
export const TIER_HELP: Record<Tier, Tri> = {
  ambitious: {
    hl: "National exam ya kadi takkar. Mann lagakar taiyari karein, aur saath mein ek aasaan raasta bhi rakhein.",
    hi: "राष्ट्रीय परीक्षा या कड़ी टक्कर। मन लगाकर तैयारी करें, और साथ में एक आसान रास्ता भी रखें।",
    en: "National exams and strong competition. Prepare seriously, and keep an easier path beside it.",
  },
  steady: {
    hl: "Entrance exam nahi, ya halki takkar. Jaldi shuru kar sakte hain, aur yahan se bhi aage badh sakte hain.",
    hi: "प्रवेश परीक्षा नहीं, या हल्की टक्कर। जल्दी शुरू कर सकते हैं, और यहाँ से भी आगे बढ़ सकते हैं।",
    en: "No entrance exam, or lighter competition. You can start sooner and still go further from here.",
  },
};
