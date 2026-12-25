import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PathwayRecord, ScholarshipRecord, StudentProfile } from "../src/lib/types.ts";
import { EMPTY_PROFILE } from "../src/lib/types.ts";
import { cycleStatus, matchPathways } from "../src/lib/matcher.ts";
import { PRESETS } from "../src/lib/presets.ts";

const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")) as T;
const pathways = load<PathwayRecord[]>("pathways.json");
const scholarships = load<ScholarshipRecord[]>("scholarships.json");
const TODAY = "2026-12-25";
const run = (p: Partial<StudentProfile>) => matchPathways({ ...EMPTY_PROFILE, ...p }, pathways, scholarships, TODAY);
const ids = (p: Partial<StudentProfile>) => run(p).map((m) => m.pathway.id);
const preset = (id: string) => PRESETS.find((p) => p.id === id)!.profile;

test("medical daughter from Haryana sees AIIMS nursing first and state help", () => {
  const got = run(preset("girl-pcb-haryana"));
  assert.equal(got[0].pathway.id, "aiims-nursing");
  assert.ok(got.length >= 3);
  assert.ok(got.some((m) => m.scholarships.some((s) => s.scholarship.state === "haryana")));
  assert.ok(new Set(got.map((m) => m.pathway.bucket)).size >= 2, "more than one kind of path");
});

test("Class 10 son sees routes he can start now", () => {
  const got = run(preset("boy-ten-up"));
  assert.deepEqual(got.slice(0, 2).map((m) => m.later), [false, false]);
  assert.ok(got.some((m) => m.pathway.id === "iti-trade"));
  assert.ok(got.some((m) => m.pathway.id === "polytechnic-diploma"));
  assert.ok(!got.some((m) => m.pathway.female_only));
});

test("arts student sees NDA and law, never science-only paths", () => {
  const got = run(preset("girl-arts-rajasthan"));
  const found = got.map((m) => m.pathway.id);
  assert.ok(found.includes("nda") && found.includes("clat-nlu"));
  for (const m of got) assert.ok(m.pathway.streams.length === 0 || m.pathway.streams.includes("arts"));
});

test("marks below the minimum rule a path out, with SC/ST relaxation", () => {
  const base = { class_level: "12", stream: "pcb", gender: "female", interests: ["health"], low_budget: true } as const;
  const p = (percent: number, category: "general" | "sc") => ids({ ...base, interests: ["health"], percent, category });
  assert.ok(!p(52, "general").includes("aiims-nursing"));
  assert.ok(p(52, "sc").includes("aiims-nursing"));
});

test("women-only courses are hidden from boys", () => {
  assert.ok(!ids({ class_level: "12", stream: "pcb", percent: 90, gender: "male", interests: ["health"] }).includes("aiims-nursing"));
});

test("income above the limit removes a scholarship, unknown income asks to check", () => {
  const find = (income: number | null) =>
    run({ class_level: "10", percent: 70, gender: "female", interests: ["design_tech"], annual_income_lakh: income })
      .flatMap((m) => m.scholarships).find((s) => s.scholarship.id === "pragati-diploma");
  assert.equal(find(9), undefined);
  assert.equal(find(null)?.fit, "check");
  assert.equal(find(2)?.fit, "likely");
});

test("a merit-list scholarship is never called a likely fit", () => {
  const all = run({ ...preset("girl-pcb-haryana"), percent: 99 }).flatMap((m) => m.scholarships);
  const merit = all.filter((s) => s.scholarship.id === "pm-usp-csss");
  assert.ok(merit.length > 0);
  assert.ok(merit.every((s) => s.fit === "check"));
});

test("state schemes appear only for that state", () => {
  for (const state of [null, "bihar"] as const) {
    const states = run({ class_level: "12", stream: "pcm", percent: 80, state }).flatMap((m) => m.scholarships.map((s) => s.scholarship.state));
    assert.ok(states.every((s) => s === "national" || s === state));
  }
});

test("past deadlines are closed, future ones open", () => {
  const by = (id: string) => pathways.find((p) => p.id === id)!;
  assert.equal(cycleStatus(by("nda"), TODAY), "closed");
  assert.equal(cycleStatus(by("iitm-bs-data"), TODAY), "open");
  assert.equal(cycleStatus(by("iitm-bs-data"), "2027-01-30"), "closed");
  assert.equal(cycleStatus(by("iiser-bsms"), TODAY), "exam_ahead");
  assert.equal(cycleStatus(by("niser-msc"), TODAY), "unannounced");
});

test("an empty profile still gives varied results", () => {
  const got = run({});
  assert.equal(got.length, 4);
  assert.ok(new Set(got.map((m) => m.pathway.bucket)).size >= 2);
});

test("a strong science student sees IISER", () => {
  const got = ids({ class_level: "12", stream: "pcm", percent: 85, state: "himachal", annual_income_lakh: 3, gender: "male", interests: ["science"] });
  assert.ok(got.includes("iiser-bsms"), got.join());
});

test("a Class 10 student who wants a trade gets start-now options first", () => {
  const got = run({ class_level: "10", state: "up", gender: "male", interests: ["skill"] });
  assert.equal(got[0].pathway.id, "iti-trade");
  assert.deepEqual(got.slice(0, 3).map((m) => m.later), [false, false, false]);
});
