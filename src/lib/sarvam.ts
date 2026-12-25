import "server-only";
import { SarvamAIClient, SarvamAIError, SarvamAITimeoutError } from "sarvamai";

let client: SarvamAIClient | null = null;

export class MissingKeyError extends Error {}

export function sarvam(): SarvamAIClient {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new MissingKeyError("SARVAM_API_KEY is not set");
  client ??= new SarvamAIClient({ apiSubscriptionKey: key });
  return client;
}

export type ErrorCode =
  | "bad_request" | "too_large" | "busy" | "not_configured" | "timeout" | "no_speech" | "unreadable" | "failed";

export function fail(code: ErrorCode, status: number): Response {
  return Response.json({ error: code }, { status });
}

/** Safe to log: a status or an error type, never the request or reply. */
export function reasonOf(err: unknown): string {
  if (err instanceof SarvamAITimeoutError) return "timeout";
  if (err instanceof SarvamAIError) return err.statusCode ? `status ${err.statusCode}` : "no response";
  return err instanceof Error ? err.name : "unknown error";
}

/** Maps SDK errors to a code the page can explain. Never forwards raw bodies. */
export function failFrom(route: string, err: unknown): Response {
  if (err instanceof MissingKeyError) return fail("not_configured", 503);
  if (err instanceof SarvamAITimeoutError) return fail("timeout", 504);
  if (err instanceof SarvamAIError) {
    console.error(`[${route}] Sarvam returned ${err.statusCode ?? "no status"}`);
    if (err.statusCode === 429) return fail("busy", 429);
    if (err.statusCode === 401 || err.statusCode === 403) return fail("not_configured", 503);
    if (err.statusCode === 413) return fail("too_large", 413);
    return fail("failed", 502);
  }
  console.error(`[${route}] ${err instanceof Error ? err.name : "unknown error"}`);
  return fail("failed", 500);
}
