import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPlan, emi, grantTotal, matchLoans, monthsToStart, rupees, studyInterest, waiverPercent, type FamilyMoney } from "../src/lib/money.ts";
import { EMPTY_PROFILE, type LoanRecord, type PathwayRecord, type ScholarshipRecord } from "../src/lib/types.ts";
import { normaliseDigits } from "../src/lib/grounding.ts";

const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")) as T;
const pathways = load<PathwayRecord[]>("pathways.json");
const scholarships = load<ScholarshipRecord[]>("scholarships.json");
const loans = load<LoanRecord[]>("loans.json");
const path = (id: string) => pathways.find((p) => p.id === id)!;
const TODAY = "2026-12-25";
const base: FamilyMoney = { fee: 0, living: 0, setup: 0, saved: 0, monthly: 0, income: 0, waiver: 0, grants: 0, rate: 10, repayYears: 10 };

test("EMI matches the standard formula", () => {
  assert.equal(Math.round(emi(100_000, 12, 1)), 8885);
  assert.equal(Math.round(emi(500_000, 10, 10)), 6608);
  assert.equal(emi(12_000, 0, 1), 1000);
  assert.equal(emi(0, 10, 5), 0);
});

test("every rupee of the cost is accounted for", () => {
  const p = buildPlan({ ...base, fee: 400_000, living: 5_000, setup: 40_000, saved: 50_000, monthly: 2_000, waiver: 50, grants: 36_000 }, 4, 7);
  assert.equal(p.cost, 680_000);
  assert.equal(p.waived + p.grants + p.family + p.gap, p.cost);
  assert.equal(p.family, 50_000 + 2_000 * 55);
  assert.ok(p.extraMonthly * p.months >= p.gap);
});

test("help never exceeds the cost, and a covered plan needs no loan", () => {
  const p = buildPlan({ ...base, fee: 15_000, saved: 100_000, grants: 90_000, waiver: 100 }, 3, 7);
  assert.deepEqual([p.gap, p.emi, p.verdict], [0, 0, "covered"]);
  assert.equal(p.waived + p.grants + p.family, p.cost);
});

test("verdicts: small gaps avoid a loan, heavy EMIs are called out", () => {
  assert.equal(buildPlan({ ...base, fee: 20_000 }, 1, 0).verdict, "small");
  assert.equal(buildPlan({ ...base, fee: 1_000_000, income: 15_000 }, 4, 0).verdict, "heavy");
  assert.equal(buildPlan({ ...base, fee: 300_000, income: 60_000 }, 4, 0).verdict, "loan");
});

test("interest help lowers the EMI, and study interest is simple interest", () => {
  const p = buildPlan({ ...base, fee: 400_000 }, 4, 0);
  assert.equal(studyInterest(400_000, 10, 4), 120_000);
  assert.ok(p.emiWithHelp < p.emi);
});

test("waivers need a stated income or category", () => {
  const jee = path("jee-engineering");
  const w = (x: object) => waiverPercent(jee, { ...EMPTY_PROFILE, ...x });
  assert.deepEqual([w({}), w({ annual_income_lakh: 0.9 }), w({ annual_income_lakh: 4 }), w({ annual_income_lakh: 6 }), w({ category: "sc", annual_income_lakh: 9 })], [0, 100, 66.67, 0, 100]);
});

test("months to start include Class 11 and 12 for a Class 10 child", () => {
  assert.equal(monthsToStart(path("ignou-ba"), { ...EMPTY_PROFILE, class_level: "12" }, TODAY), 7);
  assert.equal(monthsToStart(path("ignou-ba"), { ...EMPTY_PROFILE, class_level: "10" }, TODAY), 31);
  assert.equal(monthsToStart(path("cipet-dpt"), { ...EMPTY_PROFILE, class_level: "10" }, TODAY), 7);
});

test("loans follow income, state, category and age", () => {
  const ids = (x: object) => matchLoans({ ...EMPTY_PROFILE, ...x }, loans, TODAY).map((l) => l.id);
  assert.ok(ids({ annual_income_lakh: 3 }).includes("csis"));
  assert.ok(!ids({ annual_income_lakh: 7 }).includes("csis"));
  assert.equal(ids({ state: "himachal" })[0], "hp-parmar");
  assert.ok(!ids({ state: "himachal", age: 35 }).includes("hp-parmar"));
  assert.ok(ids({ category: "obc" }).includes("nbcfdc") && !ids({}).includes("nbcfdc"));
});

test("a scholarship counts only for the years it is paid", () => {
  const usp = scholarships.find((s) => s.id === "pm-usp-csss")!;
  assert.equal(grantTotal(usp, 4), 36_000);
  assert.equal(grantTotal(usp, 1), 12_000);
});

test("money figures agree with the text on the card", () => {
  for (const s of scholarships) if (s.per_year !== null) {
    const said = normaliseDigits(s.benefit.en);
    assert.ok(said.includes(String(s.per_year)) || said.includes(String(s.per_year / 12)), s.id);
  }
  for (const p of pathways) {
    assert.ok(p.money.years > 0 && p.money.years <= 6, p.id);
    if (p.fee_level === "free") assert.equal(p.money.total, 0, p.id);
  }
});

test("rupees use Indian grouping", () => assert.equal(rupees(1234567), "₹12,34,567"));
