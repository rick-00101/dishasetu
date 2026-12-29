import { z } from "zod";
import { fail, failFrom, sarvam } from "@/lib/sarvam";
import { checkContentLength, guard } from "@/lib/guard";
import { cleanForSpeech } from "@/lib/grounding";
import { LANGUAGES, SPEECH_CODES } from "@/lib/languages";

export const maxDuration = 30;

const MAX_CHARS = 2400; // The API allows 2,500.
const body = z.object({ text: z.string().min(1).max(6000), lang: z.enum(SPEECH_CODES) });

/** Cuts at a sentence end so the voice never stops mid-word. */
function fit(text: string): string {
  if (text.length <= MAX_CHARS) return text;
  const cut = text.slice(0, MAX_CHARS);
  const end = Math.max(cut.lastIndexOf("।"), cut.lastIndexOf(". "), cut.lastIndexOf("? "));
  return end > 0 ? cut.slice(0, end + 1) : cut;
}

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const tooLarge = checkContentLength(req, 32_768);
  if (tooLarge) return tooLarge;

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("bad_request", 400);
  const { lang } = parsed.data;
  const text = fit(cleanForSpeech(parsed.data.text));
  const speaker = LANGUAGES.find((l) => l.code === lang)?.speaker;
  if (!text || !speaker) return fail("bad_request", 400);

  try {
    const res = await sarvam().textToSpeech.convert(
      {
        text,
        language_code: lang,
        model: "bulbul:v4-flash",
        speaker,
        output_audio_codec: "mp3",
        enable_preprocessing: true,
        pace: 0.95,
      },
      { timeoutInSeconds: 25, maxRetries: 1 },
    );
    const audio = res.audios[0];
    if (!audio) return fail("failed", 502);
    return Response.json({ audio, mime: "audio/mpeg" });
  } catch (err) {
    return failFrom("tts", err);
  }
}
