import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { PathwayRecord, ScholarshipRecord, StudentProfile } from "../src/lib/types.ts";
import { EMPTY_PROFILE } from "../src/lib/types.ts";
import { cycleStatus, intakeYear, matchPathways, namedGoals, ruledOutByFamily } from "../src/lib/matcher.ts";
import { PRESETS } from "../src/lib/presets.ts";
import { parseProfileLocally } from "../src/lib/profile.ts";

const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")) as T;
const pathways = load<PathwayRecord[]>("pathways.json");
const scholarships = load<ScholarshipRecord[]>("scholarships.json");
const TODAY = "2026-12-25";
const run = (p: Partial<StudentProfile>) => matchPathways({ ...EMPTY_PROFILE, ...p }, pathways, scholarships, TODAY);
const ids = (p: Partial<StudentProfile>) => run(p).map((m) => m.pathway.id);
const preset = (id: string) => PRESETS.find((p) => p.id === id)!.profile;

const tier = (got: ReturnType<typeof run>, name: "ambitious" | "steady") => got.filter((m) => m.pathway.tier === name);

test("medical daughter from Haryana sees AIIMS nursing first and state help", () => {
  const got = run(preset("girl-pcb-haryana"));
  assert.equal(got[0].pathway.id, "aiims-nursing");
  assert.ok(got.some((m) => m.scholarships.some((s) => s.scholarship.state === "haryana")));
  assert.ok(new Set(got.map((m) => m.pathway.bucket)).size >= 3, "several kinds of path");
});

test("every example family gets both levels, ambitious first", () => {
  for (const p of PRESETS) {
    const got = run(p.profile);
    assert.ok(tier(got, "ambitious").length >= 2 && tier(got, "steady").length >= 3, p.id);
    const firstSteady = got.findIndex((m) => m.pathway.tier === "steady");
    assert.ok(got.slice(firstSteady).every((m) => m.pathway.tier === "steady"), p.id);
  }
});

test("Class 10 son sees routes he can start now", () => {
  const got = run(preset("boy-ten-up"));
  const steady = tier(got, "steady");
  assert.ok(steady.slice(0, 3).every((m) => !m.later), steady.map((m) => m.pathway.id).join());
  assert.ok(!got.some((m) => m.pathway.female_only));
});

test("arts student sees NDA and law, never science-only paths", () => {
  const got = run(preset("girl-arts-rajasthan"));
  const found = got.map((m) => m.pathway.id);
  assert.ok(found.includes("nda") && found.includes("clat-nlu"));
  for (const m of got) assert.ok(m.pathway.streams.length === 0 || m.pathway.streams.includes("arts"));
});

test("a 2004 marksheet never gets school-leaver paths or scholarships", () => {
  for (const stream of ["pcm", "pcb", "arts", "commerce", null] as const) {
    const got = run({ class_level: "12", stream, percent: 72, pass_year: 2004, state: "haryana" });
    const found = got.map((m) => m.pathway.id);
    for (const young of ["nda", "nid-design", "nift-bdes", "uceed-bdes", "iim-ipm", "iiser-bsms", "iisc-bs", "niser-msc", "agniveer-army", "pgimer-nursing", "gnm-nursing", "jnu-languages", "nios-12"]) {
      assert.ok(!found.includes(young), `${stream}: ${young}`);
    }
    for (const s of got.flatMap((m) => m.scholarships)) {
      assert.ok(!["pm-usp-csss", "inspire-she", "hr-state-merit", "hr-merit-girls"].includes(s.scholarship.id), s.scholarship.id);
    }
    assert.ok(tier(got, "ambitious").length >= 1 && tier(got, "steady").length >= 3, found.join());
    assert.ok(tier(got, "steady").every((m) => !m.check_age), "easier paths have a confirmed age rule");
  }
});

test("a recent pass keeps every option, and a stated age is trusted", () => {
  const young = ids({ class_level: "12", stream: "arts", pass_year: 2026, interests: ["law_defence"] });
  assert.ok(young.includes("nda"));
  assert.ok(!ids({ class_level: "12", stream: "arts", age: 23, interests: ["law_defence"] }).includes("nda"));
  assert.equal(intakeYear("2026-12-25"), 2027);
  assert.equal(intakeYear("2027-03-01"), 2027);
});

test("SC/ST age relaxation is applied", () => {
  const at = (category: "general" | "sc") => ids({ class_level: "12", stream: "arts", age: 23, category, interests: ["design_tech"] });
  assert.ok(!at("general").includes("nid-design"));
  assert.ok(at("sc").includes("nid-design"));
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
  // AICTE Pragati has 5,000 state-wise merit slots, so it must never claim "likely".
  assert.equal(find(2)?.fit, "check");

  const iitm = (income: number | null) =>
    run({ class_level: "12", stream: "pcm", percent: 75, interests: ["design_tech"], annual_income_lakh: income })
      .flatMap((m) => m.scholarships).find((s) => s.scholarship.id === "iitm-fee-support");
  assert.equal(iitm(6), undefined);
  assert.equal(iitm(null)?.fit, "check");
  assert.equal(iitm(2)?.fit, "likely");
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
  assert.equal(got.length, 8);
  assert.ok(new Set(got.map((m) => m.pathway.bucket)).size >= 4);
});

test("a strong science student sees IISER", () => {
  const got = ids({ class_level: "12", stream: "pcm", percent: 85, state: "himachal", annual_income_lakh: 3, gender: "male", interests: ["science"] });
  assert.ok(got.includes("iiser-bsms"), got.join());
});

test("a Class 10 student who wants a trade gets start-now options first", () => {
  const got = run({ class_level: "10", state: "up", gender: "male", interests: ["skill"] });
  const steady = tier(got, "steady");
  assert.equal(steady[0].pathway.id, "iti-trade");
  assert.ok(steady.every((m) => !m.later), steady.map((m) => m.pathway.id).join());
});

test("an unknown stream does not lead with a science-only course", () => {
  const got = run({ class_level: "12", pass_year: 1998, gender: "female", low_budget: true });
  assert.equal(tier(got, "steady")[0].pathway.streams.length, 0);
});

test("a notice for men is not shown to girls", () => {
  assert.ok(!ids({ class_level: "12", stream: "arts", gender: "female", interests: ["law_defence"] }).includes("agniveer-army"));
});

test("engineering and medical students see JEE and NEET, with official odds", () => {
  const eng = run({ class_level: "10", percent: 80, state: "rajasthan", interests: ["design_tech"], low_budget: true });
  assert.ok(tier(eng, "ambitious").some((m) => m.pathway.id === "jee-engineering"));
  const med = run({ class_level: "12", stream: "pcb", percent: 90, pass_year: 2026, interests: ["health"] });
  assert.ok(tier(med, "ambitious").some((m) => m.pathway.id === "neet-mbbs"), med.map((m) => m.pathway.id).join());
  for (const id of ["jee-engineering", "neet-mbbs"]) assert.ok(pathways.find((p) => p.id === id)!.reality);
  assert.ok(!ids({ class_level: "12", stream: "pcm", pass_year: 2004, interests: ["design_tech"] }).includes("jee-engineering"));
});

test("NEET is not suggested again to a family that has ruled it out", () => {
  for (const q of ["NEET nahi nikla", "MBBS ke alawa kya kar sakti hai?", "She did not clear NEET", "What can she do besides MBBS?", "NEET नहीं निकला", "MBBS के अलावा क्या"]) assert.deepEqual(ruledOutByFamily(q), ["neet-mbbs"], q);
  assert.deepEqual(ruledOutByFamily("JEE nahi hua, engineering kaise karein"), ["jee-engineering"]);
  for (const q of ["NEET ki taiyari karni hai", "doctor banna hai", "IIT jaana hai", "NEET dena hai. Paise nahi hain."]) assert.deepEqual(ruledOutByFamily(q), [], q);
});

test("a form that has not opened yet is not called open", () => {
  const jee = pathways.find((p) => p.id === "jee-engineering")!;
  assert.deepEqual(["2026-12-25", "2027-01-05", "2027-02-04"].map((d) => cycleStatus(jee, d)), ["opening", "open", "closed"]);
});

test("a goal the family names comes first, unless they ruled it out", () => {
  const first = (q: string, p: Partial<StudentProfile>) => matchPathways({ ...EMPTY_PROFILE, ...p }, pathways, scholarships, TODAY, namedGoals(q))[0].pathway.id;
  for (const percent of [91, 55]) {
    assert.equal(first("beti doctor banna chahti hai", { class_level: "12", stream: "pcb", percent, gender: "female", interests: ["health"], low_budget: true }), "neet-mbbs");
  }
  assert.equal(first("engineering karni hai", { class_level: "10", percent: 80, interests: ["design_tech"], low_budget: true }), "jee-engineering");
  assert.deepEqual(namedGoals("NEET nahi nikla, MBBS ke alawa kya?"), []);
  assert.deepEqual(namedGoals("kheti karni hai"), []);
});

test("a child who wants to be a creator hears the odds and gets a plan beside it", () => {
  const q = PRESETS.find((p) => p.id === "boy-youtuber-mp")!;
  for (const text of Object.values(q.question)) assert.deepEqual(namedGoals(text), ["creator-side"], text);
  const got = matchPathways(q.profile, pathways, scholarships, TODAY, namedGoals(q.question.en));
  assert.equal(got[0].pathway.id, "creator-side");
  assert.ok(got[0].pathway.reality!.en.includes("1 in 10"));
  assert.equal(got[0].scholarships.length, 0);
  assert.ok(tier(got, "steady").length >= 3);
  assert.ok(got.filter((m) => m.pathway.bucket === "modern").length >= 3, got.map((m) => m.pathway.id).join());
});

test("watching YouTube is not the same as wanting it as a career", () => {
  for (const q of ["Beta din bhar YouTube dekhta hai, padhai nahi karta", "YouTube se padhai karta hai, 12vi mein hai", "बेटा यूट्यूब देखता रहता है"]) assert.deepEqual(namedGoals(q), [], q);
  assert.ok(!parseProfileLocally("बेटा दिन भर यूट्यूब देखता रहता है").interests.includes("modern"));
  for (const q of ["YouTube se paise kamana hai", "I run a kirana shop and want to earn from social media"]) assert.deepEqual(namedGoals(q), ["creator-side"], q);
  const shop = matchPathways({ ...EMPTY_PROFILE, class_level: "12", pass_year: 2006, age: 38 }, pathways, scholarships, TODAY, ["creator-side"]);
  assert.equal(shop[0].pathway.id, "creator-side");
  assert.deepEqual(namedGoals("mujhe game banana hai aur animation seekhna hai"), ["iict-avgc"]);
});

test("the Hindi word hai is not read as an interest in AI", () => {
  assert.ok(!parseProfileLocally("beti 12vi arts mein hai").interests.includes("modern"));
  assert.ok(parseProfileLocally("AI seekhna hai").interests.includes("modern"));
});

test("a bare marksheet or brochure never leads to the creator path", () => {
  for (const p of [{ class_level: "10", percent: 67 }, { class_level: "12", stream: "arts", percent: 60 }, {}] as Partial<StudentProfile>[]) assert.ok(!ids(p).includes("creator-side"));
  assert.equal(ids({ class_level: "12", stream: "pcb", interests: ["health"] })[0], "aiims-nursing");
});

test("a medical student with no stated interest sees health first", () => {
  assert.equal(ids({ class_level: "12", stream: "pcb", percent: 68, state: "haryana", gender: "female" })[0], "aiims-nursing");
  assert.equal(ids({ class_level: "12", stream: "commerce", percent: 70 })[0], "ca-foundation");
});
