import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanForSpeech, feesWithoutPlace, findUngrounded, isMostlyDevanagari, normaliseDigits, promisesOutcome, statesOdds } from "../src/lib/grounding.ts";
import { mergeProfiles, parseProfileLocally } from "../src/lib/profile.ts";
import { profileFromDoc, toDocFacts, yearOf } from "../src/lib/document.ts";

const FACTS = ["ट्यूशन ₹2,80,960 सालाना, NEST परीक्षा, 60% अंक, आय ₹4.5 लाख तक"];

test("figures and codes from the records pass, in either digit script", () => {
  assert.deepEqual(findUngrounded("फ़ीस ₹280960 है और NEST में ६०% चाहिए। आय 4.5 लाख तक।", FACTS), []);
  assert.deepEqual(findUngrounded("After Class 12, sit NEST.", FACTS), []);
});

test("invented figures, number words and exam codes are caught", () => {
  assert.deepEqual(findUngrounded("Fee is ₹75,000.", FACTS), ["75000"]);
  assert.deepEqual(findUngrounded("फ़ीस पचास हज़ार है", FACTS), ["हज़ार"]);
  assert.deepEqual(findUngrounded("Also try VITEEE.", FACTS), ["VITEEE"]);
});

test("speech text has no markup or links", () => {
  assert.equal(cleanForSpeech("## देखें\n- **NSP** पर https://scholarships.gov.in/x जाएँ, या iiseradmission.in"), "देखें NSP पर जाएँ, या");
  assert.equal(cleanForSpeech("BA या B.Com और M.Com"), "BA या B.Com और M.Com");
  assert.equal(normaliseDigits("१२,३४५"), "12345");
});

test("local parser reads only what is said", () => {
  const p = parseProfileLocally("Meri beti ne Haryana se 12vi non-medical mein 72% laye, aay 3 lakh hai");
  assert.deepEqual([p.class_level, p.stream, p.percent, p.state, p.annual_income_lakh, p.gender], ["12", "pcm", 72, "haryana", 3, "female"]);
  const blank = parseProfileLocally("aage kya karein?");
  assert.deepEqual([blank.class_level, blank.stream, blank.percent, blank.category], [null, null, null, null]);
});

test("Devanagari questions parse too", () => {
  const p = parseProfileLocally("बेटा १०वीं में है, ५५% आते हैं, बिहार से, खेती में रुचि");
  assert.deepEqual([p.class_level, p.percent, p.state, p.gender, p.interests], ["10", 55, "bihar", "male", ["agriculture"]]);
});

test("a nursing brochure points at the biology stream and health", () => {
  const doc = toDocFacts({ document_type: "brochure", courses: [{ name: "B.Sc. Nursing", eligibility: "10+2 with Physics, Chemistry, Biology" }] });
  const p = profileFromDoc(doc);
  assert.deepEqual([p.class_level, p.stream, p.interests], ["12", "pcb", ["health"]]);
});

test("marksheet percent is computed only from a complete table", () => {
  const row = (name: string, marks_obtained: number | null) => ({ name, marks_obtained, max_marks: 100 });
  const full = toDocFacts({ document_type: "marksheet", class_level: "12", subjects: [row("Physics", 60), row("Chemistry", 70), row("Biology", 80)] });
  assert.equal(full.percent, 70);
  assert.equal(profileFromDoc(full).stream, "pcb");
  const gap = toDocFacts({ document_type: "marksheet", class_level: "10", subjects: [row("Hindi", 60), row("Maths", null), row("Science", 80)] });
  assert.equal(gap.percent, null);
});

test("a stray leading colon is dropped, a rupee sign is not", () => {
  assert.equal(cleanForSpeech(": नमस्ते।"), "नमस्ते।");
  assert.equal(cleanForSpeech("₹600 फ़ीस"), "₹600 फ़ीस");
});

test("plain words fill gaps the model leaves, and correct a vague state", () => {
  const q = "मेरी बेटी ने बिहार से बारहवीं commerce में 60% लाए हैं, हमारी आय कम है";
  const local = parseProfileLocally(q);
  const merged = mergeProfiles({ ...local, stream: null, percent: null, state: "other", gender: null }, local);
  assert.deepEqual([merged.class_level, merged.stream, merged.percent, merged.state, merged.gender], ["12", "commerce", 60, "bihar", "female"]);
  assert.equal(mergeProfiles({ ...local, stream: "arts" }, local).stream, "arts");
});

test("one campus's fee must be told with its place", () => {
  const iti = [{ cost: "NSTI Ludhiana charges general category boys ₹1,800.", fee_only_at: ["Ludhiana", "लुधियाना"] }];
  assert.deepEqual(feesWithoutPlace("ITI की फ़ीस 1,800 रुपये है", iti), ["Ludhiana"]);
  assert.deepEqual(feesWithoutPlace("NSTI लुधियाना में फ़ीस 1800 रुपये है", iti), []);
  assert.deepEqual(feesWithoutPlace("ITI की फ़ीस वहाँ पता करें", iti), []);
  // Income slabs like "₹1 lakh" / "₹5 lakh" must never falsely match "1 in 10" or "5 year".
  const iit = [{ cost: "IIT Bombay charges ₹1,00,000 a semester. Fully waived under ₹1 lakh, two-thirds up to ₹5 lakh.", fee_only_at: ["Bombay", "बॉम्बे"] }];
  assert.deepEqual(feesWithoutPlace("About 1 in 10 got an IIT seat in 2025.", iit), []);
  assert.deepEqual(feesWithoutPlace("IIT charges ₹1,00,000 a semester.", iit), ["Bombay"]);
});

test("spoken Hindi must be Devanagari, and outcomes are not promised", () => {
  assert.ok(isMostlyDevanagari("AIIMS से B.Sc नर्सिंग का कोर्स चार साल का है और फ़ीस कम है"));
  assert.ok(!isMostlyDevanagari("Namaste, aapki beti AIIMS se nursing kar sakti hai"));
  assert.ok(promisesOutcome("You will become a commissioned officer."));
  assert.ok(!promisesOutcome("This can lead to work as a nursing officer."));
});

test("the passing year is read from a marksheet and from a question", () => {
  assert.deepEqual(["2004", "March 2004", "2003-04", "1999-2000", "1999-00", "२००४", "Roll 12", null].map((y) => yearOf(y, 2026)), [2004, 2004, 2004, 2000, 2000, 2004, null, null]);
  const doc = toDocFacts({ document_type: "marksheet", class_level: "12", year: "2004", overall_percent: 61, subjects: [] });
  assert.equal(profileFromDoc(doc).pass_year, 2004);
  const p = parseProfileLocally("Maine 2004 mein 12vi arts pass ki thi, umar 40 hai");
  assert.deepEqual([p.pass_year, p.age, p.class_level], [2004, 40, "12"]);
  assert.equal(parseProfileLocally("12vi mein hoon, 2027 mein exam hai").pass_year, null);
});

test("the spoken text must actually state the odds", () => {
  const reality = "In 2025, 1,80,422 students sat JEE Advanced for 18,160 IIT seats, about 1 in 10.";
  assert.ok(statesOdds("IIT में 18,160 सीट थीं", reality));
  assert.ok(statesOdds("लगभग 10 में से 1 को सीट मिली", reality));
  assert.ok(statesOdds("10 में से एक को सीट मिलती है", reality));
  assert.ok(!statesOdds("110 में से 1", reality));
  assert.ok(statesOdds("कुछ भी", "A certificate is not a job."));
  assert.ok(!statesOdds("2025 में प्रतियोगिता बहुत कड़ी थी", reality));
});
