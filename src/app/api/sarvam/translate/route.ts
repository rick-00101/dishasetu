import { z } from "zod";
import { fail, failFrom, sarvam } from "@/lib/sarvam";
import { checkContentLength, guard } from "@/lib/guard";
import { normaliseDigits } from "@/lib/grounding";
import { LANGUAGE_CODES } from "@/lib/languages";

export const maxDuration = 60;

const body = z.object({
  texts: z.array(z.string().min(1).max(1900)).min(1).max(30),
  target: z.enum(LANGUAGE_CODES),
}).refine((b) => b.texts.reduce((n, t) => n + t.length, 0) <= 12_000);

const PARALLEL = 5;

/** A fee or date that changed in translation is worse than an English line. */
function figuresKept(source: string, translated: string): boolean {
  const figures = (t: string) => (normaliseDigits(t).match(/\d+(?:\.\d+)?/g) ?? []).sort().join(" ");
  return figures(source) === figures(translated);
}

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const tooLarge = checkContentLength(req, 64_000);
  if (tooLarge) return tooLarge;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", 400);
  const { texts, target } = parsed.data;
  if (target === "en-IN") return Response.json({ texts, untranslated: [], failed: [] });

  const out: string[] = new Array(texts.length);
  const untranslated: number[] = [];
  const failed: number[] = [];
  let firstError: unknown = null;
  let next = 0;
  async function worker() {
    while (next < texts.length) {
      const i = next++;
      try {
        const res = await sarvam().text.translate(
          {
            input: texts[i],
            source_language_code: "en-IN",
            target_language_code: target,
            model: "sarvam-translate:v1",
            mode: "formal",
            numerals_format: "international",
          },
          { timeoutInSeconds: 25, maxRetries: 2 },
        );
        if (res.translated_text && figuresKept(texts[i], res.translated_text)) out[i] = res.translated_text;
        else { out[i] = texts[i]; untranslated.push(i); }
      } catch (err) {
        firstError ??= err;
        out[i] = texts[i];
        failed.push(i);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, texts.length) }, worker));
  if (failed.length === texts.length) return failFrom("translate", firstError);
  return Response.json({ texts: out, untranslated, failed });
}
