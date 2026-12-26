import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EMPTY_PROFILE, LIKE_KEYS, type PathwayRecord, type ScholarshipRecord, type StudentProfile } from "../src/lib/types.ts";
import { ASK, isGeneral, LIKES, needsAsking, questionsLeft } from "../src/lib/intake.ts";
import { blockedGoals, matchPathways, namedGoals } from "../src/lib/matcher.ts";
import { parseProfileLocally } from "../src/lib/profile.ts";
import { notesFor, schoolNotPassed } from "../src/lib/script.ts";
import { cleanForSpeech, foreignNames } from "../src/lib/grounding.ts";

const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")) as T;
const pathways = load<PathwayRecord[]>("pathways.json");
const scholarships = load<ScholarshipRecord[]>("scholarships.json");
const TODAY = "2026-12-26";
const ids = (p: Partial<StudentProfile>, goals: string[] = []) => matchPathways({ ...EMPTY_PROFILE, ...p }, pathways, scholarships, TODAY, goals).map((m) => m.pathway.id);

test("marks alone lead to questions, never to paths", () => {
  for (const q of ["I just passed 12th grade and I secured 90%", "12वीं में 90% आए हैं", "maine 12th pass kar li, 90% aaye", "90%", "hello", "kya karun", "career batao"]) {
    assert.ok(needsAsking(parseProfileLocally(q), namedGoals(q).length > 0), q);
  }
  const left = questionsLeft(parseProfileLocally("I just passed 12th with 90%"), false, []);
  assert.deepEqual(left, ["stream", "likes", "matters", "state"]);
});

test("a named goal still needs the stream, but not what they enjoy", () => {
  const q = "12th pass, I want to do engineering";
  const left = questionsLeft(parseProfileLocally(q), namedGoals(q).length > 0, []);
  assert.ok(left.includes("stream") && !left.includes("likes"));
});

test("a full question is answered straight away", () => {
  const q = "12vi commerce 74%, Patna, CA banna hai, paise kam hain";
  assert.ok(!needsAsking(parseProfileLocally(q), namedGoals(q).length > 0));
});

test("Class 10 is not asked for a stream, and skipped questions do not return", () => {
  const ten = { ...EMPTY_PROFILE, class_level: "10" as const };
  assert.ok(!questionsLeft(ten, false, []).includes("stream"));
  assert.deepEqual(questionsLeft(ten, false, ["likes", "matters", "state"]), []);
});

test("skipping everything never leads with JEE or NEET, and stays varied", () => {
  for (const p of [{ class_level: "12", percent: 90 }, { class_level: "12", percent: 99 }, {}] as Partial<StudentProfile>[]) {
    const got = ids(p);
    assert.ok(isGeneral({ ...EMPTY_PROFILE, ...p }, false));
    assert.ok(!got.includes("jee-engineering") && !got.includes("neet-mbbs"), got.join());
    const fields = got.slice(0, 4).map((id) => pathways.find((x) => x.id === id)!.bucket);
    assert.equal(new Set(fields).size, fields.length, fields.join());
  }
});

test("the same marks give different paths to different children", () => {
  const base = { class_level: "12", stream: "pcm", percent: 90 } as const;
  const first = (likes: StudentProfile["likes"]) => ids({ ...base, likes })[0];
  assert.equal(first(["fixing"]), "jee-engineering");
  assert.ok(["nid-design", "nift-bdes", "uceed-bdes"].includes(first(["drawing"])), first(["drawing"]));
  assert.ok(["iiser-bsms", "niser-msc", "iisc-bs", "isi-bstat"].includes(first(["why"])), first(["why"]));
  assert.equal(first(["uniform"]), "nda");
  assert.equal(first(["justice"]), "clat-nlu");
});

test("what matters changes the order", () => {
  const base = { class_level: "12", stream: "arts", percent: 65, state: "haryana" } as const;
  const years = (list: string[]) => list.map((id) => pathways.find((p) => p.id === id)!).find((p) => p.tier === "steady")!.money.years;
  assert.ok(years(ids({ ...base, likes: ["hosting"], matters: ["earn_soon"] })) < years(ids({ ...base, likes: ["hosting"], matters: ["big_goal"] })));
  const steady = ids({ ...base, likes: ["numbers"], matters: ["near_home"] }).map((id) => pathways.find((p) => p.id === id)!).find((p) => p.tier === "steady")!;
  assert.ok(steady.distance || steady.institutes.some((i) => i.state === "haryana"), steady.id);
});

test("no child is shown a national exam that has nothing to do with them", () => {
  const byId = new Map(pathways.map((p) => [p.id, p]));
  for (const stream of ["pcm", "pcb", "commerce", "arts"] as const) for (const like of LIKE_KEYS) {
    const got = ids({ class_level: "12", stream, percent: 85, likes: [like] });
    assert.ok(got.length >= 2, `${stream} ${like}: ${got.join()}`);
    if (stream !== "pcm") assert.ok(!got.includes("jee-engineering"));
    const off = got.filter((id) => byId.get(id)!.tier === "ambitious" && !LIKES[like].paths.includes(id));
    assert.ok(off.length <= 1 && !LIKES[like].paths.includes("jee-engineering") === !got.includes("jee-engineering") || stream !== "pcm", `${stream} ${like}: ${off.join()}`);
    assert.ok(LIKES[like].paths.includes(got[0]), `${stream} ${like} leads with ${got[0]}`);
  }
});

test("home and early work are heard in the question itself", () => {
  assert.deepEqual(parseProfileLocally("beti ko door nahi bhejna, ghar ke paas ho").matters, ["near_home"]);
  assert.deepEqual(parseProfileLocally("बेटे को जल्दी नौकरी चाहिए").matters, ["earn_soon"]);
});

test("a goal the subjects do not allow is said, not dropped", () => {
  const s = { ...EMPTY_PROFILE, class_level: "12" as const, stream: "commerce" as const, percent: 90 };
  const got = blockedGoals(s, pathways, namedGoals("mujhe doctor banna hai"), TODAY);
  assert.equal(got[0]?.why, "stream");
  assert.equal(blockedGoals({ ...s, stream: "pcb" }, pathways, ["neet-mbbs"], TODAY).length, 0);
});

test("every like points at real paths, and each has a reachable one", () => {
  const known = new Map(pathways.map((p) => [p.id, p]));
  for (const k of LIKE_KEYS) {
    for (const id of LIKES[k].paths) assert.ok(known.has(id), `${k}: ${id}`);
  }
  assert.equal(Object.keys(ASK).length, 5);
});

test("a scholarship from another path is caught", () => {
  const all = scholarships.map((s) => s.name.en);
  assert.deepEqual(foreignNames(`You can get the ${all[1]} here.`, "own record", all), [all[1]]);
  assert.deepEqual(foreignNames(`You can get the ${all[1]} here.`, `own ${all[1]}`, all), []);
});

test("not passing school is heard, and is not confused with an entrance exam", () => {
  for (const q of ["10th fail hoon", "beta 12vi mein fail ho gaya", "बेटी 12वीं में फ़ेल हो गई", "My son failed in Class 12 maths", "12vi mein compartment aayi hai"]) assert.ok(schoolNotPassed(q), q);
  for (const q of ["NEET fail ho gaya, 12vi 70%", "12vi pass, 80%", "12वीं पास की, नीट में फ़ेल", "10th pass hoon", "I passed 12th with 90%"]) assert.ok(!schoolNotPassed(q), q);
  assert.doesNotMatch(cleanForSpeech(notesFor("10th fail", [])[0].hi), /\(\s*\)|nios\.ac/);
  const s = { ...EMPTY_PROFILE, class_level: "12" as const, stream: "commerce" as const };
  const [note] = notesFor("doctor", blockedGoals(s, pathways, ["neet-mbbs"], TODAY));
  assert.match(note.en, /needs Medical \(PCB\)/); assert.doesNotMatch(`${note.hl}${note.hi}${note.en}`, /[{}]/);
});
