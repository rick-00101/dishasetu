import { normaliseDigits } from "./grounding.ts";
import { waiverPercent } from "./money.ts";
import type { PathwayRecord, StudentProfile, UiLang } from "./types.ts";

/**
 * Runtime and evaluation checks that go beyond digit matching.
 * They stop hallucinations about a student's own eligibility, emotional
 * claims, private coaching leaks, and robotic form-echoing.
 */

const COACHING_BRANDS =
  /\b(?:allen|aakash|byju'?s?|physics\s*wallah|fiitjee|resonance|vedantu|unacademy|toppr)\b|(?:कोटा|kota)\s+(?:कोचिंग|coaching)|\bjoin\s+(?:a\s+)?(?:paid\s+)?coaching\b/i;

export const hasBannedCoaching = (text: string) => COACHING_BRANDS.test(text);

const EMOTION_CLAIMS = new RegExp(
  [
    // Hindi emotion / feeling claims
    "मन\\s+(?:बहुत\\s+)?(?:ख़ुश|खुश)",
    "मुझे\\s+(?:बहुत\\s+)?(?:ख़ुशी|खुशी|दुख|दुःख|अच्छा\\s+लगा|बुरा\\s+लगा)",
    "यह\\s+देखकर\\s+(?:दुख|दुःख|बुरा|अच्छा)\\s+(?:होता|लगता)",
    "देखकर\\s+(?:दुख|दुःख|अच्छा\\s+लगता|ख़ुशी|खुशी)",
    "मैं\\s+(?:\\S+\\s+)?(?:समझ|जानत)",
    "(?:समझ\\s+में\\s+(?:आता|आती)\\s+है|समझ\\s+सकता\\s+हूँ|समझ\\s+सकती\\s+हूँ)",
    // Hinglish
    "\\bmain\\s+(?:\\S+\\s+)?samajh\\b",
    "\\bmujhe\\s+(?:bahut\\s+)?(?:khushi|dukh|accha|achha|bura)\\b",
    // English
    "\\bI(?:'m|\\s+am|\\s+feel)\\s+(?:so\\s+|very\\s+|really\\s+)?(?:happy|sad|glad|sorry|proud|moved)\\b",
    "\\bI\\s+know\\s+(?:exactly\\s+)?how\\s+you\\s+feel\\b",
    "\\bit\\s+(?:makes\\s+me|is)\\s+(?:sad|hard\\s+for\\s+me)\\s+to\\s+(?:see|hear)\\b",
  ].join("|"),
  "i",
);

export const claimsEmotion = (text: string) => EMOTION_CLAIMS.test(text);

const FORM_ECHO = new RegExp(
  [
    "^(?:नमस्ते[,।]?\\s*)?आपने\\s+(?:बताया|कहा)\\s+कि",
    "^(?:नमस्ते[,।]?\\s*)?आपने\\s+(?:19|20)\\d{2}\\s+में",
    "^(?:namaste[^.]*[.,]\\s*)?(?:i|we)\\s+(?:understand|understood)\\b",
    "^you\\s+(?:said|told)\\b",
    "^you\\s+are\\s+(?:a\\s+)?(?:class\\s+\\d+|1[02]th|boy|girl)\\b",
    "^(?:you\\s+have|your\\s+(?:son|daughter)\\s+has)\\s+\\d+%",
  ].join("|"),
  "i",
);

export const echoesForm = (text: string) => FORM_ECHO.test(text.trim());

/**
 * Catches when the model falsely claims a path is "free for you" or misstates
 * the family's own income slab (e.g., claiming income under ₹1 lakh when the
 * family stated ₹3 lakh).
 */
export function wrongWaiverClaims(text: string, record: PathwayRecord, profile: StudentProfile): string[] {
  const problems: string[] = [];
  const plain = normaliseDigits(text);
  const waiver = waiverPercent(record, profile);

  // "since your income is under ₹1 lakh" when stated income is actually higher
  if (profile.annual_income_lakh !== null) {
    const claimedUnder = [
      ...plain.matchAll(/(?:your|aapki|आपकी)\s+(?:family\s+)?(?:income|aay|आय)[^.।?!]{0,20}(?:under|below|less than|से\s+कम)\s*₹?\s*(\d+(?:\.\d+)?)\s*(?:lakh|लाख)/gi),
      ...plain.matchAll(/(?:income|aay|आय)\s*(?:is|hai|है)?\s*(?:under|below|less than)\s*₹?\s*(\d+(?:\.\d+)?)\s*(?:lakh|लाख)/gi),
    ];
    for (const m of claimedUnder) {
      const cap = Number(m[1]);
      if (Number.isFinite(cap) && profile.annual_income_lakh > cap) {
        problems.push(`Family income is ₹${profile.annual_income_lakh} lakh, NOT under ₹${cap} lakh.`);
      }
    }
  }

  // "free for you" / "100% waived for you" when path is not free and waiver < 100%
  if (record.fee_level !== "free" && waiver < 100) {
    const claimsFreeForYou =
      /\b(?:tuition\s+)?(?:is\s+)?(?:completely\s+|100%\s+)?free\s+for\s+you\b|\bfor\s+you[^.।?!]{0,18}\b(?:free|no\s+fee|fully\s+waived)\b|(?:आपके\s+लिए|तुम्हारे\s+लिए)[^.।?!]{0,22}(?:पूरी\s+तरह\s+)?(?:मुफ़्त|मुफ्त|माफ़|माफ|फ़्री|फ्री)/i;
    // Allow exam fee being free for girls (e.g., NDA exam fee ₹100 free for girls) only when exam fee context is explicit
    const isExamFeeOnly = /\bexam\s+fee\b|परीक्षा\s+फ़ीस|फ़ॉर्म\s+फ़ीस|form\s+fee/i.test(plain);
    if (claimsFreeForYou.test(plain) && !isExamFeeOnly) {
      problems.push(
        waiver > 0
          ? `Do not say it is free for them: their tuition waiver is ${Math.round(waiver)}%, not 100%.`
          : "Do not say it is free for them: no 100% fee waiver is confirmed for the details given.",
      );
    }
  }
  return problems;
}

/**
 * Catches assuming the student's gender or reserved category when they did not
 * state it (e.g., saying "free for you as a girl" when gender is null).
 */
export function wrongAudienceClaims(text: string, profile: StudentProfile): string[] {
  const problems: string[] = [];
  if (profile.gender !== "female") {
    if (/\bfor\s+you\s+as\s+a\s+girl\b|\bsince\s+you\s+are\s+a\s+girl\b|लड़की\s+होने\s+के\s+(?:कारण|नाते)\s+आपको/i.test(text)) {
      problems.push("Do not assume the student is a girl; gender was not stated as female.");
    }
  }
  if (profile.gender !== "male") {
    if (/\bfor\s+you\s+as\s+a\s+boy\b|\bsince\s+you\s+are\s+a\s+boy\b|लड़का\s+होने\s+के\s+(?:कारण|नाते)\s+आपको/i.test(text)) {
      problems.push("Do not assume the student is a boy; gender was not stated as male.");
    }
  }
  if (profile.category !== "sc" && profile.category !== "st") {
    if (/\bsince\s+you\s+are\s+(?:SC|ST)\b|\bas\s+an?\s+(?:SC|ST)\s+student\b|(?:SC|ST)\s+होने\s+के\s+(?:कारण|नाते)\s+आपको/i.test(text)) {
      problems.push("Do not assume the student is SC/ST; category was not stated as SC/ST.");
    }
  }
  return problems;
}

/** Exact pre-computed tuition waiver description for the model fact sheet. */
export function waiverFact(record: PathwayRecord, profile: StudentProfile): string {
  if (record.fee_level === "free") return "Course/training is free (still check exam form fee if any).";
  if (record.waivers.length === 0) return "No automatic tuition waiver rule recorded; check official portal.";
  const pct = waiverPercent(record, profile);
  if (pct >= 100) return "100% tuition waiver applies for this family's stated details (hostel/mess may be separate).";
  if (pct > 0) {
    return `${Math.round(pct)}% tuition waiver applies (NOT free — remaining tuition plus hostel/mess apply).`;
  }
  return "No waiver confirmed for the details given (do NOT say it is free for them; state slab conditions only as general rules).";
}

/** Non-blocking quality diagnostics for our evaluation harness. */
export function qualityMetrics(text: string, ui: UiLang) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const sentences = text.split(/[.।?!]+/).map((s) => s.trim()).filter(Boolean);
  const avgSentenceWords = sentences.length ? Math.round((words / sentences.length) * 10) / 10 : 0;
  const hinglishInDeva = ui === "hi" ? (text.match(/चेक\s+करें|चेक\s+कर\s+लें|फ़ेल\s+हो/g) ?? []) : [];
  return {
    words,
    sentences: sentences.length,
    avgSentenceWords,
    hinglishInDeva,
  };
}
