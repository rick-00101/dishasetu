"use client";
/* eslint-disable @next/next/no-img-element -- the previews come from our own API route */

import { Camera, Check, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, errorKey } from "@/lib/client";
import { UI, type ErrorKey } from "@/lib/i18n";
import type { SampleId } from "@/lib/samples";
import type { DocFacts, StudentProfile, UiLang } from "@/lib/types";
import { ErrorBanner } from "./ErrorBanner";

const MAX_EDGE = 2200;
const MAX_BYTES = 4 * 1024 * 1024;
const POLL_MS = 2500;
const GIVE_UP_MS = 150_000;

type Status = { state: "queued" | "reading" } | { state: "done"; doc: DocFacts; profile: StudentProfile };
type Step = "send" | "read" | "match" | "done";
const STEPS: Step[] = ["send", "read", "match"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Phone photos are often over 4 MB; the model does not need that much detail. */
async function shrink(file: File): Promise<File> {
  if (file.type === "application/pdf") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ApiError("bad_request");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  if (!blob) throw new ApiError("bad_request");
  return new File([blob], "document.jpg", { type: "image/jpeg" });
}

export function DocumentScanner({ ui, busy, onRead }: {
  ui: UiLang; busy: boolean;
  /** Resolves when the paths for this document are on screen. */
  onRead: (doc: DocFacts, profile: StudentProfile) => Promise<void>;
}) {
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);
  const run = useRef(0);
  const last = useRef<File | SampleId | null>(null);
  useEffect(() => () => { run.current = -1; }, []);

  async function scan(source: File | SampleId) {
    const id = ++run.current;
    const stale = () => run.current !== id;
    last.current = source;
    setError(null);
    setStep("send");
    try {
      const form = new FormData();
      if (typeof source === "string") {
        form.append("sample", source);
      } else {
        const file = await shrink(source);
        if (file.size > MAX_BYTES) throw new ApiError("too_large");
        form.append("file", file);
      }
      const { job } = await api<{ job: string }>("/api/sarvam/scan", { method: "POST", body: form });
      if (stale()) return;
      setStep("read");
      const deadline = Date.now() + GIVE_UP_MS;
      let misses = 0;
      while (Date.now() < deadline) {
        await wait(POLL_MS);
        if (stale()) return;
        let s: Status;
        try {
          s = await api<Status>(`/api/sarvam/scan?job=${job}`, undefined, 20_000);
          misses = 0;
        } catch (err) {
          const k = errorKey(err);
          if ((k === "offline" || k === "timeout") && misses < 2) { misses++; continue; }
          throw err;
        }
        if (stale()) return;
        if (s.state === "done") {
          setStep("match");
          await onRead(s.doc, s.profile);
          if (!stale()) setStep("done");
          return;
        }
      }
      throw new ApiError("timeout");
    } catch (e) {
      if (!stale()) { setStep(null); setError(errorKey(e)); }
    }
  }

  const active = step !== null && step !== "done";
  const label: Record<Step, string> = { send: UI.step_send[ui], read: UI.step_read[ui], match: UI.step_match[ui], done: UI.step_done[ui] };
  const at = step === "done" ? STEPS.length : step ? STEPS.indexOf(step) : -1;

  return (
    <section aria-labelledby="scan-title" className="card p-4 sm:p-5">
      <h1 id="scan-title" className="text-[1.625rem] leading-[1.45] font-medium">{UI.scan_title[ui]}</h1>
      <p className="mb-4 text-ink-2">{UI.scan_help[ui]}</p>

      <label className={`press btn btn-primary min-h-16 w-full text-lg focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${active || busy ? "pointer-events-none opacity-55" : "cursor-pointer"}`}>
        <Camera aria-hidden strokeWidth={1.75} className="size-6" />
        {UI.upload[ui]}
        <input type="file" name="document" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" disabled={active || busy} className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void scan(f); }} />
      </label>

      <h2 className="mt-5 mb-2 font-sans text-base font-semibold">{UI.samples[ui]}</h2>
      <div className="grid grid-cols-2 gap-3">
        {([["marksheet", UI.sample_mark], ["brochure", UI.sample_bro]] as const).map(([id, name]) => (
          <button key={id} type="button" disabled={active || busy} onClick={() => scan(id)}
            className="press rounded-control border border-line bg-subtle p-2 text-left leading-[1.5] hover:border-line-strong disabled:opacity-55">
            <img src={`/api/sarvam/scan?sample=${id}`} alt="" width={620} height={877} loading="lazy" className="mb-2 h-36 w-full rounded border border-line bg-surface object-cover object-top" />
            {name[ui]}
          </button>
        ))}
      </div>

      {step && (
        <ol className="mt-5 space-y-1.5">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-2.5 ${i > at ? "text-ink-2" : ""} ${i === at ? "font-semibold" : ""}`}>
              {i < at ? <Check aria-hidden strokeWidth={2.25} className="size-5 text-brand" />
                : i === at ? <LoaderCircle aria-hidden strokeWidth={1.75} className="size-5 text-warm motion-safe:animate-spin" />
                : <span aria-hidden className="mx-1.5 size-2 rounded-full bg-line-strong" />}
              {label[s]}
            </li>
          ))}
        </ol>
      )}
      <p role="status" className="sr-only">{step ? label[step] : ""}</p>
      {error && <div className="mt-4"><ErrorBanner error={error} ui={ui} onRetry={() => last.current && scan(last.current)} /></div>}

      <p className="mt-5 text-[0.9375rem] leading-[1.7] text-ink-2">{UI.privacy[ui]}</p>
    </section>
  );
}

/** What was read, clearly marked as coming from the family's own paper. */
export function DocSummary({ doc, ui }: { doc: DocFacts; ui: UiLang }) {
  const heading = doc.institution ?? doc.board;
  return (
    <section aria-labelledby="doc-title" className="rounded-card border border-warm/35 bg-warm-soft/55 p-4 sm:p-5">
      <h2 id="doc-title" className="text-xl leading-[1.5] font-medium">{UI.doc_title[ui]}</h2>
      {heading && <p className="font-semibold">{heading}{doc.year ? `, ${doc.year}` : ""}</p>}
      {doc.percent !== null && <p>{UI.f_percent[ui]}: <span className="num font-semibold">{doc.percent}%</span></p>}
      {doc.subjects.length > 0 && (
        <table className="mt-2 w-full max-w-md">
          <tbody>
            {doc.subjects.map((s, i) => (
              <tr key={i} className="border-t border-line">
                <th scope="row" className="py-1 text-left font-normal">{s.name}</th>
                <td className="num py-1 text-right">{s.obtained ?? "?"}{s.max ? ` / ${s.max}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {doc.courses.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {doc.courses.map((c, i) => (
            <li key={i} className="py-2 leading-[1.7]">
              <p className="font-semibold">{c.name}</p>
              <p>{[c.duration, c.fee].filter(Boolean).join(", ")}</p>
              {c.eligibility && <p className="text-ink-2">{UI.doc_eligibility[ui]}: {c.eligibility}</p>}
            </li>
          ))}
        </ul>
      )}
      {doc.exams.length > 0 && <p>{UI.doc_exams[ui]}: <span translate="no">{doc.exams.join(", ")}</span></p>}
      {doc.last_date && <p>{UI.doc_last[ui]}: <span className="font-semibold">{doc.last_date}</span></p>}
      <p className="mt-2 text-[0.9375rem] leading-[1.7] text-ink-2">{UI.doc_note[ui]}</p>
    </section>
  );
}
