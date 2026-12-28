/**
 * Checks model prose against the records it was given. The model may explain,
 * but it may not introduce a number, an exam code or an institute code.
 */

const DEVANAGARI_ZERO = 0x0966;

export function normaliseDigits(text: string): string {
  return text
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - DEVANAGARI_ZERO))
    .replace(/(\d),(?=\d)/g, "$1");
}

function numbersIn(text: string): Set<string> {
  const found = normaliseDigits(text).match(/\d+(?:\.\d+)?/g) ?? [];
  return new Set(found.map((n) => String(Number(n))));
}

/** Class names and list positions that are safe in any reply. */
const ALWAYS_ALLOWED = new Set(["1", "2", "3", "4", "10", "11", "12"]);

const NUMBER_WORDS =
  /(?:लाख|हज़ार|हजार|करोड़|\blakhs?\b|\bcrores?\b|\bthousand\b|\bhazaa?r\b)/giu;
const DIGIT_BEFORE = /\d[\d.,]*\s*$/;

export function findUngrounded(output: string, sources: string[]): string[] {
  const allowedText = sources.join("\n");
  const allowedNumbers = numbersIn(allowedText);
  const problems: string[] = [];

  for (const n of numbersIn(output)) {
    if (!ALWAYS_ALLOWED.has(n) && !allowedNumbers.has(n)) problems.push(n);
  }

  // "पचास हज़ार" carries a figure without digits, so the check above misses it.
  const plain = normaliseDigits(output);
  for (const m of plain.matchAll(NUMBER_WORDS)) {
    if (!DIGIT_BEFORE.test(plain.slice(0, m.index))) problems.push(m[0]);
  }

  for (const code of output.match(/\b[A-Z][A-Z-]{2,}\b/g) ?? []) {
    if (!allowedText.includes(code)) problems.push(code);
  }
  return [...new Set(problems)];
}

/** A fee that belongs to one campus must be told with that campus. */
export function feesWithoutPlace(output: string, records: { cost: string; fee_only_at: string[] }[]): string[] {
  const said = numbersIn(output);
  return records.flatMap((r) => {
    if (r.fee_only_at.length === 0 || r.fee_only_at.some((place) => output.toLowerCase().includes(place.toLowerCase()))) return [];
    // Skip income-waiver slabs like "₹1 lakh" / "₹5 lakh" so they never falsely match "1 in 10".
    const fees = (normaliseDigits(r.cost).match(/₹\s?\d+(?:\.\d+)?(?!\s*(?:lakh|crore|लाख|करोड़))/gi) ?? [])
      .map((f) => String(Number(f.replace(/[^\d.]/g, ""))))
      .filter((f) => Number(f) >= 100);
    return fees.some((f) => said.has(f)) ? [r.fee_only_at[0]] : [];
  });
}

/** Schemes and institutes named in the reply that belong to some other path. */
export function foreignNames(output: string, own: string, known: string[]): string[] {
  const flat = (x: string) => x.toLowerCase().replace(/\s+/g, " ");
  const said = flat(output);
  return [...new Set(known)].filter((n) => n.length > 5 && said.includes(flat(n)) && !flat(own).includes(flat(n)));
}

/** True when at least one of the official odds figures is actually said. */
export function statesOdds(output: string, reality: string): boolean {
  const said = numbersIn(output);
  if ([...numbersIn(reality)].some((n) => n.length >= 5 && said.has(n))) return true;
  // Some paths carry a plain warning without odds; there is nothing to check then.
  if (!/1 in \d+/.test(reality) && ![...numbersIn(reality)].some((n) => n.length >= 5)) return true;
  const ratio = normaliseDigits(reality).match(/1 in (\d+)/)?.[1];
  return ratio !== undefined && new RegExp(`(?:1|one) in ${ratio}\\b|(?<!\\d)${ratio} में से (?:1(?!\\d)|एक|सिर्फ़ 1|केवल 1)`, "i").test(normaliseDigits(output));
}

/** True when most letters are Devanagari; exam names may stay in Latin. */
export function isMostlyDevanagari(text: string): boolean {
  const deva = text.match(/[\u0900-\u097F]/g)?.length ?? 0;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return deva > latin * 2;
}

/** Wording that promises an outcome nobody can guarantee. */
const PROMISES = /\byou will (?:become|get|be selected)\b|guarantee|\bpakk[aiy] naukri|naukri mil jaa?y?egi|पक्की नौकरी|नौकरी मिल जाएगी|काम जल्दी मिल|नौकरी मिलेगी|गारंटी/i;
export const promisesOutcome = (text: string) => PROMISES.test(text);

/** Bulbul reads text literally, so markup and links are removed first. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    // Lower case only: "B.Com" is a degree, not a web address.
    .replace(/\b(?:[a-z0-9-]+\.)+(?:gov|nic|ac|edu|org|com|in)\b(?:\/\S*)?/g, "")
    .replace(/\s*\(\s*\)/g, "")
    .replace(/^\s*(?:[-•*]|#{1,6}|\d+[.)])\s+/gm, "")
    .replace(/[*_`#>|~]/g, "")
    .replace(/\s+/g, " ")
    // Structured replies sometimes start with a stray ": ".
    .replace(/^[\s:;,.\u2013\u2014-]+/, "")
    .trim();
}
