import type { PathwayMatch, StudentProfile, Tri } from "./types.ts";

/**
 * Deterministic, practical guidance that a generic chatbot rarely gives:
 * closing-soon alerts, exact documents to prepare, scholarship-vs-loan
 * subsidy traps, older-cycle flags, and a concrete backup form pairing.
 */

const t = (hl: string, hi: string, en: string): Tri => ({ hl, hi, en });

export interface DeadlineAlert {
  id: string;
  label: Tri;
  date: string;
  daysLeft: number;
  url: string;
}

/** Calendar days from `today` (YYYY-MM-DD) to `target` (YYYY-MM-DD). */
export function daysUntil(target: string, today: string): number {
  const a = Date.parse(`${today}T00:00:00Z`);
  const b = Date.parse(`${target}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Exam or matched scholarship deadlines closing within the next 14 days. */
export function closingSoonAlerts(m: PathwayMatch, today: string): DeadlineAlert[] {
  const out: DeadlineAlert[] = [];
  const examBy = m.pathway.exam.apply_by;
  if (examBy) {
    const d = daysUntil(examBy, today);
    if (d >= 0 && d <= 14) {
      out.push({ id: `exam-${m.pathway.id}`, label: m.pathway.name, date: examBy, daysLeft: d, url: m.pathway.portal.url });
    }
  }
  for (const s of m.scholarships) {
    const by = s.scholarship.apply_by;
    if (!by) continue;
    const d = daysUntil(by, today);
    if (d >= 0 && d <= 14) {
      out.push({ id: `sch-${s.scholarship.id}`, label: s.scholarship.name, date: by, daysLeft: d, url: s.scholarship.portal.url });
    }
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

/** True when a non-free path has grants that could conflict with a loan interest subsidy. */
export function hasLoanSubsidyTrap(m: PathwayMatch): boolean {
  return m.pathway.fee_level !== "free" && m.scholarships.some((s) => s.scholarship.kind === "grant");
}

/** True when source figures belong to an older cycle rather than 2026-27 / 2027+. */
export function isOlderCycle(academicYear: string): boolean {
  return /(?:2022|2023|2024|2025-26|older)/i.test(academicYear);
}

/** Exact papers a family should gather before paying or travelling to a cyber cafe. */
export function documentsFor(m: PathwayMatch, profile: StudentProfile, returning: boolean): Tri[] {
  const docs: Tri[] = [
    t(
      profile.class_level === "10" || m.pathway.entry_level === "after_10"
        ? "Class 10 marksheet aur pass certificate (asli aur photocopy)."
        : "Class 10 aur 12 marksheet (asli aur photocopy).",
      profile.class_level === "10" || m.pathway.entry_level === "after_10"
        ? "कक्षा 10 की मार्कशीट और पास प्रमाणपत्र (असली और फ़ोटोकॉपी)।"
        : "कक्षा 10 और 12 की मार्कशीट (असली और फ़ोटोकॉपी)।",
      profile.class_level === "10" || m.pathway.entry_level === "after_10"
        ? "Class 10 marksheet and pass certificate (original and photocopy)."
        : "Class 10 and 12 marksheets (originals and photocopies).",
    ),
  ];

  const needsIncome =
    m.pathway.waivers.some((w) => w.max_income_lakh !== null) ||
    m.scholarships.some((s) => s.scholarship.rules.max_income_lakh !== null);
  if (needsIncome) {
    docs.push(
      t(
        "Naya aay pramaan patra (1 April ke baad ka, Tehsildar/SDO se; kai IIT/NIT dono maata-pita ki aay maangte hain).",
        "नया आय प्रमाणपत्र (1 अप्रैल के बाद का, तहसीलदार/SDO से; कई IIT/NIT दोनों माता-पिता की आय माँगते हैं)।",
        "Fresh income certificate (issued on or after 1 April by Tehsildar/SDO; many IITs/NITs ask for both parents' income).",
      ),
    );
  }

  if (m.scholarships.some((s) => s.scholarship.needs_otr)) {
    docs.push(
      t(
        "NSP par 14-digit OTR number aur Aadhaar se juda (DBT/NPCI) bank account.",
        "NSP पर 14 अंकों का OTR नंबर और आधार से जुड़ा (DBT/NPCI) बैंक खाता।",
        "14-digit NSP OTR number and an Aadhaar-seeded (DBT/NPCI) bank account.",
      ),
    );
  }

  if (m.scholarships.some((s) => s.scholarship.state !== "national")) {
    docs.push(
      t(
        "Rajya ka nivaas (domicile) pramaan patra.",
        "राज्य का निवास (डोमिसाइल) प्रमाणपत्र।",
        "State domicile (residence) certificate.",
      ),
    );
  }

  const needsCategory =
    (profile.category !== null && profile.category !== "general") ||
    m.scholarships.some((s) => s.scholarship.rules.categories.length > 0) ||
    m.pathway.waivers.some((w) => w.categories.length > 0);
  if (needsCategory) {
    docs.push(
      t(
        "Jaati ya EWS pramaan patra (OBC-NCL aur EWS naye saal ka ho).",
        "जाति या EWS प्रमाणपत्र (OBC-NCL और EWS नए वित्तीय वर्ष का हो)।",
        "Caste or EWS certificate (OBC-NCL and EWS certificates should be current).",
      ),
    );
  }

  if (returning) {
    docs.push(
      t(
        "Purani marksheet, school chhodne ka certificate (TC) aur agar maanga jaaye to gap affidavit.",
        "पुरानी मार्कशीट, स्कूल छोड़ने का प्रमाणपत्र (TC) और अगर माँगा जाए तो गैप शपथपत्र।",
        "Original old marksheet, transfer certificate (TC), and a gap affidavit if the college asks.",
      ),
    );
  }

  docs.push(
    t(
      "Aadhaar, passport-size photo aur chalu mobile number / email (form ka OTP usi par aayega).",
      "आधार, पासपोर्ट फ़ोटो और चालू मोबाइल नंबर / ईमेल (फ़ॉर्म का OTP इसी पर आएगा)।",
      "Aadhaar, passport-size photos, and an active phone number / email for OTPs.",
    ),
  );
  return docs;
}

/** Suggests a steady backup alongside an ambitious path. */
export function backupPairing(m: PathwayMatch, others: PathwayMatch[]): PathwayMatch | null {
  if (m.pathway.tier !== "ambitious") return null;
  return (
    others.find((o) => o.pathway.tier === "steady" && o.pathway.bucket === m.pathway.bucket && o.pathway.id !== m.pathway.id) ??
    others.find((o) => o.pathway.tier === "steady" && o.pathway.id !== m.pathway.id) ??
    null
  );
}

/** Short deterministic spoken reminder for deadlines closing within 14 days. */
export function closingSoonNote(matches: PathwayMatch[], today: string, lang: "hi" | "en", alreadySaid: string): string {
  const seen = new Set<string>();
  const alerts: DeadlineAlert[] = [];
  for (const m of matches) {
    for (const a of closingSoonAlerts(m, today)) {
      if (seen.has(a.id)) continue;
      seen.add(a.id);
      alerts.push(a);
    }
  }
  alerts.sort((a, b) => a.daysLeft - b.daysLeft);
  const fmt = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
  const fresh = alerts.filter((a) => {
    const nice = fmt.format(new Date(`${a.date}T00:00:00Z`));
    return !alreadySaid.includes(a.date) && !alreadySaid.toLowerCase().includes(nice.toLowerCase());
  }).slice(0, 2);
  if (fresh.length === 0) return "";
  const lines = fresh.map((a) => {
    const nice = fmt.format(new Date(`${a.date}T00:00:00Z`));
    if (lang === "en") {
      return a.daysLeft === 0
        ? `${a.label.en} closes today.`
        : `${a.label.en} closes on ${nice} (${a.daysLeft} ${a.daysLeft === 1 ? "day" : "days"} left).`;
    }
    return a.daysLeft === 0
      ? `${a.label.hi} की आज आख़िरी तारीख़ है।`
      : `${a.label.hi} की आख़िरी तारीख़ ${nice} है (${a.daysLeft} दिन बचे हैं)।`;
  });
  return lang === "en" ? `Deadline soon: ${lines.join(" ")}` : `जल्दी ध्यान दें: ${lines.join(" ")}`;
}

export const GUIDANCE = {
  closing_soon: t(
    "Aakhri tareekh kareeb: {l} ({d} din bache hain)",
    "आख़िरी तारीख़ क़रीब: {l} ({d} दिन बचे हैं)",
    "Closing soon: {l} ({d} days left)",
  ),
  closing_today: t(
    "Aaj aakhri tareekh: {l}",
    "आज आख़िरी तारीख़: {l}",
    "Closes today: {l}",
  ),
  older_cycle: t(
    "Is card ke ank {y} ke hain — apply karne se pehle naye saal ki fees aur tareekh portal par zaroor mila lein.",
    "इस कार्ड के आँकड़े {y} के हैं — आवेदन से पहले नए साल की फ़ीस और तारीख़ पोर्टल पर ज़रूर मिला लें।",
    "Figures here are from {y} — confirm the latest fee and dates on the official portal before applying.",
  ),
  subsidy_trap: t(
    "Dhyan dein: sarkari scholarship lene se PM-Vidyalaxmi ya CSIS loan ki byaaj chhoot khatam ho sakti hai. Pehle Money Plan mein dono ki tulna karein.",
    "ध्यान दें: सरकारी छात्रवृत्ति लेने से PM-Vidyalaxmi या CSIS लोन की ब्याज छूट ख़त्म हो सकती है। पहले मनी प्लान में दोनों की तुलना करें।",
    "Watch out: taking a government scholarship can cancel PM-Vidyalaxmi or CSIS loan interest subsidy. Compare both in Money Plan first.",
  ),
  docs_h: t("Form se pehle kaagaz ready rakhein", "फ़ॉर्म से पहले ये काग़ज़ तैयार रखें", "Documents to keep ready before applying"),
  backup_h: t("Saath mein aasaan backup form", "साथ में आसान बैकअप फ़ॉर्म", "Keep an easier backup form beside this"),
  backup_note: t(
    "Kadi takkar wali exam ke saath iska form bhi dhyan mein rakhein: {n} ({e}).",
    "कड़ी टक्कर वाली परीक्षा के साथ इसका फ़ॉर्म भी ध्यान में रखें: {n} ({e})।",
    "Alongside a tough entrance exam, keep this option in view too: {n} ({e}).",
  ),
  avoid_trap: t(
    "Kisi agent ya coaching ko pakki seat ke liye paisa na dein. Sirf official portal par hi form aur fees bharein.",
    "किसी एजेंट या कोचिंग को पक्की सीट के लिए पैसा न दें। केवल आधिकारिक पोर्टल पर ही फ़ॉर्म और फ़ीस भरें।",
    "Never pay an agent or coaching centre for a 'guaranteed seat'. Pay fees and submit forms only on the official portal.",
  ),
} satisfies Record<string, Tri>;
