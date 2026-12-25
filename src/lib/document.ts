import type { Bucket, DocFacts, StudentProfile } from "./types.ts";
import { EMPTY_PROFILE } from "./types.ts";
import { normaliseDigits } from "./grounding.ts";

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const num = (v: unknown) => {
  const n = typeof v === "string" ? Number(v.replace(/[^\d.]/g, "") || NaN) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;
};
const list = (v: unknown) => (Array.isArray(v) ? v : []);

/** Turns Document AI output into typed facts. Missing values stay null. */
export function toDocFacts(raw: Record<string, unknown>): DocFacts {
  const kind = raw.document_type === "marksheet" || raw.document_type === "brochure" ? raw.document_type : "other";
  const subjects = list(raw.subjects).flatMap((s: Record<string, unknown>) => {
    const name = str(s?.name, 100);
    return name ? [{ name, obtained: num(s.marks_obtained), max: num(s.max_marks) }] : [];
  }).slice(0, 20);

  // Printed percentage first; otherwise work it out only from a complete table.
  let percent = num(raw.overall_percent);
  if (percent === null && subjects.length >= 3 && subjects.every((s) => s.obtained !== null && s.max)) {
    const got = subjects.reduce((n, s) => n + (s.obtained ?? 0), 0);
    const max = subjects.reduce((n, s) => n + (s.max ?? 0), 0);
    percent = Math.round((got / max) * 1000) / 10;
  }
  if (percent !== null && percent > 100) percent = null;

  const level = String(raw.class_level ?? "");
  return {
    kind,
    class_level: level === "10" || level === "12" ? level : null,
    board: str(raw.board, 200),
    year: str(raw.year, 40),
    percent: kind === "marksheet" ? percent : null,
    subjects,
    institution: str(raw.institution_name, 200),
    courses: list(raw.courses).flatMap((c: Record<string, unknown>) => {
      const name = str(c?.name, 200);
      return name ? [{ name, duration: str(c.duration, 100), fee: str(c.fee, 200), eligibility: str(c.eligibility, 400) }] : [];
    }).slice(0, 12),
    exams: list(raw.entrance_exams).flatMap((e) => str(e, 100) ?? []).slice(0, 10),
    last_date: str(raw.last_date, 60),
  };
}

/** "2004", "March 2004" and "2003-04" all give 2004. */
export function yearOf(text: string | null, thisYear = new Date().getFullYear()): number | null {
  const m = normaliseDigits(text ?? "").match(/(?<!\d)(19[5-9]\d|20\d\d)(?:\s*[-/\u2013]\s*(\d{4}|\d{2})(?!\d))?/);
  if (!m) return null;
  const start = Number(m[1]);
  const end = m[2] ? (m[2].length === 4 ? Number(m[2]) : Math.floor(start / 100) * 100 + Number(m[2])) : start;
  const year = end === start + 1 || end === start ? end : m[2] === "00" && start % 100 === 99 ? start + 1 : start;
  return year <= thisYear + 1 ? year : null;
}

const COURSE_BUCKETS: [Bucket, RegExp][] = [
  ["agriculture", /agri|dairy|horticult|food tech/i],
  ["health", /nurs|paramedic|radiolog|laborator|physiother|optomet/i],
  ["law_defence", /\blaw\b|ll\.?b/i],
  ["design_tech", /design|comput|data|b\.?\s?tech|engineer|diploma|bca/i],
  ["business", /commerce|b\.?\s?com|bba|management|account/i],
  ["skill", /hotel|hospitality|vocational|b\.?\s?ed|b\.?\s?voc/i],
  ["science", /b\.?\s?sc|physics|chemistry|mathemat/i],
];

export function profileFromDoc(d: DocFacts): StudentProfile {
  const profile: StudentProfile = { ...EMPTY_PROFILE, class_level: d.class_level, percent: d.percent };
  // Without this, a marksheet from 2004 would be advised like this year's.
  if (d.kind === "marksheet") profile.pass_year = yearOf(d.year);
  const has = (re: RegExp) => d.subjects.some((s) => re.test(s.name));
  if (d.class_level === "12") {
    const bio = has(/biolog|जीव/i);
    const maths = has(/math|गणित/i);
    if (has(/physics|भौतिक/i)) profile.stream = bio && maths ? "pcmb" : bio ? "pcb" : maths ? "pcm" : null;
    else if (has(/account|business|लेखा/i)) profile.stream = "commerce";
    else if (has(/history|political|sociolog|geograph|इतिहास|राजनीति/i)) profile.stream = "arts";
  }
  if (d.kind === "brochure") {
    profile.class_level = "12";
    // One field per course, so "B.Sc. Nursing" counts as health and not also as pure science.
    const needs = d.courses.map((c) => c.eligibility ?? "");
    if (needs.length > 0 && needs.every((n) => /biolog|\bPCB\b/i.test(n))) profile.stream = "pcb";
    else if (needs.length > 0 && needs.every((n) => /physics/i.test(n) && /math/i.test(n))) profile.stream = "pcm";
    profile.interests = [...new Set(d.courses.flatMap((c) => COURSE_BUCKETS.find(([, re]) => re.test(c.name))?.[0] ?? []))];
  }
  return profile;
}
