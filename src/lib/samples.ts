export const SAMPLES = {
  marksheet: { file: "marksheet-10.png", mime: "image/png" },
  brochure: { file: "brochure-en.png", mime: "image/png" },
} as const;
export type SampleId = keyof typeof SAMPLES;
export const isSampleId = (v: unknown): v is SampleId => typeof v === "string" && Object.hasOwn(SAMPLES, v);
