import { readFile } from "node:fs/promises";
import path from "node:path";
import { fail, failFrom, sarvam } from "@/lib/sarvam";
import { checkContentLength, guard } from "@/lib/guard";
import { profileFromDoc, toDocFacts } from "@/lib/document";
import { isSampleId, SAMPLES } from "@/lib/samples";

export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // Common serverless body limit; the page shrinks photos first.
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };
const JOB_ID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

const text = (description: string) => ({ type: "string", description });
const number = (description: string) => ({ type: "number", description });

/** Name, roll number, date of birth and parents' names are left out on purpose. */
const SCHEMA = {
  type: "object",
  properties: {
    document_type: { type: "string", enum: ["marksheet", "brochure", "other"], description: "marksheet for a school exam result, brochure for a college or course admission notice, other for anything else" },
    class_level: { type: "string", enum: ["10", "12"], description: "Marksheet only: the class of the exam. Secondary is 10, Senior Secondary or Intermediate is 12" },
    board: text("Marksheet only: name of the examination board"),
    year: text("Year the exam was held or passed, or the academic session, as printed. Look for it near the exam title, not in the date of birth or the issue date"),
    overall_percent: number("Marksheet only: overall percentage, only if it is printed"),
    subjects: {
      type: "array",
      description: "Marksheet only: one row per subject. Do not include the total row",
      items: { type: "object", properties: { name: text("Subject name in English"), marks_obtained: number("Total marks obtained in this subject"), max_marks: number("Maximum marks for this subject") } },
    },
    institution_name: text("Brochure only: name of the college or university"),
    courses: {
      type: "array",
      description: "Brochure only: one row per course offered",
      items: { type: "object", properties: { name: text("Course name"), duration: text("Course length as printed"), fee: text("Fee exactly as printed, with its period"), eligibility: text("Minimum qualification and marks as printed") } },
    },
    entrance_exams: { type: "array", description: "Brochure only: entrance exams named", items: { type: "string" } },
    last_date: text("Brochure only: last date to apply, as printed"),
  },
};

async function sampleFile(id: keyof typeof SAMPLES) {
  const s = SAMPLES[id];
  return { data: await readFile(path.join(process.cwd(), "data", "samples", s.file)), filename: s.file, contentType: s.mime };
}

/** Starts a job. Body: `file`, or `sample` for one of the bundled documents. */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const tooLarge = checkContentLength(req, MAX_BYTES + 256 * 1024);
  if (tooLarge) return tooLarge;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("bad_request", 400);
  }
  try {
    const sample = form.get("sample");
    const file = form.get("file");
    let upload: { data: Buffer | ArrayBuffer; filename: string; contentType: string };
    if (isSampleId(sample)) {
      upload = await sampleFile(sample);
    } else if (file instanceof File) {
      if (file.size > MAX_BYTES) return fail("too_large", 413);
      const ext = TYPES[file.type];
      if (!ext || file.size === 0) return fail("bad_request", 415);
      // The original file name can contain a student's name, so it is not sent.
      upload = { data: await file.arrayBuffer(), filename: `document.${ext}`, contentType: file.type };
    } else {
      return fail("bad_request", 400);
    }
    const job = await sarvam().docAi.extract(
      {
        file: [upload],
        schema: JSON.stringify(SCHEMA),
        model: "sarvam-vision-v1",
        language: sample === "brochure" ? "en-IN" : "hi-IN",
        output_format: "json",
        auto_orient: true,
      },
      { timeoutInSeconds: 45, maxRetries: 1 },
    );
    return Response.json({ job: job.job_id });
  } catch (err) {
    return failFrom("scan", err);
  }
}

/** `?job=` polls a job. `?sample=` serves the bundled image for preview. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;

  const sample = params.get("sample");
  if (isSampleId(sample)) {
    const s = await sampleFile(sample);
    return new Response(new Uint8Array(s.data), {
      headers: { "Content-Type": s.contentType, "Cache-Control": "public, max-age=86400" },
    });
  }

  const blocked = guard(req);
  if (blocked) return blocked;
  const job = params.get("job");
  if (!job || !JOB_ID.test(job)) return fail("bad_request", 400);

  try {
    const status = await sarvam().docAi.getStatus(job, {}, { timeoutInSeconds: 15 });
    const state = status.status.toLowerCase();
    if (state === "failed" || state === "rejected") return fail("unreadable", 422);
    if (state !== "completed" && state !== "partially_completed") {
      return Response.json({ state: state === "pending" || state === "accepted" ? "queued" : "reading" });
    }
    const results = await sarvam().docAi.getResults(job, {}, { timeoutInSeconds: 15 });
    const raw = "result" in results ? (results.result as unknown) : null;
    if (!raw || typeof raw !== "object") return fail("unreadable", 422);
    const doc = toDocFacts(raw as Record<string, unknown>);
    if (doc.subjects.length === 0 && doc.courses.length === 0 && doc.percent === null) return fail("unreadable", 422);
    return Response.json({ state: "done", doc, profile: profileFromDoc(doc) });
  } catch (err) {
    return failFrom("scan", err);
  }
}
