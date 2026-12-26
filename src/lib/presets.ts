import type { StudentProfile, Tri } from "./types.ts";

export interface Preset { id: string; label: Tri; question: Tri; profile: StudentProfile }

/** Real-sounding families. They send a profile, so they always match the same way. */
export const PRESETS: Preset[] = [
  {
    id: "girl-pcb-haryana",
    label: {
      hl: "Beti ne 12vi medical se ki, 68%, kam kharcha",
      hi: "बेटी ने 12वीं मेडिकल से की, 68%, कम ख़र्च",
      en: "Daughter, Class 12 medical, 68%, low budget",
    },
    question: {
      hl: "Meri beti ne Haryana se 12vi medical mein 68% laye hain. NEET nahi nikla. Hamari aay 2 lakh saalana hai. MBBS ke alawa kya kar sakti hai?",
      hi: "मेरी बेटी ने हरियाणा से 12वीं मेडिकल में 68% लाए हैं। NEET नहीं निकला। हमारी आय 2 लाख सालाना है। MBBS के अलावा क्या कर सकती है?",
      en: "My daughter scored 68% in Class 12 medical in Haryana. She did not clear NEET. We earn 2 lakh a year. What can she do besides MBBS?",
    },
    profile: { class_level: "12", stream: "pcb", percent: 68, pass_year: null, age: null, state: "haryana", annual_income_lakh: 2, category: null, gender: "female", interests: ["health"], likes: [], matters: [], low_budget: true },
  },
  {
    id: "boy-ten-up",
    label: {
      hl: "Beta 10vi mein hai, jaldi kaam seekhna hai",
      hi: "बेटा 10वीं में है, जल्दी काम सीखना है",
      en: "Son in Class 10, wants to learn a trade soon",
    },
    question: {
      hl: "Mera beta UP mein 10vi mein hai, 55% aate hain. Hum kisan hain. Use jaldi kaam seekhna hai. 10vi ke baad kya karaayein?",
      hi: "मेरा बेटा यूपी में 10वीं में है, 55% आते हैं। हम किसान हैं। उसे जल्दी काम सीखना है। 10वीं के बाद क्या कराएँ?",
      en: "My son is in Class 10 in UP and scores 55%. We are farmers. He wants to learn a trade soon. What should he do after Class 10?",
    },
    profile: { class_level: "10", stream: null, percent: 55, pass_year: null, age: null, state: "up", annual_income_lakh: null, category: null, gender: "male", interests: ["design_tech", "agriculture"], likes: [], matters: [], low_budget: true },
  },
  {
    id: "girl-arts-rajasthan",
    label: {
      hl: "12vi arts ke baad sarkari raasta kya hai?",
      hi: "12वीं आर्ट्स के बाद सरकारी रास्ता क्या है?",
      en: "What are the government routes after Class 12 arts?",
    },
    question: {
      hl: "Main Rajasthan se 12vi arts mein hoon, 74% hain. Law ya defence mein jaana chahti hoon. Coaching ke paise nahi hain.",
      hi: "मैं राजस्थान से 12वीं आर्ट्स में हूँ, 74% हैं। कानून या सेना में जाना चाहती हूँ। कोचिंग के पैसे नहीं हैं।",
      en: "I am a girl in Class 12 arts in Rajasthan with 74%. I want to go into law or defence. We cannot afford coaching.",
    },
    profile: { class_level: "12", stream: "arts", percent: 74, pass_year: null, age: null, state: "rajasthan", annual_income_lakh: null, category: null, gender: "female", interests: ["law_defence"], likes: [], matters: [], low_budget: true },
  },
  {
    id: "boy-youtuber-mp",
    label: {
      hl: "Beta YouTuber banna chahta hai, kya karein?",
      hi: "बेटा यूट्यूबर बनना चाहता है, क्या करें?",
      en: "Our son wants to be a YouTuber. What now?",
    },
    question: {
      hl: "Mera beta MP mein 12vi commerce mein hai, 62% hain. Woh YouTuber banna chahta hai aur kehta hai college nahi jaana. Kya karein?",
      hi: "मेरा बेटा एमपी में 12वीं कॉमर्स में है, 62% हैं। वह यूट्यूबर बनना चाहता है और कहता है कॉलेज नहीं जाना। क्या करें?",
      en: "Our son is in Class 12 commerce in MP with 62%. He wants to be a YouTuber and says he will not go to college. What should we do?",
    },
    profile: { class_level: "12", stream: "commerce", percent: 62, pass_year: null, age: null, state: "mp", annual_income_lakh: null, category: null, gender: "male", interests: ["modern"], likes: [], matters: [], low_budget: false },
  },
];
