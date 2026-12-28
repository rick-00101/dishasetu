import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { claimsEmotion, echoesForm, hasBannedCoaching, waiverFact, wrongAudienceClaims, wrongWaiverClaims } from "../src/lib/quality.ts";
import { backupPairing, closingSoonAlerts, closingSoonNote, documentsFor, hasLoanSubsidyTrap, isOlderCycle } from "../src/lib/guidance.ts";
import { matchPathways } from "../src/lib/matcher.ts";
import { EMPTY_PROFILE, type PathwayRecord, type ScholarshipRecord } from "../src/lib/types.ts";

const load = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")) as T;
const pathways = load<PathwayRecord[]>("pathways.json");
const scholarships = load<ScholarshipRecord[]>("scholarships.json");
const TODAY = "2026-12-26";

test("live hallucination caught: ₹3 lakh income cannot be called free under ₹1 lakh", () => {
  const jee = pathways.find((p) => p.id === "jee-engineering")!;
  const s = { ...EMPTY_PROFILE, class_level: "12" as const, stream: "pcm" as const, annual_income_lakh: 3 };
  const bad = "IIT Bombay charges ₹1,00,000 a semester, but it is free for you since your income is under ₹1 lakh.";
  const issues = wrongWaiverClaims(bad, jee, s);
  assert.ok(issues.length >= 2, issues.join(" | "));
  assert.match(waiverFact(jee, s), /67% tuition waiver/);
  assert.match(waiverFact(jee, s), /NOT free/);

  // Income under ₹1 lakh legitimately gets a 100% tuition waiver.
  const low = { ...s, annual_income_lakh: 0.8 };
  assert.deepEqual(wrongWaiverClaims("It is free for you since your income is under ₹1 lakh.", jee, low), []);
  assert.match(waiverFact(jee, low), /100% tuition waiver/);
});

test("audience assumptions and private coaching brands are blocked at runtime", () => {
  assert.ok(wrongAudienceClaims("The exam fee is free for you as a girl.", EMPTY_PROFILE).length > 0);
  assert.deepEqual(wrongAudienceClaims("The exam fee is free for you as a girl.", { ...EMPTY_PROFILE, gender: "female" }), []);
  assert.ok(wrongAudienceClaims("Since you are SC, fees are waived.", EMPTY_PROFILE).length > 0);
  assert.ok(hasBannedCoaching("You should join Allen or Physics Wallah."));
  assert.ok(!hasBannedCoaching("Use free NCERT books and SATHEE."));
});

test("emotion claims and form-echoing in summary or opening are caught", () => {
  assert.ok(claimsEmotion("नीट में असफल होना परेशान करता है, यह देखकर दुख होता है।"));
  assert.ok(claimsEmotion("आपकी मेहनत और चिंता समझ में आती है।"));
  assert.ok(!claimsEmotion("इतनी मेहनत के बाद एक परीक्षा का न निकलना कठिन है।"));
  assert.ok(echoesForm("You are a Class 12 arts student in Rajasthan with 74%."));
  assert.ok(echoesForm("आपने 2004 में 12वीं आर्ट्स पास की थी।"));
  assert.ok(!echoesForm("चलिए आराम से सही रास्ते देखते हैं।"));
});

test("closing-soon alerts, loan-subsidy trap, document checklist and backup pairing work", () => {
  const s = { ...EMPTY_PROFILE, class_level: "12" as const, stream: "pcm" as const, percent: 85, state: "haryana" as const, annual_income_lakh: 3, gender: "female" as const, likes: ["fixing" as const] };
  const matches = matchPathways(s, pathways, scholarships, TODAY);
  const jee = matches.find((m) => m.pathway.id === "jee-engineering")!;
  assert.ok(jee);
  const closing = closingSoonAlerts(jee, TODAY);
  assert.ok(closing.some((a) => a.id === "sch-pm-usp-csss" && a.daysLeft === 5), JSON.stringify(closing));
  assert.ok(hasLoanSubsidyTrap(jee));
  const docs = documentsFor(jee, s, false);
  assert.ok(docs.some((d) => /OTR/.test(d.en)), "should list NSP OTR");
  assert.ok(docs.some((d) => /Tehsildar|income/i.test(d.en)), "should list income certificate");
  assert.ok(docs.some((d) => /domicile/i.test(d.en)), "should list state domicile");
  const backup = backupPairing(jee, matches);
  assert.ok(backup && backup.pathway.tier === "steady");
  assert.ok(isOlderCycle("2025-26"));
  assert.ok(!isOlderCycle("2026-27"));
  // Spoken closing-soon reminder fires when not already said, and skips duplicates.
  const enNote = closingSoonNote([jee], TODAY, "en", "No date mentioned here.");
  assert.match(enNote, /Deadline soon:.*PM-USP.*31 December.*5 days left/);
  assert.equal(closingSoonNote([jee], TODAY, "en", "Apply by 2026-12-31."), "");
  assert.equal(closingSoonNote([jee], TODAY, "en", "Closes 31 December."), "");
  const hiNote = closingSoonNote([jee], "2026-12-29", "hi", "कोई तारीख़ नहीं।");
  assert.match(hiNote, /जल्दी ध्यान दें:.*31 दिसंबर.*2 दिन बचे हैं/);
});
