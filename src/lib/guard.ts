import "server-only";
import { fail } from "./sarvam";

const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

/**
 * Best-effort protection for the API credits. State is per server instance, so
 * this slows casual abuse; it is not a hard quota.
 */
export function guard(req: Request, route: string, perMinute: number): Response | null {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return fail("bad_request", 403);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const key = `${route}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= perMinute) return fail("busy", 429);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now - v[v.length - 1] > WINDOW_MS) hits.delete(k);
  }
  return null;
}
