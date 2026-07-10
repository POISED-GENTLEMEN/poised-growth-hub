// Lightweight in-browser diagnostics collector.
//
// Captures runtime errors, console.error/warn output, and structured Shopify
// integration events into a bounded buffer. Persists to sessionStorage so a
// full-page navigation to Shopify (and back) does not wipe the trail.
//
// One-click export: JSON blob download from /debug/export.

export type DiagLevel = "error" | "warn" | "info" | "shopify" | "redirect";

export interface DiagEntry {
  t: string;              // ISO timestamp
  level: DiagLevel;
  source: string;         // "window.onerror", "console.error", "shopifyLinks", etc.
  message: string;
  data?: unknown;         // structured payload (stack, url, status, etc.)
}

const STORAGE_KEY = "pg_diagnostics_v1";
const MAX_ENTRIES = 400;

let buffer: DiagEntry[] = [];
let installed = false;

function safeSerialize(value: unknown): unknown {
  try {
    if (value instanceof Error) {
      return { name: value.name, message: value.message, stack: value.stack };
    }
    // Round-trip to strip functions / DOM nodes / cycles.
    return JSON.parse(JSON.stringify(value));
  } catch {
    try { return String(value); } catch { return "[unserializable]"; }
  }
}

function persist() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(buffer));
  } catch { /* quota / private mode — ignore */ }
}

function load() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) buffer = JSON.parse(raw);
    if (!Array.isArray(buffer)) buffer = [];
  } catch { buffer = []; }
}

export function logEvent(
  level: DiagLevel,
  source: string,
  message: string,
  data?: unknown,
) {
  const entry: DiagEntry = {
    t: new Date().toISOString(),
    level,
    source,
    message: typeof message === "string" ? message : String(message),
    data: data === undefined ? undefined : safeSerialize(data),
  };
  buffer.push(entry);
  if (buffer.length > MAX_ENTRIES) buffer.splice(0, buffer.length - MAX_ENTRIES);
  persist();
}

export function getEntries(): DiagEntry[] {
  return buffer.slice();
}

export function clearEntries() {
  buffer = [];
  persist();
}

export function getSnapshot() {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const win = typeof window !== "undefined" ? window : undefined;
  return {
    exportedAt: new Date().toISOString(),
    environment: {
      userAgent: nav?.userAgent ?? null,
      language: nav?.language ?? null,
      platform: nav?.platform ?? null,
      url: win?.location?.href ?? null,
      referrer: typeof document !== "undefined" ? document.referrer : null,
      viewport: win ? { w: win.innerWidth, h: win.innerHeight, dpr: win.devicePixelRatio } : null,
      buildMode: import.meta.env.MODE,
      buildDev: import.meta.env.DEV,
    },
    counts: {
      total: buffer.length,
      errors: buffer.filter((e) => e.level === "error").length,
      warnings: buffer.filter((e) => e.level === "warn").length,
      shopify: buffer.filter((e) => e.level === "shopify").length,
      redirects: buffer.filter((e) => e.level === "redirect").length,
    },
    entries: buffer.slice(),
  };
}

export function downloadSnapshot() {
  const snap = getSnapshot();
  const blob = new Blob([JSON.stringify(snap, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const stamp = snap.exportedAt.replace(/[:.]/g, "-");
  const a = document.createElement("a");
  a.href = url;
  a.download = `poised-diagnostics-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copySnapshotToClipboard(): Promise<boolean> {
  try {
    const text = JSON.stringify(getSnapshot(), null, 2);
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Install global listeners exactly once. Safe to call from main.tsx before
 * React mounts. Tees console.error / console.warn into the buffer while
 * preserving normal console output.
 */
export function installDiagnostics() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  load();

  window.addEventListener("error", (ev) => {
    logEvent("error", "window.onerror", ev.message || "Uncaught error", {
      filename: ev.filename,
      lineno: ev.lineno,
      colno: ev.colno,
      stack: ev.error?.stack,
    });
  });

  window.addEventListener("unhandledrejection", (ev) => {
    const reason = ev.reason;
    const message =
      reason instanceof Error ? reason.message : (typeof reason === "string" ? reason : "Unhandled promise rejection");
    logEvent("error", "unhandledrejection", message, reason);
  });

  const origErr = console.error.bind(console);
  const origWarn = console.warn.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      logEvent("error", "console.error", args.map((a) => (typeof a === "string" ? a : "")).filter(Boolean).join(" ") || "console.error", args);
    } catch { /* never break console */ }
    origErr(...args);
  };
  console.warn = (...args: unknown[]) => {
    try {
      logEvent("warn", "console.warn", args.map((a) => (typeof a === "string" ? a : "")).filter(Boolean).join(" ") || "console.warn", args);
    } catch { /* ignore */ }
    origWarn(...args);
  };

  logEvent("info", "diagnostics", "installed", {
    url: window.location.href,
    ua: navigator.userAgent,
  });
}
