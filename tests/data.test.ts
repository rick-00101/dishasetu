import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { LoanRecord, PathwayRecord, ScholarshipRecord, Tri } from "../src/lib/types.ts";
import { BUCKETS, STATES } from "../src/lib/types.ts";
import { normaliseDigits } from "../src/lib/grounding.ts";
import { COACHING } from "../src/lib/copy.ts";
import { MONEY } from "../src/lib/moneyCopy.ts";
import { LANGUAGES, SPEECH_CODES } from "../src/lib/languages.ts";

const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")) as T;
const pathways = load<PathwayRecord[]>("pathways.json");
const scholarships = load<ScholarshipRecord[]>("scholarships.json");
const loans = load<LoanRecord[]>("loans.json");

/** Government, university, institute and exam-body hosts, plus YouTube for its own rules and BCG for its own report. No aggregators. */
const OFFICIAL = /(\.gov\.in|\.nic\.in|\.ac\.in|\.edu\.in|\.edu|consortiumofnlus\.ac\.in|icar\.org\.in|icai\.org|indiannursingcouncil\.org|iimidr\.ac\.in|icarcounseling\.com|nestexam\.in|iiseradmission\.in|hstes\.org\.in|vikaspedia\.in|iict\.org|futureskillsprime\.in|nise\.res\.in|nielit\.in|pmvidyalaxmi\.co\.in|blog\.youtube|support\.google\.com|web-assets\.bcg\.com)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

test("size, ids and buckets", () => {
  assert.ok(pathways.length >= 40);
  for (const list of [pathways, scholarships]) assert.equal(new Set(list.map((r) => r.id)).size, list.length);
  assert.deepEqual([...new Set(pathways.map((p) => p.bucket))].sort(), [...BUCKETS].sort());
});

test("every record cites an official source and a check date", () => {
  for (const r of [...pathways, ...scholarships, ...loans]) {
    assert.ok(r.source_urls.length > 0, r.id);
    for (const u of [...r.source_urls, r.portal.url]) assert.match(new URL(u).hostname, OFFICIAL, `${r.id}: ${u}`);
    assert.match(r.verified_on, DATE);
  }
});

test("both levels are well stocked, and age rules are complete", () => {
  for (const tier of ["ambitious", "steady"]) assert.ok(pathways.filter((p) => p.tier === tier).length >= 15, tier);
  for (const p of pathways) assert.equal(p.entry_rule.age === "limit", p.entry_rule.max_age !== null, p.id);
  // Someone returning to study in any stream needs real options.
  assert.ok(pathways.filter((p) => p.entry_rule.age === "none" && p.entry_rule.max_gap === null && p.streams.length === 0).length >= 10);
});

test("scholarship rules point at real pathways", () => {
  const known = new Set(pathways.map((p) => p.id));
  for (const s of scholarships) for (const id of [...s.rules.pathway_ids, ...s.rules.exclude_pathway_ids]) assert.ok(known.has(id), `${s.id} -> ${id}`);
});

test("all eight states have a scheme", () => {
  for (const st of STATES) if (st !== "other") assert.ok(scholarships.some((s) => s.state === st), st);
});

test("the three languages agree on every figure", () => {
  const figures = (t: string) => (normaliseDigits(t).match(/\d+(?:\.\d+)?/g) ?? []).sort().join(" ");
  // Month-year and class words are phrased differently, so only money and percent are compared.
  const money = (t: string) => figures((normaliseDigits(t).match(/₹\s?\d+(?:\.\d+)?|\d+(?:\.\d+)?%/g) ?? []).join(" "));
  const check = (id: string, x: Tri) => {
    assert.equal(money(x.hl), money(x.en), `${id} hl/en: ${x.en}`);
    assert.equal(money(x.hi), money(x.en), `${id} hi/en: ${x.en}`);
  };
  for (const p of pathways) for (const x of [p.todo, p.cost, p.future, p.duration, p.next, ...(p.reality ? [p.reality] : [])]) check(p.id, x);
  for (const s of scholarships) for (const x of [s.benefit, s.condition]) check(s.id, x);
  for (const l of loans) for (const x of [l.offer, l.condition]) check(l.id, x);
  for (const [k, x] of Object.entries(MONEY)) check(k, x);
});

test("no figure is promised without an official number, and no coaching brand is named", () => {
  const all = JSON.stringify([pathways, scholarships, COACHING]);
  assert.doesNotMatch(all, /cut-?off|(?:salary|वेतन|vetan|\bpackage)[^.।"]{0,25}\d/i);
  assert.doesNotMatch(all, /allen|aakash|byju|physics wallah|fiitjee|resonance/i);
});

test("no merit-list or capped scholarship claims likely fit without check", () => {
  for (const s of scholarships) {
    if (!s.rules.needs_check) {
      assert.doesNotMatch(s.condition.en, /merit list|top \d+|percentile|\bslot|\bawards nationwide|cannot be combined|not with another/i, s.id);
    }
  }
});

test("loan rates match record metadata when stated", () => {
  for (const l of loans) {
    if (l.rate !== null) {
      assert.ok(l.offer.en.includes(`${l.rate}%`), `${l.id}: expected ${l.rate}% in offer.en`);
    }
  }
});

test("22 scheduled languages plus English, 11 with speech", () => {
  assert.equal(LANGUAGES.length, 23);
  for (const l of LANGUAGES) assert.equal(l.speaker !== null, (SPEECH_CODES as readonly string[]).includes(l.code), l.code);
});
