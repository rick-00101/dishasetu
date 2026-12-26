export type UiLang = "hl" | "hi" | "en";

/** Same sentence in Hinglish (Latin), Hindi (Devanagari) and English. */
export type Tri = Record<UiLang, string>;

export const BUCKETS = ["science", "design_tech", "health", "agriculture", "law_defence", "business", "modern", "skill"] as const;
export type Bucket = (typeof BUCKETS)[number];

export const STREAMS = ["pcm", "pcb", "pcmb", "commerce", "arts"] as const;
export type Stream = (typeof STREAMS)[number];

export const STATES = [
  "haryana", "punjab", "himachal", "delhi", "up", "rajasthan", "bihar", "mp", "other",
] as const;
export type StateCode = (typeof STATES)[number];

export const CATEGORIES = ["general", "ews", "obc", "sc", "st"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Everyday things a child enjoys, picked by tapping. Never filled in by a model. */
export const LIKE_KEYS = ["fixing", "computers", "why", "caring", "farm", "drawing", "numbers", "teaching", "justice", "uniform", "video", "hosting"] as const;
export type LikeKey = (typeof LIKE_KEYS)[number];
/** Low cost has its own field, `low_budget`. */
export const MATTER_KEYS = ["earn_soon", "big_goal", "near_home"] as const;
export type MatterKey = (typeof MATTER_KEYS)[number];

/** `null` always means "the family has not told us", never a guess. */
export interface StudentProfile {
  class_level: "10" | "12" | null;
  stream: Stream | null;
  percent: number | null;
  /** Year Class 10 or 12 was passed. Decides which age and gap rules apply. */
  pass_year: number | null;
  age: number | null;
  state: StateCode | null;
  annual_income_lakh: number | null;
  category: Category | null;
  gender: "female" | "male" | null;
  interests: Bucket[];
  likes: LikeKey[];
  matters: MatterKey[];
  low_budget: boolean;
}

export const EMPTY_PROFILE: StudentProfile = {
  class_level: null,
  stream: null,
  percent: null,
  pass_year: null,
  age: null,
  state: null,
  annual_income_lakh: null,
  category: null,
  gender: null,
  interests: [],
  likes: [],
  matters: [],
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

/** ambitious: national exam, strong competition. steady: easier to enter. */
export const TIERS = ["ambitious", "steady"] as const;
export type Tier = (typeof TIERS)[number];

export interface EntryRule {
  /** "none" and "limit" are stated officially; "unknown" means we could not confirm. */
  age: "none" | "limit" | "unknown";
  min_age: number | null;
  max_age: number | null;
  max_age_sc_st: number | null;
  /** Most years allowed between passing school and the next intake. */
  max_gap: number | null;
}

export interface PathwayRecord extends Verification {
  id: string;
  bucket: Bucket;
  /** Other interests this path also serves. */
  also: Bucket[];
  name: Tri;
  tier: Tier;
  entry_level: "after_10" | "after_12";
  /** Pointless for someone who already has Class 12. */
  for_class_10_only: boolean;
  entry_rule: EntryRule;
  duration: Tri;
  /** The step after this path. */
  next: Tri;
  /** Streams accepted; empty means any stream. */
  streams: Stream[];
  min_percent: number | null;
  /** Relaxed minimum for SC/ST, when the official source states one. */
  min_percent_sc_st: number | null;
  female_only: boolean;
  /** The official notice we checked covers men only. */
  male_only: boolean;
  exam: {
    code: string;
    /** Official exam date, or null when not announced or not confirmed. */
    date: string | null;
    /** No intake or form: it can be started today. */
    any_time: boolean;
    apply_from: string | null;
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
  /** Course cost in rupees for the money plan. `total` is null when no official figure exists. */
  money: {
    total: number | null;
    years: number;
    covers: "tuition" | "tuition_hostel" | "tuition_hostel_food" | "everything";
    /** The figure covers only the first part of the course. */
    partial: boolean;
  };
  waivers: { categories: Category[]; max_income_lakh: number | null; percent: number }[];
  future: Tri;
  /** Official odds, stated plainly, where we have the numbers. */
  reality: Tri | null;
  /** One national exam with far more candidates than seats, so marks matter for ranking. */
  long_odds_exam: boolean;
  coaching: CoachingKey;
  portal: { label: string; url: string };
}

export type CoachingKey = "sathee" | "ncert" | "ncert10" | "aptitude" | "design" | "none_needed" | "maths";

export interface ScholarshipRecord extends Verification {
  id: string;
  kind: "grant" | "loan";
  /** Rupees a year, only when the official amount is fixed. */
  per_year: number | null;
  for_years: number | null;
  name: Tri;
  state: StateCode | "national";
  rules: {
    min_percent: number | null;
    max_income_lakh: number | null;
    max_age: number | null;
    max_gap: number | null;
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

export interface LoanRecord extends Verification {
  id: string;
  name: Tri;
  state: StateCode | "national";
  categories: Category[];
  max_income_lakh: number | null;
  max_age: number | null;
  max_loan: number | null;
  /** Yearly interest in percent, only when officially fixed. */
  rate: number | null;
  /** Government help with interest while studying. */
  interest_help: "full" | "three" | null;
  offer: Tri;
  condition: Tri;
  portal: { label: string; url: string };
}

export type MatchReason =
  | "stream" | "marks" | "interest" | "low_cost" | "near_home" | "any_stream" | "apply_open" | "liked" | "short";

export interface MatchedScholarship {
  scholarship: ScholarshipRecord;
  /** "likely" when every rule we know is met, "check" when something is unknown. */
  fit: "likely" | "check";
}

export type CycleStatus = "any_time" | "opening" | "open" | "closed" | "exam_ahead" | "unannounced";

export interface PathwayMatch {
  pathway: PathwayRecord;
  score: number;
  reasons: MatchReason[];
  /** True when a Class 10 student can only use this after Class 12. */
  later: boolean;
  /** Age rule unconfirmed for someone who left school years ago. */
  check_age: boolean;
  cycle: CycleStatus;
  scholarships: MatchedScholarship[];
}

/** A goal the family named that their details rule out. Said plainly, never dropped in silence. */
export interface BlockedGoal { name: Tri; why: "stream" | "marks" | "age"; streams: Stream[]; min_percent: number | null }

export interface CounselorResponse {
  /** True when too little is known. No paths come with it, only questions. */
  ask: boolean;
  /** True when nothing about the child is known, so the paths are only general. */
  general: boolean;
  /** Fixed sentences the family must hear first, such as a goal their subjects do not allow. */
  notes: Tri[];
  profile: StudentProfile;
  /** "crisis" comes with no paths at all: only people and helplines. */
  care: "none" | "low" | "crisis";
  care_about: "self" | "other";
  /** Years since school when that changes the advice, otherwise null. */
  years_since_school: number | null;
  /** Ambitious paths first, then steady ones, best first within each. */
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
