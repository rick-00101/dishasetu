/** The 22 scheduled languages plus English, as `sarvam-translate:v1` codes. */
export const LANGUAGES = [
  { code: "hi-IN", name: "हिन्दी", en: "Hindi", speaker: "aparna_hi_customer" },
  { code: "en-IN", name: "English", en: "English", speaker: "aparna_en_edtech" },
  { code: "pa-IN", name: "ਪੰਜਾਬੀ", en: "Punjabi", speaker: "anand_pa_conversation" },
  { code: "ur-IN", name: "اردو", en: "Urdu", speaker: null },
  { code: "bn-IN", name: "বাংলা", en: "Bengali", speaker: "roopa_bn_conversational" },
  { code: "mr-IN", name: "मराठी", en: "Marathi", speaker: "ishita_mr_conversational" },
  { code: "gu-IN", name: "ગુજરાતી", en: "Gujarati", speaker: "bhavik_gu_conversation" },
  { code: "ta-IN", name: "தமிழ்", en: "Tamil", speaker: "gokul_ta_narration" },
  { code: "te-IN", name: "తెలుగు", en: "Telugu", speaker: "kavitha_te_conversation" },
  { code: "kn-IN", name: "ಕನ್ನಡ", en: "Kannada", speaker: "chaitra_kn_conversation" },
  { code: "ml-IN", name: "മലയാളം", en: "Malayalam", speaker: "aparna_hi_customer" },
  { code: "od-IN", name: "ଓଡ଼ିଆ", en: "Odia", speaker: "aparna_hi_customer" },
  { code: "as-IN", name: "অসমীয়া", en: "Assamese", speaker: null },
  { code: "mai-IN", name: "मैथिली", en: "Maithili", speaker: null },
  { code: "ne-IN", name: "नेपाली", en: "Nepali", speaker: null },
  { code: "doi-IN", name: "डोगरी", en: "Dogri", speaker: null },
  { code: "kok-IN", name: "कोंकणी", en: "Konkani", speaker: null },
  { code: "ks-IN", name: "कॉशुर / کٲشُر", en: "Kashmiri", speaker: null },
  { code: "sd-IN", name: "सिन्धी / سنڌي", en: "Sindhi", speaker: null },
  { code: "sa-IN", name: "संस्कृतम्", en: "Sanskrit", speaker: null },
  { code: "brx-IN", name: "बड़ो", en: "Bodo", speaker: null },
  { code: "mni-IN", name: "ꯃꯤꯇꯩꯂꯣꯟ / মৈতৈ", en: "Manipuri", speaker: null },
  { code: "sat-IN", name: "ᱥᱟᱱᱛᱟᱲᱤ", en: "Santali", speaker: null },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]["code"];
export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]];

/** Bulbul's 11 languages. */
export const SPEECH_CODES = ["hi-IN", "en-IN", "pa-IN", "bn-IN", "mr-IN", "gu-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "od-IN"] as const;
export type SpeechCode = (typeof SPEECH_CODES)[number];
export const canSpeak = (c: string): c is SpeechCode => (SPEECH_CODES as readonly string[]).includes(c);

/** Decided from the text itself, because Kashmiri and Sindhi have two scripts. */
export const isRtl = (text: string) => /[\u0600-\u06FF\u0750-\u077F]/.test(text);
