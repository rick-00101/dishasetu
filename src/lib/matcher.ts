import { likedPaths } from "./intake.ts";
import { TIERS } from "./types.ts";
import type {
  BlockedGoal, CycleStatus, MatchedScholarship, MatchReason, PathwayMatch, PathwayRecord, ScholarshipRecord, StudentProfile,
} from "./types.ts";

/** Pure functions: the data and today's date come in as arguments. */

const MAX_PER_TIER = 4;
const MAX_PER_BUCKET = 2;
/** A field the family named gets more room, but never the whole list. */
const MAX_IF_INTERESTED = 3;
/** So that four courses from one university never fill a list. */
const MAX_PER_PROVIDER = 2;

export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

/** After this many years, someone is a returning learner rather than a school leaver. */
const RETURNING_AFTER = 4;

/** Courses mostly start mid-year, so from July we are looking at next year's intake. */
export function intakeYear(today: string): number {
  const [year, month] = today.split("-").map(Number);
  return month >= 7 ? year + 1 : year;
}

/** For display: plain calendar years, unlike the intake gap below. */
export function yearsAgo(year: number, today: string): number {
  return Number(today.slice(0, 4)) - year;
}

export function yearsSinceSchool(s: StudentProfile, today: string): number | null {
  return s.pass_year === null ? null : Math.max(0, intakeYear(today) - s.pass_year);
}

/** Stated age, or the usual school-leaving age plus the years since. */
export function likelyAge(s: StudentProfile, today: string): number | null {
  if (s.age !== null) return s.age;
  const gap = yearsSinceSchool(s, today);
  return gap === null ? null : (s.class_level === "10" ? 16 : 18) + gap;
}

export function isReturning(s: StudentProfile, today: string): boolean {
  const gap = yearsSinceSchool(s, today);
  const age = likelyAge(s, today);
  return (gap !== null && gap >= RETURNING_AFTER) || (age !== null && age >= 24);
}

/** An estimated age can be a year out, so only a clear miss rules a path out. */
function tooOld(limit: number | null, s: StudentProfile, today: string): boolean {
  const age = likelyAge(s, today);
  return limit !== null && age !== null && age > limit + (s.age === null ? 1 : 0);
}

function entryAllowed(p: PathwayRecord, s: StudentProfile, today: string): boolean {
  const r = p.entry_rule;
  const reserved = s.category === "sc" || s.category === "st";
  if (tooOld(reserved ? (r.max_age_sc_st ?? r.max_age) : r.max_age, s, today)) return false;
  const gap = yearsSinceSchool(s, today);
  return r.max_gap === null || gap === null || gap <= r.max_gap;
}

export function cycleStatus(p: PathwayRecord, today: string): CycleStatus {
  if (p.exam.any_time) return "any_time";
  if (p.exam.apply_from && p.exam.apply_from > today) return "opening";
  if (p.exam.apply_by) return p.exam.apply_by >= today ? "open" : "closed";
  if (p.exam.date) return p.exam.date >= today ? "exam_ahead" : "closed";
  return "unannounced";
}

function streamFits(p: PathwayRecord, s: StudentProfile): boolean {
  if (p.streams.length === 0 || s.stream === null) return true;
  if (p.streams.includes(s.stream)) return true;
  return s.stream === "pcmb" && (p.streams.includes("pcm") || p.streams.includes("pcb"));
}

function minimumMarks(p: PathwayRecord, s: StudentProfile): number | null {
  const reserved = s.category === "sc" || s.category === "st";
  return reserved ? (p.min_percent_sc_st ?? p.min_percent) : p.min_percent;
}

export function matchScholarships(
  p: PathwayRecord, s: StudentProfile, all: ScholarshipRecord[], today: string,
): MatchedScholarship[] {
  const out: MatchedScholarship[] = [];
  for (const sch of all) {
    const r = sch.rules;
    if (r.pathway_ids.length > 0 && !r.pathway_ids.includes(p.id)) continue;
    if (r.exclude_pathway_ids.includes(p.id)) continue;
    // State schemes are only offered once the family has told us their state.
    if (sch.state !== "national" && sch.state !== s.state) continue;
    if (tooOld(r.max_age, s, today)) continue;
    const gap = yearsSinceSchool(s, today);
    if (r.max_gap !== null && gap !== null && gap > r.max_gap) continue;
    if (r.female_only && s.gender === "male") continue;
    if (r.categories.length > 0 && s.category && !r.categories.includes(s.category)) continue;
    if (r.max_income_lakh !== null && s.annual_income_lakh !== null && s.annual_income_lakh > r.max_income_lakh) continue;
    // Class 10 marks say nothing about a rule set on Class 12 marks.
    if (r.min_percent !== null && s.percent !== null && s.class_level === "12" && s.percent < r.min_percent) continue;

    const unknown =
      r.needs_check ||
      (r.female_only && s.gender === null) ||
      (r.categories.length > 0 && s.category === null) ||
      (r.max_income_lakh !== null && s.annual_income_lakh === null) ||
      (r.min_percent !== null && (s.percent === null || s.class_level !== "12"));
    out.push({ scholarship: sch, fit: unknown ? "check" : "likely" });
  }
  const rank = (m: MatchedScholarship) =>
    (m.fit === "likely" ? 0 : 4) +
    (m.scholarship.rules.pathway_ids.length > 0 ? 0 : 1) +
    (m.scholarship.apply_by !== null && m.scholarship.apply_by < today ? 2 : 0);
  return out.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}

/**
 * A family that says NEET did not work out, or asks for something other than
 * MBBS, should not be handed NEET again. The same goes for JEE.
 */
export function ruledOutByFamily(question: string): string[] {
  const no = "(?:nahi|nahin|na ho|fail|clear nahi|did not|didn.t|not clear|couldn.t|without|नहीं|फेल|फ़ेल|बिना)";
  const other = "(?:ke alawa|ke siva|besides|other than|apart from|instead of|के अलावा|के सिवा|की जगह)";
  const says = (exam: string) =>
    new RegExp(`(?:${exam})[^.।?!\\n]{0,25}${no}|${no}[^.।?!\\n]{0,25}(?:${exam})|(?:${exam})\\s*${other}|${other}\\s*(?:${exam})`, "i").test(question);
  const out: string[] = [];
  if (says("NEET|MBBS|नीट|एमबीबीएस")) out.push("neet-mbbs");
  if (says("JEE|\\bIITs?\\b|जेईई|आईआईटी")) out.push("jee-engineering");
  return out;
}

/** A goal the family names comes first. We state the odds; we do not talk them down. */
export function namedGoals(question: string): string[] {
  const out: string[] = [];
  if (/\bdoctors?\b|\bMBBS\b|\bNEET\b|डॉक्टर|डाक्टर|एमबीबीएस|नीट/i.test(question)) out.push("neet-mbbs");
  if (/\bengineer(?:ing)?\b|\bJEE\b|\bIITs?\b|\bNITs?\b|\bB\.?\s?Tech\b|इंजीनियर|जेईई|आईआईटी/i.test(question)) out.push("jee-engineering");
  // A child who watches YouTube all day is a worry, not a goal, so intent is required.
  const creator = /youtuber|vlogger|influencer|content creator|यूट्यूबर|व्लॉगर|इन्फ्लुएंसर|इंफ्लुएंसर|कंटेंट क्रिएटर/i;
  const site = "(?:youtube|instagram|social media|reels?|यूट्यूब|इंस्टाग्राम|सोशल मीडिया|रील्स?)";
  const aim = "(?:career|earn|income|job|kama|channel|naukri|kaam karna|करियर|कमा|चैनल|नौकरी|काम करना)";
  const platform = new RegExp(`${site}[^.।?!\\n]{0,40}${aim}|${aim}[^.।?!\\n]{0,40}${site}`, "i");
  if (creator.test(question) || platform.test(question)) out.push("creator-side");
  if (/\b(?:animation|VFX|gaming|game (?:design|develop\w*|bana\w*))\b|एनिमेशन|गेमिंग|गेम बना/i.test(question)) out.push("iict-avgc");
  if (/cyber|ethical hack|साइबर|हैकिंग/i.test(question)) out.push("nfsu-cyber");
  if (/\bdrone|ड्रोन/i.test(question)) out.push("drone-pilot");
  const no = ruledOutByFamily(question);
  return out.filter((id) => !no.includes(id));
}

/** Named goals that the subjects, marks or age rule out, with the reason. */
export function blockedGoals(s: StudentProfile, pathways: PathwayRecord[], goals: string[], today: string): BlockedGoal[] {
  return pathways.filter((p) => goals.includes(p.id)).flatMap((p): BlockedGoal[] => {
    const min = minimumMarks(p, s);
    const why = !streamFits(p, s) ? "stream" : !entryAllowed(p, s, today) ? "age"
      : s.class_level === "12" && min !== null && s.percent !== null && s.percent < min ? "marks" : null;
    return why ? [{ name: p.name, why, streams: p.streams, min_percent: min }] : [];
  });
}

export function matchPathways(
  s: StudentProfile, pathways: PathwayRecord[], scholarships: ScholarshipRecord[], today: string, goals: string[] = [],
): PathwayMatch[] {
  const scored: PathwayMatch[] = [];
  const returning = isReturning(s, today);
  const liked = likedPaths(s.likes);
  /** Nothing about the child is known, so no field deserves to lead. */
  const blind = liked.size === 0 && s.interests.length === 0 && goals.length === 0;

  for (const p of pathways) {
    const isTen = s.class_level === "10";
    const later = isTen && p.entry_level === "after_12";
    if (p.female_only && s.gender === "male") continue;
    if (p.male_only && s.gender === "female") continue;
    if (!streamFits(p, s)) continue;
    if (!entryAllowed(p, s, today)) continue;
    if (p.for_class_10_only && s.class_level === "12") continue;
    // Being a creator is never our idea: only for a child who has shown the interest.
    if (p.id === "creator-side" && !goals.includes(p.id) && !s.interests.includes("modern") && !liked.has(p.id)) continue;

    const min = minimumMarks(p, s);
    // Only Class 12 marks can rule out a Class 12 entry requirement.
    if (s.class_level === "12" && min !== null && s.percent !== null && s.percent < min) continue;

    const reasons: MatchReason[] = [];
    let score = 0;
    const direct = s.interests.includes(p.bucket);
    if (direct || p.also.some((b) => s.interests.includes(b))) { score += direct ? 5 : 4; reasons.push("interest"); }
    const fit = liked.get(p.id);
    if (fit) { score += fit; reasons.push("liked"); }
    // With no interest named, the stream is the best hint: medical leans to health, commerce to business.
    if (blind && ((s.stream === "pcb" && p.bucket === "health") || (s.stream === "commerce" && p.bucket === "business"))) score += 4;
    if (s.stream !== null && p.streams.length > 0) { score += 2; reasons.push("stream"); }
    // Unknown stream after Class 12: do not lead with something they may not be allowed to take.
    if (s.stream === null && s.class_level !== "10" && p.streams.length > 0 && !s.interests.includes(p.bucket)) score -= 3;
    if (p.streams.length === 0 && p.entry_level === "after_12") {
      if (s.stream === "arts" || s.stream === "commerce") score += 2;
      reasons.push("any_stream");
    }
    if (s.class_level === "12" && min !== null && s.percent !== null) { score += 1; reasons.push("marks"); }
    // Exams with long odds: worth raising with strong marks, not worth leading with on weak ones.
    // Without a known interest or stream, high marks alone are no reason to suggest them.
    if (p.long_odds_exam && blind) score -= s.stream === null ? 4 : 0;
    else if (p.long_odds_exam && s.percent !== null) score += s.percent >= 75 ? 2 : s.percent < 60 ? -3 : 0;
    if (goals.includes(p.id)) { score += 12; if (!reasons.includes("interest")) reasons.push("interest"); }
    if (p.fee_level === "free" || p.fee_level === "low") {
      score += s.low_budget ? 3 : 1;
      reasons.push("low_cost");
    } else if (p.fee_level === "high" && s.low_budget) {
      score -= 3;
    }
    if (s.state && s.state !== "other" && p.institutes.some((i) => i.state === s.state)) {
      score += s.matters.includes("near_home") ? 4 : 1; reasons.push("near_home");
    }
    if (s.matters.includes("near_home") && p.distance) score += 4;
    if (s.matters.includes("earn_soon")) {
      if (p.money.years <= 2) { score += 3; reasons.push("short"); } else if (p.money.years >= 4) score -= 2;
    }
    if (s.matters.includes("big_goal") && p.money.years >= 4) score += 2;
    if (isTen && p.entry_level === "after_10") {
      // Learning a trade or a diploma means starting now, not after Class 12.
      const practical = s.interests.includes("skill") || s.interests.includes("design_tech");
      score += practical ? 6 : 3;
    }
    if (returning) {
      // Adults usually study alongside work, and need rules that surely allow them.
      if (p.distance) score += 3;
      if (p.entry_rule.age !== "unknown") score += 3;
    } else if (p.distance && !s.low_budget) {
      score -= 2;
    }
    if (returning && isTen) score += p.for_class_10_only ? 8 : later ? -4 : 2;
    if (s.class_level === "12" && p.entry_level === "after_10") score -= 2;

    const cycle = cycleStatus(p, today);
    if (cycle === "open" && !later) { score += 1; reasons.push("apply_open"); }

    if (cycle === "exam_ahead" || cycle === "opening") score += 2;

    scored.push({
      pathway: p, score, reasons, later, cycle,
      // NIOS exists for people who left school, so it is never held back for this.
      check_age: returning && p.entry_rule.age === "unknown" && !p.for_class_10_only,
      scholarships: matchScholarships(p, s, scholarships, today),
    });
  }

  // Ties keep the order of the data file, which lists broader options first.
  scored.sort((a, b) => b.score - a.score);

  // Two levels, each varied: a high goal needs an easier door beside it.
  return TIERS.flatMap((tier) => {
    const perBucket = new Map<string, number>();
    const perProvider = new Map<string, number>();
    const picked: PathwayMatch[] = [];
    let pool = scored.filter((m) => m.pathway.tier === tier);
    // An adult gets paths known to accept them, if there is a real choice of those.
    const confirmed = pool.filter((m) => !m.check_age || goals.includes(m.pathway.id));
    if (confirmed.length >= 2) pool = confirmed;
    if (liked.size > 0) {
      // Once we know what they enjoy, unrelated paths are noise. One stays as a wider look;
      // an ambitious list with nothing suitable stays empty instead of being padded.
      const suits = (m: PathwayMatch) => m.reasons.includes("liked") || m.reasons.includes("interest");
      const fits = pool.filter(suits);
      const spare = tier === "steady" ? Math.max(1, 3 - fits.length) : fits.length === 1 ? 1 : 0;
      pool = [...fits, ...pool.filter((m) => !suits(m)).slice(0, spare)];
    }
    for (const m of pool) {
      const bucket = m.pathway.bucket;
      const n = perBucket.get(bucket) ?? 0;
      const wanted = s.interests.includes(bucket) || liked.has(m.pathway.id);
      if (n >= (blind && s.stream === null ? 1 : wanted ? MAX_IF_INTERESTED : MAX_PER_BUCKET)) continue;
      const provider = m.pathway.institutes[0].name;
      const same = perProvider.get(provider) ?? 0;
      if (same >= MAX_PER_PROVIDER) continue;
      perProvider.set(provider, same + 1);
      perBucket.set(bucket, n + 1);
      picked.push(m);
      if (picked.length === MAX_PER_TIER) break;
    }
    return picked;
  });
}
