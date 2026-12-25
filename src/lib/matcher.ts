import type {
  CycleStatus, MatchedScholarship, MatchReason, PathwayMatch, PathwayRecord, ScholarshipRecord, StudentProfile,
} from "./types.ts";

/** Pure functions: the data and today's date come in as arguments. */

const MAX_RESULTS = 4;
const MAX_PER_BUCKET = 2;
/** A field the family named gets more room, but never the whole list. */
const MAX_IF_INTERESTED = 3;

export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

export function cycleStatus(p: PathwayRecord, today: string): CycleStatus {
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

export function matchPathways(
  s: StudentProfile, pathways: PathwayRecord[], scholarships: ScholarshipRecord[], today: string,
): PathwayMatch[] {
  const scored: PathwayMatch[] = [];

  for (const p of pathways) {
    const isTen = s.class_level === "10";
    const later = isTen && p.entry_level === "after_12";
    if (p.female_only && s.gender === "male") continue;
    if (!streamFits(p, s)) continue;

    const min = minimumMarks(p, s);
    // Only Class 12 marks can rule out a Class 12 entry requirement.
    if (s.class_level === "12" && min !== null && s.percent !== null && s.percent < min) continue;

    const reasons: MatchReason[] = [];
    let score = 0;
    if (s.interests.includes(p.bucket)) { score += 5; reasons.push("interest"); }
    if (s.stream !== null && p.streams.length > 0) { score += 2; reasons.push("stream"); }
    if (p.streams.length === 0 && p.entry_level === "after_12") {
      if (s.stream === "arts" || s.stream === "commerce") score += 2;
      reasons.push("any_stream");
    }
    if (s.class_level === "12" && min !== null && s.percent !== null) { score += 1; reasons.push("marks"); }
    if (p.fee_level === "free" || p.fee_level === "low") {
      score += s.low_budget ? 3 : 1;
      reasons.push("low_cost");
    } else if (p.fee_level === "high" && s.low_budget) {
      score -= 3;
    }
    if (s.state && s.state !== "other" && p.institutes.some((i) => i.state === s.state)) {
      score += 1; reasons.push("near_home");
    }
    if (isTen && p.entry_level === "after_10") {
      // Learning a trade or a diploma means starting now, not after Class 12.
      const practical = s.interests.includes("skill") || s.interests.includes("design_tech");
      score += practical ? 6 : 3;
    }
    if (p.distance && !s.low_budget) score -= 2;
    if (s.class_level === "12" && p.entry_level === "after_10") score -= 2;

    const cycle = cycleStatus(p, today);
    if (cycle === "open" && !later) { score += 1; reasons.push("apply_open"); }

    if (cycle === "exam_ahead") score += 1;

    scored.push({
      pathway: p, score, reasons, later, cycle,
      scholarships: matchScholarships(p, s, scholarships, today),
    });
  }

  scored.sort((a, b) => b.score - a.score || a.pathway.id.localeCompare(b.pathway.id));

  // Keep the list varied: the point is to show more than one door.
  const perBucket = new Map<string, number>();
  const picked: PathwayMatch[] = [];
  for (const m of scored) {
    const n = perBucket.get(m.pathway.bucket) ?? 0;
    if (n >= (s.interests.includes(m.pathway.bucket) ? MAX_IF_INTERESTED : MAX_PER_BUCKET)) continue;
    perBucket.set(m.pathway.bucket, n + 1);
    picked.push(m);
    if (picked.length === MAX_RESULTS) break;
  }
  return picked;
}
