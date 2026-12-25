import type { Tri } from "./types.ts";

/**
 * Notices when someone may be in danger or very low. Plain word matching, so it
 * works on the phone without a network. It leans towards caution: a caring
 * screen shown by mistake costs little, a missed one may cost everything.
 */
export type Care = "none" | "low" | "crisis";
export interface CareCheck { care: Care; about: "self" | "other" }

const CRISIS = [
  // English
  /suicid|\bself[\s-]?harm|\bend(?:ing)? (?:(?:my|his|her|their) (?:own )?life|it all)\b|\bkill(?:ing)? (?:my|him|her|them)sel(?:f|ves)|\b(?:hurt|cut|harm)(?:ing|s)? (?:my|him|her|them)sel(?:f|ves)/i,
  /\bwants? to die\b|\bwish (?:i|he|she) (?:was|were) dead|\bbetter off dead|\b(?:don.?t|do not|doesn.?t|does not) want to (?:live|be alive|wake up)|\bno (?:reason|point) (?:to|in) liv(?:e|ing)/i,
  // Hindi in Latin letters
  /khud\s?kh?ushi|aa?tm\s?a?\s?hatya|\bmar\s?(?:jaa?na|jaa?u|jaa?oo?n|jau)\w*|\bmarna\s+(?:chaht|hai|hi\b)|\bmar jaana\b|\bjeen[ae]\s+(?:hi\s+)?(?:nahi|nahin|ka\s+ma?nn?\s+nahi)|\bjeene\s+(?:ka|ki)\s+\w+\s+nahi/i,
  /\bjaan\s+de(?:ne|na|\s?du|\s?doo?n|\s?di)|\b(?:zeher|zahar|jahar|zehar)\s+(?:kha|pee|pi)|\b(?:phaa?nsi|faa?nsi)\b|\bkhud\s?ko\s+(?:khatam|khatm|maar|nuks[a]+n|chot)|\b(?:zindagi|jindagi|life)\s+(?:khatam|khatm|end)\s+kar/i,
  // Hindi
  /आत्म\s?हत्या|ख़?़?ुदकुशी|सुसाइड|मर\s?जा(?:ना|ऊ|उ|ओ|ए)|मरना\s+(?:चाह|है|ही)|जीना\s+(?:ही\s+)?नहीं|जीने\s+(?:का|की)\s+\S+\s+नहीं|जान\s+दे|ज़?़?हर\s+(?:खा|पी)|फ़?़?ाँ?ं?सी\s+(?:लगा|लटक|पर)/,
  /ख़?़?ुद\s?को\s+(?:ख़?़?त्म|मार|नुक़?़?सान|चोट)|(?:ज़?़?िंदगी|ज़?़?िन्दगी|जीवन)\s+ख़?़?त्म\s+कर/,
  // Indirect signs: being a burden, others better off without them, sleeping for ever, last goodbyes, giving things away
  /\bbo(?:jh|zh)\s+(?:ban|hoon|hun|hu\b|ho\b|lag)|\bburden (?:on|to|for)\b|\b(?:mere|uske|unke)\s+(?:na\s+(?:hone|rehne)|bina)\s+.{0,30}(?:khush|theek|behtar|accha|achha)|\bbetter (?:off )?without me\b/i,
  /\bhamesha\s+ke\s+liye\s+(?:so|chal[aei]|ja|gayab|door|khamosh)|\bsleep (?:for ?ever|and never wake)|\bnever wake up\b|\bdisappear for ?ever|\bsab\s?se\s+door\s+chal[aei]\s+ja/i,
  /\bgood\s?bye\b.{0,60}\b(?:sorry|forgive|parents|everyone|mum|mom|dad|papa)|\b(?:tell|sorry to) my (?:parents|family|mother|father|mum|mom|dad)\b.{0,40}\b(?:sorry|love)|\bmujhe\s+maa?f\s+kar\s*(?:dena|do|dijiye)|\baa?khri\s+(?:baar|message|baat)\b|\blast (?:message|goodbye)\b/i,
  /\b(?:cheez\w*|saa?maan|kapde|belongings|things|possessions)\s+(?:sab\w*\s+(?:ko|mein)\s+)?(?:baa?nt|de\s+(?:di|rah))|\bgiv(?:ing|en|es) away (?:all )?(?:his|her|their|my) (?:things|belongings|stuff)|\bchhat\s+se\s+kood|\bnas\s+kaat|\b(?:kill|marna|maar)\s+daa?l/i,
  /\b(?:jeene|zinda rehne)\s+(?:ke\s+)?la(?:a)?yak\s+nahi|\b(?:zindagi|jindagi|life)\s+se\s+(?:thak|tang|pareshan)|\bblade\s+se\b|\bpankh[ae]\s+(?:ko\s+dekh|se\s+latak)|पंख[ेा]\s+(?:को\s+देख|से\s+लटक)|\b(?:took|take|taken|swallow\w*)\s+(?:so |too )?(?:many|all|a lot of)\s+(?:tablets|pills|medicines?)|जीने\s+(?:के\s+)?लायक|ज़?़?िंदगी\s+से\s+(?:थक|तंग)|ब्लेड\s+से/i,
  /बोझ\s+(?:बन|हूँ|हूं|लग)|(?:मेरे|उसके|उनके)\s+(?:न\s+(?:होने|रहने)|बिना).{0,30}(?:ख़?़?ुश|ठीक|बेहतर|अच्छ)|हमेशा\s+के\s+लिए\s+(?:सो|चल|जा|ग़?़?ायब|दूर)|मुझे\s+माफ़?़?\s+कर\s*(?:दे|दो|दी)|आख़?़?ि?री\s+(?:बार|मैसेज|बात)|चीज़?़?ें\s+.{0,12}बाँ?ं?ट|नस\s+काट|छत\s+से\s+कूद/,
];

/** An exam lost or a child in tears: worth a kind line and a number when we could not look closer. */
const LOSS = /\bfail(?:ed|ure|s)?\b|\bnahi\s+nikla|\bnahi\s+hua\b|\bdid\s?n.?t clear|\bnot clear|\bdrop\s+(?:liya|le)|फ़?़?ेल|नहीं\s+निकला|रिज़?़?ल्ट/i;
export const mentionsLoss = (text: string) => LOSS.test(text);

const LOW =
  /\bdepress|\bhopeless|\bworthless|\buseless\b|\bgiv(?:e|en|ing) up\b|\bpanic|\banxi|\bcan.?t cope|\bcrying|\bheart\s?broken|haar\s+(?:gay|chuk|maan)|himma?t\s+(?:toot|nahi)|\btoot\s+(?:ga|chuk)|\bro\s?(?:rah|ti|ta)\b|\broti rehti|\brota rehta|sab\s+(?:khatam|khatm|barbaa?d)|kuch\s+nahi\s+ho\s+(?:sakta|payega)|\bghabra|\bakel[aei]\b|\bneend\s+nahi|\bnaka+m|\bbahut\s+(?:pareshan|tension|dukhi)|हार\s+(?:गय|गई|चुक|मान)|हिम्मत\s+(?:टूट|नहीं)|टूट\s+(?:गय|गई|चुक)|रो\s?(?:रह|ती|ता)|सब\s+(?:ख़?़?त्म|बर्बाद)|कुछ\s+नहीं\s+हो\s+सकता|घबरा|अकेल|नींद\s+नहीं|नाकाम|बहुत\s+(?:परेशान|दुखी|टेंशन)|डिप्रेशन/i;

const OTHER = /\b(?:my|our|mer[aei]|hamar[aei]|apn[aei])\s+(?:son|daughter|child|kid|boy|girl|friend|brother|sister|student|bet[aei]|beti|bachch\w*|bhai|behe?n|dost|ladk[aei])|(?:मेर[ाेी]|हमार[ाेी]|अपन[ाेी])\s+(?:बेट[ाेी]|बच्च\S*|भाई|बहन|दोस्त|लड़क\S*)/i;

/** Work or study about the subject. The bare word then proves nothing, so the closer check decides. */
const SUBJECT = /forensic|\bcases?\b|jaa?nch|\bcourse|prevention|awareness|psycholog|फ़?़?ॉरेंसिक|जाँच|जांच|कोर्स/i;
const BARE_WORD = /suicid\w*|aa?tm\s?a?\s?hatya|khud\s?kh?ushi|आत्म\s?हत्या|सुसाइड|ख़?़?ुदकुशी/gi;

export function checkCare(message: string): CareCheck {
  const about = OTHER.test(message) ? "other" : "self";
  const text = SUBJECT.test(message) ? message.replace(BARE_WORD, " ") : message;
  if (CRISIS.some((re) => re.test(text))) return { care: "crisis", about };
  return { care: LOW.test(text) ? "low" : "none", about };
}

const t = (hl: string, hi: string, en: string): Tri => ({ hl, hi, en });

/** Written by people and fixed. A model never writes or changes these words. */
export const CARE = {
  title: t("Ek minute ruk jaaiye", "एक मिनट रुक जाइए", "Please pause for a moment"),
  self_1: t(
    "Aapne yeh kaha, iske liye himmat chahiye. Aapki jaan kisi bhi result, exam ya naukri se bahut badi hai.",
    "आपने यह कहा, इसके लिए हिम्मत चाहिए। आपकी जान किसी भी रिज़ल्ट, परीक्षा या नौकरी से बहुत बड़ी है।",
    "It took courage to say this. Your life matters far more than any result, exam or job."),
  self_2: t(
    "Yeh bojh akele mat uthaaiye. Abhi kisi ek apne ke paas jaaiye ya phone kijiye: maa, papa, bhai, behen, dost ya teacher. Bas itna kahiye: “Main theek nahi hoon, mere paas raho.”",
    "यह बोझ अकेले मत उठाइए। अभी किसी एक अपने के पास जाइए या फ़ोन कीजिए: माँ, पापा, भाई, बहन, दोस्त या टीचर। बस इतना कहिए: “मैं ठीक नहीं हूँ, मेरे पास रहो।”",
    "Do not carry this alone. Go to one person you trust now, or call them: a parent, brother, sister, friend or teacher. You only need to say: “I am not okay. Please stay with me.”"),
  other_1: t(
    "Aapne yeh baat samajh li, yeh bahut zaroori tha. Abhi unke paas rahiye, unhe akela mat chhodiye.",
    "आपने यह बात समझ ली, यह बहुत ज़रूरी था। अभी उनके पास रहिए, उन्हें अकेला मत छोड़िए।",
    "You noticed, and that matters a great deal. Stay with them now, and do not leave them alone."),
  other_2: t(
    "Daantiye mat, samjhaiye mat, bas suniye. Seedha poochna theek hai ki kya mann mein jaan dene ka khayal aata hai. Dawaiyan, keetnashak aur nuksaan pahunchane wali cheezein door rakh dijiye. Yeh baat raaz mat rakhiye, ghar ke kisi bade ko saath lijiye aur milkar 14416 par phone kijiye.",
    "डाँटिए मत, समझाइए मत, बस सुनिए। सीधा पूछना ठीक है कि क्या मन में जान देने का ख़याल आता है। दवाइयाँ, कीटनाशक और नुक़सान पहुँचाने वाली चीज़ें दूर रख दीजिए। यह बात राज़ मत रखिए, घर के किसी बड़े को साथ लीजिए और मिलकर 14416 पर फ़ोन कीजिए।",
    "Do not scold or lecture. Just listen. It is all right to ask directly if they are thinking of ending their life. Move medicines, pesticides and anything harmful out of reach. Do not keep this a secret: bring in another trusted adult and call 14416 together."),
  other_h: t("Agar yeh aapke bachche ya kisi apne ki baat hai", "अगर यह आपके बच्चे या किसी अपने की बात है", "If this is about your child or someone close"),
  self_h: t("Agar yeh aapki apni baat hai", "अगर यह आपकी अपनी बात है", "If this is about you"),
  manas: t("Abhi baat karein: 14416", "अभी बात करें: 14416", "Talk to someone now: 14416"),
  manas_note: t("Tele-MANAS, sarkari helpline. Muft, din-raat, 20 bhashaon mein. Aapki baat goopniya rehti hai.", "Tele-MANAS, सरकारी हेल्पलाइन। मुफ़्त, दिन-रात, 20 भाषाओं में। आपकी बात गोपनीय रहती है।", "Tele-MANAS, the government helpline. Free, day and night, in 20 languages, and confidential."),
  emergency: t("Abhi khatra hai: 112", "अभी ख़तरा है: 112", "In danger right now: 112"),
  child: t("18 saal se kam umar: 1098", "18 साल से कम उम्र: 1098", "Under 18: 1098"),
  honest: t(
    "DishaSetu ek app hai, insaan nahi. Is waqt aapko ek insaan ki awaaz chahiye. Padhai aur career ki baat baad mein ho jaayegi, woh kahin nahi ja rahi.",
    "DishaSetu एक ऐप है, इंसान नहीं। इस वक़्त आपको एक इंसान की आवाज़ चाहिए। पढ़ाई और करियर की बात बाद में हो जाएगी, वह कहीं नहीं जा रही।",
    "DishaSetu is an app, not a person. Right now you deserve a human voice. Studies and careers can wait; they are not going anywhere."),
  later: t("Main theek hoon, padhai ki baat karein", "मैं ठीक हूँ, पढ़ाई की बात करें", "I am safe, let us talk about studies"),
  low: t(
    "Mann bahut bhaari lage to kisi apne se baat kijiye. 14416 par bhi muft mein, din-raat baat kar sakte hain.",
    "मन बहुत भारी लगे तो किसी अपने से बात कीजिए। 14416 पर भी मुफ़्त में, दिन-रात बात कर सकते हैं।",
    "If it all feels too heavy, talk to someone close to you. You can also call 14416, free, day or night."),
} satisfies Record<string, Tri>;
