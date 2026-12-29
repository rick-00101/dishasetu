import { fail, failFrom, sarvam } from "@/lib/sarvam";
import { checkContentLength, guard } from "@/lib/guard";

export const maxDuration = 30;

const MAX_BYTES = 4 * 1024 * 1024;
const AUDIO = /^(?:audio|video)\/(webm|mp4|ogg|mpeg|wav|x-wav|aac|x-m4a)$/;

/** Exam and scheme names families say in the middle of Hindi. Max 50 terms. */
const KEYTERMS = [
  "IISER", "NISER", "NEST", "IAT", "ISI", "CUET", "ICAR", "NDRI", "NID", "NIFT", "NIFTEE", "IIT Madras",
  "BS Data Science", "CLAT", "NLU", "NDA", "UPSC", "AIIMS", "B.Sc Nursing", "NCHM JEE", "IGNOU", "CIPET",
  "polytechnic", "ITI", "RIE", "B.Sc B.Ed", "NSP", "OTR", "PM-USP", "INSPIRE", "Pragati", "NCERT", "SWAYAM",
  "NPTEL", "non-medical", "medical", "PCM", "PCB", "commerce", "arts", "marksheet", "scholarship", "hostel",
  "Haryana", "Himachal", "Rajasthan", "Bihar", "Punjab",
];

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const tooLarge = checkContentLength(req, MAX_BYTES + 256 * 1024);
  if (tooLarge) return tooLarge;

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("audio");
  } catch {
    return fail("bad_request", 400);
  }
  if (!(file instanceof File)) return fail("bad_request", 400);
  if (file.size > MAX_BYTES) return fail("too_large", 413);
  if (file.size < 1000) return fail("no_speech", 422);

  // Browsers send "audio/webm;codecs=opus"; the API matches on the bare type.
  const type = file.type.split(";")[0];
  const ext = type.match(AUDIO)?.[1];
  if (!ext) return fail("bad_request", 415);

  try {
    const res = await sarvam().speechToText.transcribe(
      {
        file: { data: await file.arrayBuffer(), filename: `question.${ext}`, contentType: type },
        model: "saaras:v4",
        mode: "codemix",
        keyterms: KEYTERMS,
      },
      { timeoutInSeconds: 25, maxRetries: 1 },
    );
    const transcript = res.transcript?.trim();
    if (!transcript) return fail("no_speech", 422);
    return Response.json({ transcript, language_code: res.language_code ?? null });
  } catch (err) {
    return failFrom("stt", err);
  }
}
