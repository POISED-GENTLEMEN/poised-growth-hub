#!/usr/bin/env node
/**
 * Browser-based audit of the Shopify → Lovable redirect chain.
 *
 * Unlike an HTTP-header check, this drives a headless Chromium so it follows
 * every hop the user's browser would: 3xx redirects, meta-refresh, JS
 * `location.replace`, AND Lovable's client-side <RedirectGate>. The final
 * URL after `networkidle` + a short settle is what the user actually sees,
 * and that's what we assert against.
 *
 * Pass criteria: final URL is on poisedgentlemen.com AND its pathname starts
 * with the expected Lovable route (case-insensitive, trailing-slash tolerant).
 *
 * /products/<handle> and /cart on myshopify.com are audited as INFO only —
 * live checkout uses the Storefront API (→ shop.app / /checkouts/*), which
 * is verified separately.
 *
 * Usage:
 *   node scripts/audit-shopify-redirects.mjs
 *   node scripts/audit-shopify-redirects.mjs --json
 *
 * Requires Playwright's Python bindings (pre-installed in the sandbox).
 * Related: scripts/audit-product-themes.mjs (verifies product theme).
 */

import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const JSON_OUT = process.argv.includes("--json");
const SHOP = process.env.SHOPIFY_DOMAIN || "poised-growth-hub-rfqhl.myshopify.com";
const LOVABLE = "https://poisedgentlemen.com";

const REDIRECTS = [
  { path: "/", expect: "/" },
  // /pages/* (from live sitemap audit)
  { path: "/pages/codex", expect: "/codex/" },
  { path: "/pages/about", expect: "/about/" },
  { path: "/pages/contact", expect: "/contact/" },
  { path: "/pages/programs", expect: "/programs/" },
  { path: "/pages/moms-mentors", expect: "/for-moms-mentors/" },
  { path: "/pages/data-sharing-opt-out", expect: "/legal/" },
  // Legacy /pages/* handles kept in map for backwards compat
  { path: "/pages/essence", expect: "/essence/" },
  { path: "/pages/schools", expect: "/schools/" },
  // /collections/*
  { path: "/collections/all", expect: "/shop/" },
  { path: "/collections/frontpage", expect: "/shop/" },
  { path: "/collections/essence", expect: "/essence/" },
  { path: "/collections/essence-collection", expect: "/essence/" },
  { path: "/collections/essence-collection-mens-cologne-balms", expect: "/essence/" },
  { path: "/collections/young-g", expect: "/shop/" },
  // /blogs/* → /codex/ (prefix rule; representative slug + index)
  { path: "/blogs/news", expect: "/codex/" },
  { path: "/blogs/the-journey-to-poise", expect: "/codex/" },
  // Search
  { path: "/search?q=cologne", expect: "/search/" },
  // Catch-all fallback: any unmapped URL must land on the Lovable homepage
  // Intentional catch-all probes: Shopify's myshopify domain 404s first (path
  // is lost via meta-refresh), so landing on Lovable's /404/ is the correct,
  // passing behavior for these two synthetic paths.
  { path: "/pages/nonexistent-fallback-check", expect: "/404/" },
  { path: "/collections/nonexistent-fallback-check", expect: "/404/" },
];

// Informational only — live checkout uses shop.app via the Storefront API,
// and /checkout on myshopify.com only 302s to shop.app when a cart exists
// (empty-cart visits fall through to the Liquid redirect, which is harmless).
const INFO = [
  { path: "/products/blue-harmony-inspired-by-bleu-de-chanel", kind: "product" },
  { path: "/cart", kind: "cart" },
  { path: "/checkout", kind: "checkout" },
  // Landing destinations linked from /shop/ — MUST stay on Shopify (no Lovable equivalent).
  { path: "/collections/poised-young-gentlemen", kind: "collection-landing", mustStayOnShopify: true },
  { path: "/collections/bundles-subscribe-save", kind: "collection-landing", mustStayOnShopify: true },
];

const py = `
import asyncio, json, sys
from playwright.async_api import async_playwright

SHOP = ${JSON.stringify(`https://${SHOP}`)}
CASES = json.loads(${JSON.stringify(JSON.stringify({ REDIRECTS, INFO }))})

HARD_TIMEOUT_S = 30  # hard wall-clock ceiling per URL

async def _visit_once(ctx, path):
    page = await ctx.new_page()
    try:
        await page.goto(SHOP + path, wait_until="domcontentloaded", timeout=20000)
        try:
            await page.wait_for_load_state("load", timeout=6000)
        except Exception:
            pass
        await page.wait_for_timeout(1500)
        return {"final": page.url, "title": await page.title(), "error": None}
    finally:
        await page.close()

async def visit(ctx, path, retries=1):
    last_err = None
    for attempt in range(retries + 1):
        try:
            return await asyncio.wait_for(_visit_once(ctx, path), timeout=HARD_TIMEOUT_S)
        except asyncio.TimeoutError:
            last_err = f"hard-timeout after {HARD_TIMEOUT_S}s"
        except Exception as e:
            last_err = str(e).splitlines()[0]
    return {"final": None, "title": "", "error": last_err}

async def main():
    results = {"redirects": [], "info": []}
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={"width": 1280, "height": 1800})
        total = len(CASES["REDIRECTS"]) + len(CASES["INFO"])
        i = 0
        for c in CASES["REDIRECTS"]:
            i += 1
            print(f"[{i}/{total}] {c['path']} ...", file=sys.stderr, flush=True)
            r = await visit(ctx, c["path"])
            results["redirects"].append({**c, **r})
            print(f"    → {r['final'] or ('ERR: ' + str(r['error']))}", file=sys.stderr, flush=True)
        for c in CASES["INFO"]:
            i += 1
            print(f"[{i}/{total}] {c['path']} ...", file=sys.stderr, flush=True)
            r = await visit(ctx, c["path"])
            results["info"].append({**c, **r})
            print(f"    → {r['final'] or ('ERR: ' + str(r['error']))}", file=sys.stderr, flush=True)
        await b.close()
    print(json.dumps(results))

asyncio.run(main())
`;

const dir = mkdtempSync(join(tmpdir(), "shopify-audit-"));
const pyPath = join(dir, "run.py");
writeFileSync(pyPath, py);

const OVERALL_TIMEOUT_MS = 5 * 60 * 1000; // 5min ceiling for the whole run
const result = await new Promise((resolve, reject) => {
  const proc = spawn("python3", ["-u", pyPath], { stdio: ["ignore", "pipe", "inherit"] });
  let out = "";
  proc.stdout.on("data", (d) => (out += d));
  const killer = setTimeout(() => {
    proc.kill("SIGKILL");
    reject(new Error(`overall timeout after ${OVERALL_TIMEOUT_MS / 1000}s`));
  }, OVERALL_TIMEOUT_MS);
  proc.on("close", (code) => {
    clearTimeout(killer);
    if (code !== 0) return reject(new Error(`playwright exited ${code}`));
    try { resolve(JSON.parse(out.trim().split("\n").pop())); }
    catch (e) { reject(new Error(`bad JSON from playwright:\n${out}`)); }
  });
});

function pathnameOf(u) {
  try { const x = new URL(u); return { origin: x.origin, pathname: x.pathname.toLowerCase() }; }
  catch { return { origin: "", pathname: "" }; }
}

function passes(final, expect) {
  if (!final) return false;
  const { origin, pathname } = pathnameOf(final);
  if (origin !== LOVABLE) return false;
  const wanted = expect.toLowerCase().replace(/\/+$/, "");
  const got = pathname.replace(/\/+$/, "");
  if (wanted === "") return got === "";
  return got === wanted || got.startsWith(wanted + "/");
}

const evaluated = {
  redirects: result.redirects.map((r) => ({ ...r, ok: passes(r.final, r.expect) })),
  info: result.info.map((r) => {
    if (r.mustStayOnShopify) {
      const { origin } = pathnameOf(r.final || "");
      const shopifyOrigins = new Set([
        `https://${SHOP}`, "https://shop.app", "https://checkout.shopify.com",
      ]);
      return { ...r, ok: shopifyOrigins.has(origin) };
    }
    return { ...r, ok: null };
  }),
};

if (JSON_OUT) {
  console.log(JSON.stringify(evaluated, null, 2));
  const failed = evaluated.redirects.filter((r) => !r.ok).length
    + evaluated.info.filter((r) => r.ok === false).length;
  process.exit(failed === 0 ? 0 : 1);
}

console.log(`\nBrowser-audit of ${SHOP} → ${LOVABLE}\n`);
console.log("── Non-product URLs (final rendered URL must be a Lovable route) ──");
for (const r of evaluated.redirects) {
  const mark = r.ok ? "✅" : "❌";
  console.log(`${mark}  ${r.path}   →   ${r.final || "(no load: " + r.error + ")"}`);
  if (!r.ok) console.log(`     expected pathname to start with: ${r.expect}`);
}

console.log("\n── Informational (live checkout uses Storefront API → shop.app) ──");
for (const r of evaluated.info) {
  const mark = r.mustStayOnShopify ? (r.ok ? "✅" : "❌") : "ℹ️ ";
  console.log(`${mark}  [${r.kind}]  ${r.path}   →   ${r.final || "(err)"}`);
}

const failed = evaluated.redirects.filter((r) => !r.ok).length
  + evaluated.info.filter((r) => r.ok === false).length;

console.log("");
if (failed === 0) {
  console.log("🎉 All redirects land on the expected Lovable route.");
} else {
  console.log(`⚠️  ${failed} URL(s) need attention.`);
  process.exit(1);
}
