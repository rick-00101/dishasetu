import { intakeYear, likelyAge } from "./matcher.ts";
import type { LoanRecord, PathwayRecord, ScholarshipRecord, StudentProfile } from "./types.ts";

/**
 * All arithmetic for the money plan. It runs in the browser: family finances
 * are never sent to a server, and no figure here comes from a model.
 */

export interface FamilyMoney {
  /** Total course fee in rupees. */
  fee: number;
  /** Rent, food and travel per month. */
  living: number;
  /** One-time costs such as a laptop, books or a deposit. */
  setup: number;
  saved: number;
  monthly: number;
  /** Family income per month, only used to judge whether an EMI is heavy. */
  income: number;
  /** Percent of the fee waived. */
  waiver: number;
  /** Scholarships the family chooses to count, in rupees over the course. */
  grants: number;
  rate: number;
  repayYears: number;
}

export interface MoneyPlan {
  cost: number;
  waived: number;
  grants: number;
  family: number;
  gap: number;
  months: number;
  /** Extra saving each month that would avoid a loan. */
  extraMonthly: number;
  emi: number;
  /** EMI if the government pays the interest while studying. */
  emiWithHelp: number;
  totalRepaid: number;
  verdict: "covered" | "small" | "loan" | "heavy";
}

/** Below this, extra saving or a payment plan is wiser than a loan. */
const SMALL_GAP = 25_000;
/** Our own caution line, not an official rule. */
const HEAVY_SHARE = 0.3;

export function emi(principal: number, yearlyRate: number, years: number): number {
  const n = Math.round(years * 12);
  if (principal <= 0 || n <= 0) return 0;
  const r = yearlyRate / 1200;
  return r === 0 ? principal / n : (principal * r) / (1 - (1 + r) ** -n);
}

/**
 * Simple interest while studying plus one year. The loan is paid out year by
 * year, so on average each rupee is borrowed for half the course.
 */
export function studyInterest(principal: number, yearlyRate: number, years: number): number {
  return principal * (yearlyRate / 100) * (years / 2 + 1);
}

export function buildPlan(m: FamilyMoney, years: number, monthsToStart: number): MoneyPlan {
  const months = Math.max(1, Math.round(monthsToStart + years * 12));
  const waived = Math.min(m.fee, (m.fee * m.waiver) / 100);
  const cost = m.fee + m.living * 12 * years + m.setup;
  const grants = Math.min(m.grants, cost - waived);
  const family = Math.min(m.saved + m.monthly * months, cost - waived - grants);
  const gap = Math.max(0, Math.round(cost - waived - grants - family));
  const owed = gap + studyInterest(gap, m.rate, years);
  const monthly = emi(owed, m.rate, m.repayYears);
  const verdict = gap === 0 ? "covered" : gap <= SMALL_GAP ? "small" : m.income > 0 && monthly > m.income * HEAVY_SHARE ? "heavy" : "loan";
  return {
    cost, waived, grants, family, gap, months,
    extraMonthly: Math.ceil(gap / months / 10) * 10,
    emi: Math.round(monthly),
    emiWithHelp: Math.round(emi(gap, m.rate, m.repayYears)),
    totalRepaid: Math.round(monthly * m.repayYears * 12),
    verdict,
  };
}

/** The best waiver the family clearly meets. Unknown income or category earns none. */
export function waiverPercent(p: PathwayRecord, s: StudentProfile): number {
  return p.waivers.reduce((best, w) => {
    const categoryOk = w.categories.length === 0 || (s.category !== null && w.categories.includes(s.category));
    const incomeOk = w.max_income_lakh === null || (s.annual_income_lakh !== null && s.annual_income_lakh <= w.max_income_lakh);
    return categoryOk && incomeOk ? Math.max(best, w.percent) : best;
  }, 0);
}

/** Months until classes begin, taken as July of the intake year. */
export function monthsToStart(p: PathwayRecord, s: StudentProfile, today: string): number {
  const [y, m] = today.split("-").map(Number);
  const wait = (intakeYear(today) - y) * 12 + (7 - m);
  return Math.max(0, wait) + (s.class_level === "10" && p.entry_level === "after_12" ? 24 : 0);
}

export function grantTotal(s: ScholarshipRecord, years: number): number {
  return s.per_year === null ? 0 : s.per_year * Math.min(s.for_years ?? years, years);
}

/** Loans worth asking about. Limits that clearly rule the family out are applied. */
export function matchLoans(s: StudentProfile, loans: LoanRecord[], today: string): LoanRecord[] {
  const age = likelyAge(s, today);
  return loans.filter((l) =>
    (l.state === "national" || l.state === s.state) &&
    (l.categories.length === 0 || (s.category !== null && l.categories.includes(s.category))) &&
    (l.max_income_lakh === null || s.annual_income_lakh === null || s.annual_income_lakh <= l.max_income_lakh) &&
    (l.max_age === null || age === null || age <= l.max_age),
  ).sort((a, b) => Number(b.state !== "national") - Number(a.state !== "national"));
}

export const rupees = (n: number) => `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(n))}`;
