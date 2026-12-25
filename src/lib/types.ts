export type UiLang = "hl" | "hi" | "en";

/** Same sentence in Hinglish (Latin), Hindi (Devanagari) and English. */
export type Tri = Record<UiLang, string>;

export const BUCKETS = ["science", "design_tech", "health", "agriculture", "law_defence", "skill"] as const;
export type Bucket = (typeof BUCKETS)[number];

export const STREAMS = ["pcm", "pcb", "pcmb", "commerce", "arts"] as const;
export type Stream = (typeof STREAMS)[number];

export const STATES = [
  "haryana", "punjab", "himachal", "delhi", "up", "rajasthan", "bihar", "mp", "other",
] as const;
export type StateCode = (typeof STATES)[number];

export const CATEGORIES = ["general", "ews", "obc", "sc", "st"] as const;
export type Category = (typeof CATEGORIES)[number];

/** `null` always means "the family has not told us", never a guess. */
export interface StudentProfile {
  class_level: "10" | "12" | null;
  stream: Stream | null;
  percent: number | null;
  state: StateCode | null;
  annual_income_lakh: number | null;
  category: Category | null;
  gender: "female" | "male" | null;
  interests: Bucket[];
  low_budget: boolean;
}

export const EMPTY_PROFILE: StudentProfile = {
  class_level: null,
  stream: null,
  percent: null,
  state: null,
  annual_income_lakh: null,
  category: null,
  gender: null,
  interests: [],
  low_budget: false,
};

export interface Verification {
  /** Official pages the facts were taken from. */
  source_urls: string[];
  /** Date we last checked, YYYY-MM-DD. */
  verified_on: string;
  /** Cycle the figures belong to. Older cycles are shown as such. */
  academic_year: string;
}

export interface PathwayRecord extends Verification {
  id: string;
  bucket: Bucket;
  name: Tri;
  entry_level: "after_10" | "after_12";
  /** Streams accepted; empty means any stream. */
  streams: Stream[];
  min_percent: number | null;
  /** Relaxed minimum for SC/ST, when the official source states one. */
  min_percent_sc_st: number | null;
  female_only: boolean;
  exam: {
    code: string;
    /** Official exam date, or null when not announced or not confirmed. */
    date: string | null;
    apply_by: string | null;
  };
  institutes: { name: string; place: string; state: StateCode }[];
  todo: Tri;
  cost: Tri;
  /** Study from home; suggested first only when money is tight. */
  distance: boolean;
  /** Place names, any one of which must be said with the figures in `cost`. */
  fee_only_at: string[];
  fee_level: "free" | "low" | "medium" | "high" | null;
  future: Tri;
  coaching: CoachingKey;
  portal: { label: string; url: string };
}

export type CoachingKey = "ncert" | "ncert10" | "aptitude" | "design" | "none_needed" | "maths";

export interface ScholarshipRecord extends Verification {
  id: string;
  name: Tri;
  state: StateCode | "national";
  rules: {
    min_percent: number | null;
    max_income_lakh: number | null;
    female_only: boolean;
    categories: Category[];
    /** Limit to these pathways; empty means not limited. */
    pathway_ids: string[];
    exclude_pathway_ids: string[];
    /** A rule we cannot test, such as a board percentile or an age limit. */
    needs_check: boolean;
  };
  benefit: Tri;
  condition: Tri;
  apply_by: string | null;
  needs_otr: boolean;
  portal: { label: string; url: string };
}

export type MatchReason =
  | "stream" | "marks" | "interest" | "low_cost" | "near_home" | "any_stream" | "apply_open";

export interface MatchedScholarship {
  scholarship: ScholarshipRecord;
  /** "likely" when every rule we know is met, "check" when something is unknown. */
  fit: "likely" | "check";
}

export type CycleStatus = "open" | "closed" | "exam_ahead" | "unannounced";

export interface PathwayMatch {
  pathway: PathwayRecord;
  score: number;
  reasons: MatchReason[];
  /** True when a Class 10 student can only use this after Class 12. */
  later: boolean;
  cycle: CycleStatus;
  scholarships: MatchedScholarship[];
}

export interface CounselorResponse {
  profile: StudentProfile;
  matches: PathwayMatch[];
  summary: string;
  spoken_script: string;
  spoken_lang: "hi-IN" | "en-IN";
  /** "template" when the model was unavailable or failed the grounding check. */
  source: "model" | "template";
}

export interface DocFacts {
  kind: "marksheet" | "brochure" | "other";
  class_level: "10" | "12" | null;
  board: string | null;
  year: string | null;
  percent: number | null;
  subjects: { name: string; obtained: number | null; max: number | null }[];
  institution: string | null;
  courses: { name: string; duration: string | null; fee: string | null; eligibility: string | null }[];
  exams: string[];
  last_date: string | null;
}

export interface FamilyRoadmap {
  matches: PathwayMatch[];
  profile: StudentProfile;
}
