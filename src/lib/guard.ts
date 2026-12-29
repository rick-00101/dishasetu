import "server-only";
import { fail } from "./sarvam";

/** Rejects oversized request bodies early based on Content-Length before parsing. */
export function checkContentLength(req: Request, maxBytes: number): Response | null {
  const raw = req.headers.get("content-length");
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fail("bad_request", 400);
  return n > maxBytes ? fail("too_large", 413) : null;
}

/**
 * Blocks cross-site browser requests. Per-minute rate limiting is removed;
 * configure Vercel Firewall / WAF rules at the edge if global throttling is needed.
 */
export function guard(req: Request): Response | null {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return fail("bad_request", 403);

  const origin = req.headers.get("origin");
  if (origin) {
    const host = (req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host") || "").toLowerCase();
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (!host || originHost !== host) return fail("bad_request", 403);
    } catch {
      return fail("bad_request", 403);
    }
  }
  return null;
}
