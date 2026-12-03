import { randomBytes } from "node:crypto";
import type { Request, RequestHandler } from "express";
import { requireSameOriginJson } from "./account";
import { configuredOrigins } from "./deployment-origins";
const publishedOrigins = configuredOrigins();

// Process-local fail-closed budgets. Never trust X-Forwarded-For for quota identity.
export const GUEST_LIMITS = { ipMinute: 8, visitorMinute: 6, ipDay: 40, visitorDay: 24, globalMinute: 60, globalDay: 200, tokenDay: 2_000_000, concurrent: 6 };
const loopback = (host: string) => ["localhost", "127.0.0.1", "[::1]", "::1", "::ffff:127.0.0.1"].includes(host.toLowerCase());
function expectedOrigin(req: Request): string | null {
  const trusted = loopback(req.socket.remoteAddress ?? "");
  const host = trusted ? req.get("x-forwarded-host") ?? req.get("host") : req.get("host");
  const proto = trusted ? req.get("x-forwarded-proto") ?? (req.secure ? "https" : "http") : req.secure ? "https" : "http";
  if (!host || /[\s,/@\\]/.test(host) || !["http", "https"].includes(proto)) return null;
  try {
    const url = new URL(`${proto}://${host}`);
    if (proto !== "https" && !(trusted && loopback(url.hostname))) return null;
    return url.origin;
  } catch { return null; }
}
export const guestOrigin: RequestHandler = (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "POST") {
    requireSameOriginJson(req, res, next); return;
  }
  const expected = expectedOrigin(req);
  const origin = req.get("origin");
  const trusted = (value: string) => value === expected || publishedOrigins.has(value);
  let matches = false;
  if (origin) {
    try { matches = new URL(origin).origin === origin && trusted(origin); } catch {}
  } else {
    matches = Boolean(expected && req.get("sec-fetch-site") === "same-origin");
    try { matches ||= trusted(new URL(req.get("referer") ?? "").origin); } catch {}
  }
  if (!matches || ["cross-site", "same-site"].includes(req.get("sec-fetch-site") ?? "")) {
    res.status(403).json({ error: "Guest requests must come from the same CareerOS origin." }); return;
  }
  next();
};
export function guestBudget(): RequestHandler {
  const windows = new Map<string, { count: number; reset: number }>();
  let inFlight = 0;
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, window] of windows) if (window.reset <= now) windows.delete(key);
    const ip = req.socket.remoteAddress ?? "unknown";
    const cookie = /(?:^|;\s*)careeros_guest=([a-f0-9]{32})(?:;|$)/.exec(req.get("cookie") ?? "");
    const visitor = cookie?.[1] ?? randomBytes(16).toString("hex");
    if (!cookie) res.append("Set-Cookie", `careeros_guest=${visitor}; Path=/api/guest; HttpOnly; SameSite=Strict; Max-Age=86400${(expectedOrigin(req)?.startsWith("https:") || publishedOrigins.has(req.get("origin") ?? "") || (() => { try { return publishedOrigins.has(new URL(req.get("referer") ?? "").origin); } catch { return false; } })()) ? "; Secure" : ""}`);
    // Status does not spend model budget, but is still rate limited by IP.
    const checks: [string, number, number, number][] = [[`status:${ip}`, 60, 60_000, 1]];
    if (req.method === "POST") {
      // UTF-8 bytes are a conservative input-token upper bound; cover both existing
      // tool attempts and maximum output, including Nox's 4096-token response.
      const tokens = 2 * Buffer.byteLength(JSON.stringify(req.body)) + 8192;
      checks.push([`ip:m:${ip}`, GUEST_LIMITS.ipMinute, 60_000, 1], [`visitor:m:${visitor}`, GUEST_LIMITS.visitorMinute, 60_000, 1],
        [`ip:d:${ip}`, GUEST_LIMITS.ipDay, 86_400_000, 1], [`visitor:d:${visitor}`, GUEST_LIMITS.visitorDay, 86_400_000, 1],
        ["global:m", GUEST_LIMITS.globalMinute, 60_000, 1], ["global:d", GUEST_LIMITS.globalDay, 86_400_000, 1], ["tokens:d", GUEST_LIMITS.tokenDay, 86_400_000, tokens]);
    }
    if (windows.size >= 10_000 || (req.method === "POST" && inFlight >= GUEST_LIMITS.concurrent) || checks.some(([key, max, , cost]) => (windows.get(key)?.count ?? 0) + cost > max)) {
      res.setHeader("Retry-After", "60"); res.status(429).json({ error: "Guest AI limit reached. Please wait and try again later." }); return;
    }
    for (const [key, , duration, cost] of checks) {
      const window = windows.get(key) ?? { count: 0, reset: now + duration };
      window.count += cost; windows.set(key, window);
    }
    if (req.method === "POST") {
      inFlight++;
      let released = false;
      const release = () => { if (!released) { released = true; inFlight--; } };
      res.once("finish", release); res.once("close", release);
    }
    next();
  };
}
