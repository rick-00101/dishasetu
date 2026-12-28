"use client";

import { useSyncExternalStore } from "react";
import { ERRORS, type ErrorKey } from "./i18n";
import type { UiLang } from "./types";

export class ApiError extends Error {
  constructor(readonly key: ErrorKey) { super(key); }
}
export const errorKey = (e: unknown): ErrorKey => (e instanceof ApiError ? e.key : "failed");

export async function api<T>(url: string, init?: RequestInit, timeoutMs = 45_000): Promise<T> {
  const timer = new AbortController();
  const id = setTimeout(() => timer.abort(), timeoutMs);
  const signal = init?.signal ? AbortSignal.any([init.signal, timer.signal]) : timer.signal;
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal });
  } catch (e) {
    if (init?.signal?.aborted) throw e;
    if (timer.signal.aborted) throw new ApiError("timeout");
    throw new ApiError("offline");
  } finally {
    clearTimeout(id);
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) {
    const key = data?.error;
    throw new ApiError(key && key in ERRORS ? (key as ErrorKey) : "failed");
  }
  return data;
}

export const postJson = <T,>(url: string, body: unknown, signal?: AbortSignal) =>
  api<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });

/* Language lives in localStorage and the tab in the URL, so both survive a reload. */
const EVENT = "dishasetu:view";
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("popstate", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("popstate", cb); };
}
const announce = () => window.dispatchEvent(new Event(EVENT));

let memoryLang: UiLang | null = null;
function readLang(): UiLang {
  if (memoryLang) return memoryLang;
  try {
    const v = localStorage.getItem("ds-ui");
    if (v === "hl" || v === "hi" || v === "en") return v;
  } catch { /* storage blocked */ }
  return "hl";
}
export const useUiLang = () => useSyncExternalStore(subscribe, readLang, () => "hl" as UiLang);
export function setUiLang(l: UiLang) {
  memoryLang = l;
  try { localStorage.setItem("ds-ui", l); } catch { /* storage blocked */ }
  announce();
}

export type Tab = "ask" | "scan";
const readTab = (): Tab => (new URLSearchParams(location.search).get("tab") === "scan" ? "scan" : "ask");
export const useTab = () => useSyncExternalStore(subscribe, readTab, () => "ask" as Tab);
export function setTab(t: Tab) {
  const url = new URL(location.href);
  if (t === "scan") url.searchParams.set("tab", "scan"); else url.searchParams.delete("tab");
  history.replaceState(null, "", url);
  announce();
}

export const HTML_LANG: Record<UiLang, string> = { hl: "hi-Latn", hi: "hi", en: "en-IN" };

export function formatDate(iso: string, ui: UiLang): string {
  return new Intl.DateTimeFormat(ui === "hi" ? "hi-IN-u-nu-latn" : "en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${iso}T00:00:00Z`));
}

/** Fills "{n}" style gaps in interface text. */
export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
