import express, { type Express, type Request, type Response, type RequestHandler } from "express";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { AccountConflict, type AccountRepository, type AccountUser } from "./account-repository";
import { configuredOrigins } from "./deployment-origins";

export const ACCOUNT_COOKIE = "careeros_session";
export const AVATARS = new Set(["orbit", "comet", "eclipse", "prism", "peak", "tide"]);
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const object = (value: unknown): Record<string, unknown> | null => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const username = (value: unknown): string | null => typeof value === "string" && /^[a-zA-Z0-9_-]{3,32}$/.test(value.trim()) ? value.trim() : null;
const email = (value: unknown): string | null => typeof value === "string" && value.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim().toLowerCase() : null;
const workspaceKeys = new Set(["careeros.v1", "careeros.extras.v2", "careeros.setup.v1", "careeros.journey.v1"]);
function validWorkspaceKey(key: string): boolean {
  if (workspaceKeys.has(key)) return true;
  if (key.length > 512) return false;
  const match = /^(?:careeros\.radar\.(?:types|reminders)\.v2|careeros\.(?:identity-studio|internship-tracker):v1):(.+)$/.exec(key);
  if (!match) return false;
  try {
    const name = decodeURIComponent(match[1]);
    return name.length > 0 && name.length <= 128 && !/[\u0000-\u001f\u007f]/.test(name) && encodeURIComponent(name) === match[1];
  } catch { return false; }
}
const password = (value: unknown): value is string => typeof value === "string" && value.length >= 8 && value.length <= 128 && Buffer.byteLength(value) <= 512;
const loopback = (host: string) => ["localhost", "127.0.0.1", "[::1]", "::1"].includes(host.toLowerCase());
// Public deployment is reached through a separate ingress; its internal Host is
// not the browser's origin. Accept only explicitly configured HTTPS origins,
// never wildcard domains, arbitrary forwarded values, or an echoed Origin.
const publishedOrigins = configuredOrigins();
function browserOrigin(req: Request): string | null {
  // The platform rebases Host and supplies the browser host/protocol in forwarding headers.
  // Forwarding headers are used only from a loopback ingress, never from arbitrary peers.
  const trustedIngress = loopback(req.socket.remoteAddress ?? "") || req.socket.remoteAddress === "::ffff:127.0.0.1";
  const host = trustedIngress ? req.get("x-forwarded-host") ?? req.get("host") : req.get("host");
  const forwardedProto = trustedIngress ? req.get("x-forwarded-proto") : undefined;
  if (!host || /[\s,/@\\]/.test(host) || (forwardedProto && !["http", "https"].includes(forwardedProto))) return null;
  try {
    const url = new URL(`${forwardedProto ?? (req.secure ? "https" : "http")}://${host}`);
    if (url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch { return null; }
}
function localHttp(req: Request): boolean {
  // The plaintext-cookie exception requires the browser itself to be on the
  // matching HTTP loopback origin, not just an HTTP hop behind a public proxy.
  const origin = browserOrigin(req);
  if (!origin || req.get("origin") !== origin) return false;
  const url = new URL(origin);
  return url.protocol === "http:" && loopback(url.hostname) && (loopback(req.socket.remoteAddress ?? "") || req.socket.remoteAddress === "::ffff:127.0.0.1");
}
export const requireSameOriginJson: RequestHandler = (req, res, next) => {
  if (!req.is("application/json") || !object(req.body)) {
    res.status(400).json({ error: "Send a valid JSON object with Content-Type application/json." }); return;
  }
  const origin = req.get("origin");
  const expected = browserOrigin(req);
  // Secure-by-default public requests can arrive internally over HTTP; compare external
  // host and require HTTPS, without relying on NODE_ENV or internal req.secure.
  let matches = false;
  try {
    const actual = origin ? new URL(origin) : null;
    const target = expected ? new URL(expected) : null;
    matches = Boolean(actual && origin === actual.origin && (
      publishedOrigins.has(actual.origin) ||
      (target && actual.host === target.host && actual.protocol === (localHttp(req) ? "http:" : "https:"))
    ));
  } catch { /* Fail closed. */ }
  if (!matches || req.get("sec-fetch-site") === "cross-site") {
    res.status(403).json({ code: "CAREEROS_ORIGIN_REJECTED", error: "This request must come from the same CareerOS origin." }); return;
  }
  next();
};
function sessionToken(req: Request): string | null {
  const values = (req.get("cookie") ?? "").split(";").map((part) => part.trim()).filter((part) => part.startsWith(`${ACCOUNT_COOKIE}=`));
  if (values.length !== 1) return null;
  const token = values[0].slice(ACCOUNT_COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(token) ? token : null;
}
function setCookie(req: Request, res: Response, token: string, clear = false): void {
  const attributes = [`${ACCOUNT_COOKIE}=${token}`, "Path=/", "HttpOnly", `Max-Age=${clear ? 0 : SESSION_MS / 1000}`];
  if (clear) attributes.push("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  if (localHttp(req)) attributes.push("SameSite=Lax");
  else attributes.push("Secure", "SameSite=None", "Partitioned");
  res.setHeader("Set-Cookie", attributes.join("; "));
}
function derive(value: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(value, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, result) => error ? reject(error) : resolve(result)));
}
export async function hashPassword(value: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$16384$8$1$${salt}$${(await derive(value, salt)).toString("hex")}`;
}
export async function verifyPassword(value: string, encoded: string): Promise<boolean> {
  const parts = encoded.split("$");
  if (parts.length !== 6 || parts.slice(0, 4).join("$") !== "scrypt$16384$8$1" || !/^[a-f0-9]{32}$/.test(parts[4]) || !/^[a-f0-9]{128}$/.test(parts[5])) return false;
  return timingSafeEqual(await derive(value, parts[4]), Buffer.from(parts[5], "hex"));
}
const dummyHash = `scrypt$16384$8$1$${"0".repeat(32)}$${"0".repeat(128)}`;

export function attachAccounts(app: Express, repository: AccountRepository): { requireAccount: RequestHandler } {
  const asyncRoute = (handler: (req: Request, res: Response) => Promise<void>): RequestHandler => (req, res) => {
    void handler(req, res).catch((error: unknown) => {
      if (res.headersSent) return;
      if (error instanceof AccountConflict) res.status(409).json({ error: "That email or username is already in use." });
      else res.status(503).json({ error: "Account service is temporarily unavailable. Please try again." });
    });
  };
  const authenticate = async (req: Request): Promise<AccountUser | null> => {
    const token = sessionToken(req);
    return token ? repository.getSession(tokenHash(token), new Date()) : null;
  };
  const requireAccount: RequestHandler = (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    void authenticate(req).then((user) => {
      if (!user) { res.status(401).json({ error: "Please log in to continue." }); return; }
      res.locals.accountUser = user;
      next();
    }).catch(() => res.status(503).json({ error: "Account service is temporarily unavailable. Please try again." }));
  };
  const windows = new Map<string, { count: number; resetAt: number }>();
  const limit = (group: string, maximum: number): RequestHandler => (req, res, next) => {
    const now = Date.now();
    for (const [key, value] of windows) if (value.resetAt <= now) windows.delete(key);
    const key = `${group}:${req.socket.remoteAddress ?? "unknown"}`;
    const window = windows.get(key) ?? { count: 0, resetAt: now + 600_000 };
    if (window.count >= maximum || (!windows.has(key) && windows.size >= 10_000)) {
      res.setHeader("Retry-After", String(Math.max(1, Math.ceil((window.resetAt - now) / 1000))));
      res.status(429).json({ error: "Too many account requests. Please wait a few minutes." }); return;
    }
    window.count++; windows.set(key, window); next();
  };
  app.use("/api/account", (_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
  // Account/workspace parser has a higher bounded limit than the original AI parser.
  app.use("/api/account", express.json({ limit: "1mb", strict: true }));
  const issueSession = async (req: Request, res: Response, user: AccountUser): Promise<void> => {
    const previous = sessionToken(req);
    const token = randomBytes(32).toString("hex");
    await repository.createSession(tokenHash(token), user.id, new Date(Date.now() + SESSION_MS));
    // Persist the replacement before revoking an existing valid session. Never retry
    // either write blindly: a service failure may have an ambiguous commit result.
    if (previous) await repository.deleteSession(tokenHash(previous));
    setCookie(req, res, token);
    res.json({ user: { id: user.id, username: user.username, email: user.email, avatar: user.avatar } });
  };
  // Keep the shared-peer cap: unverified X-Forwarded-For must never bypass abuse
  // controls. Reject foreign origins before they can exhaust an ingress's budget.
  app.post("/api/account/register", requireSameOriginJson, limit("credentials", 20), asyncRoute(async (req, res) => {
    const body = object(req.body)!;
    const name = username(body.username), address = email(body.email);
    const avatar = body.avatar === undefined ? "orbit" : body.avatar;
    if (!name || !address || !password(body.password) || typeof avatar !== "string" || !AVATARS.has(avatar)) {
      res.status(400).json({ error: "Use a 3–32 character username (letters, digits, _ or -), valid email, 8–128 character password and valid avatar." }); return;
    }
    const user = { id: randomUUID(), username: name, email: address, avatar, passwordHash: await hashPassword(body.password) };
    await repository.createUser(user);
    await issueSession(req, res, user);
  }));
  app.post("/api/account/login", requireSameOriginJson, limit("credentials", 20), asyncRoute(async (req, res) => {
    const body = object(req.body)!;
    const identifier = body.email !== undefined ? email(body.email) : username(body.username);
    // Allow legacy short passwords for login, without accepting oversized KDF inputs.
    if (!identifier || typeof body.password !== "string" || !body.password.length || body.password.length > 128 || Buffer.byteLength(body.password) > 512) {
      res.status(400).json({ error: "Enter your email (or username) and password." }); return;
    }
    const user = await repository.findByIdentifier(identifier);
    const valid = await verifyPassword(body.password, user?.passwordHash ?? dummyHash);
    if (!user || !valid) { res.status(401).json({ error: "Email or username and password did not match." }); return; }
    await issueSession(req, res, user);
  }));
  app.get("/api/account/session", asyncRoute(async (req, res) => { res.json({ user: await authenticate(req) }); }));
  const owner: RequestHandler = (req, res, next) => {
    if (req.get("x-workspace-owner") !== res.locals.accountUser.id) {
      res.status(409).json({ error: "Your account changed. Reload this workspace before continuing." }); return;
    }
    next();
  };
  app.patch("/api/account/profile", limit("profile", 120), requireAccount, owner, requireSameOriginJson, asyncRoute(async (req, res) => {
    const body = object(req.body)!;
    const name = body.username === undefined ? undefined : username(body.username);
    const avatar = body.avatar;
    if ((!name && body.username !== undefined) || (avatar !== undefined && (typeof avatar !== "string" || !AVATARS.has(avatar))) || (body.username === undefined && avatar === undefined) || Object.keys(body).some((key) => !["username", "avatar"].includes(key))) {
      res.status(400).json({ error: "Send a valid username or avatar to update your profile." }); return;
    }
    const user = await repository.updateUser(res.locals.accountUser.id, { username: name ?? undefined, avatar: avatar as string | undefined });
    res.json({ user });
  }));
  app.post("/api/account/logout", requireSameOriginJson, asyncRoute(async (req, res) => {
    const token = sessionToken(req);
    if (req.get("x-workspace-owner")) {
      const user = await authenticate(req);
      if (req.get("x-workspace-owner") !== user?.id) {
        res.status(409).json({ error: "Your account changed. Reload before logging out." }); return;
      }
    }
    if (token) await repository.deleteSession(tokenHash(token));
    setCookie(req, res, "", true);
    res.json({ user: null });
  }));
  app.get("/api/account/workspace", requireAccount, owner, asyncRoute(async (_req, res) => {
    res.json(await repository.getWorkspace(res.locals.accountUser.id));
  }));
  app.put("/api/account/workspace", limit("workspace", 300), requireAccount, owner, requireSameOriginJson, asyncRoute(async (req, res) => {
    const body = object(req.body)!;
    const entries = object(body.entries);
    if (!entries || !Number.isSafeInteger(body.revision) || Number(body.revision) < 0 || Number(body.revision) >= Number.MAX_SAFE_INTEGER || Object.keys(body).some((key) => !["entries", "revision"].includes(key))) {
      res.status(400).json({ error: "Send workspace entries and a valid revision." }); return;
    }
    const items = Object.entries(entries);
    if (items.length > 128 || items.some(([key, value]) => !validWorkspaceKey(key) || typeof value !== "string" || Buffer.byteLength(value) > 256 * 1024) || Buffer.byteLength(JSON.stringify(entries)) > 768 * 1024) {
      res.status(400).json({ error: "Workspace entries must use non-auth careeros.* keys and stay within storage limits." }); return;
    }
    const revision = await repository.putWorkspace(res.locals.accountUser.id, entries as Record<string, string>, Number(body.revision));
    if (revision === null) { res.status(409).json({ error: "This workspace changed elsewhere. Reload before saving." }); return; }
    res.json({ revision });
  }));
  return { requireAccount };
}
