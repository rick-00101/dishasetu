import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EMPTY_PROFILE, type LoanRecord, type PathwayRecord, type ScholarshipRecord, type StudentProfile } from "../src/lib/types.ts";
import { matchPathways } from "../src/lib/matcher.ts";
import { buildHandoff, handoffText, NCS } from "../src/lib/handoff.ts";
import { PRESETS } from "../src/lib/presets.ts";

const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")) as T;
const pathways = load<PathwayRecord[]>("pathways.json");
const scholarships = load<ScholarshipRecord[]>("scholarships.json");
const loans = load<LoanRecord[]>("loans.json");
const TODAY = "2026-12-26";
const make = (s: StudentProfile) => buildHandoff(s, null, matchPathways(s, pathways, scholarships, TODAY), loans, TODAY);

test("the page has three paths and three different questions, one guarding against private colleges", () => {
  for (const p of PRESETS) {
    const h = make(p.profile);
    assert.equal(h.paths.length, 3, p.id);
    assert.equal(new Set(h.questions.map((q) => q.en)).size, 3, p.id);
    assert.ok(h.questions.some((q) => /government or private/.test(q.en)), p.id);
    assert.ok(h.questions.some((q) => /total cost/.test(q.en)), p.id);
  }
});

test("what the family did not say is listed as missing, never guessed", () => {
  const h = make({ ...EMPTY_PROFILE, class_level: "12", stream: "arts" });
  assert.ok(["marks", "state", "family income", "category"].every((x) => h.missing.includes(x)));
  assert.ok(!h.facts.some(([k]) => k === "Marks"));
});

test("their own words are left out when they say so", () => {
  const h = make(PRESETS[0].profile);
  assert.match(handoffText(h, "hamari baat", "hi"), /hamari baat/);
  assert.doesNotMatch(handoffText(h, "", "hi"), /family's words/);
});

test("NCS is never called free throughout", () => {
  for (const l of ["hl", "hi", "en"] as const) { assert.match(NCS.fraud[l], /1930/); assert.match(NCS.call[l], /1514/); }
  assert.match(NCS.fraud.en, /may have a small fee/);
});
