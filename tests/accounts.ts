import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { createApp } from "../server/main";
import { ACCOUNT_COOKIE, hashPassword, verifyPassword } from "../server/account";
import { AccountConflict, type AccountRepository, type AccountUser, type StoredAccount, type Workspace } from "../server/account-repository";

// Tests only: never selected by production configuration or connected to MySQL.
export class MemoryAccountRepository implements AccountRepository {
  users = new Map<string, StoredAccount>();
  sessions = new Map<string, { userId: string; expiresAt: Date }>();
  workspaces = new Map<string, Workspace>();
  async createUser(user: StoredAccount): Promise<void> {
    if ([...this.users.values()].some((old) => old.email.toLowerCase() === user.email.toLowerCase() || old.username.toLowerCase() === user.username.toLowerCase())) throw new AccountConflict();
    this.users.set(user.id, { ...user });
    this.workspaces.set(user.id, { entries: {}, revision: 0 });
  }
  async findByIdentifier(identifier: string): Promise<StoredAccount | null> {
    return [...this.users.values()].find((user) => user.email.toLowerCase() === identifier.toLowerCase() || user.username.toLowerCase() === identifier.toLowerCase()) ?? null;
  }
  private publicUser(user: StoredAccount): AccountUser {
    return { id: user.id, username: user.username, email: user.email, avatar: user.avatar };
  }
  async updateUser(id: string, profile: { username?: string; avatar?: string }): Promise<AccountUser> {
    const user = this.users.get(id)!;
    if (profile.username && [...this.users.values()].some((old) => old.id !== id && old.username.toLowerCase() === profile.username!.toLowerCase())) throw new AccountConflict();
    Object.assign(user, profile.username ? { username: profile.username } : {}, profile.avatar ? { avatar: profile.avatar } : {});
    return this.publicUser(user);
  }
  async createSession(hash: string, userId: string, expiresAt: Date): Promise<void> { this.sessions.set(hash, { userId, expiresAt }); }
  async getSession(hash: string, now: Date): Promise<AccountUser | null> {
    const session = this.sessions.get(hash);
    const user = session && session.expiresAt > now ? this.users.get(session.userId) : null;
    return user ? this.publicUser(user) : null;
  }
  async deleteSession(hash: string): Promise<void> { this.sessions.delete(hash); }
  async getWorkspace(id: string): Promise<Workspace> { return structuredClone(this.workspaces.get(id)!); }
  async putWorkspace(id: string, entries: Record<string, string>, revision: number): Promise<number | null> {
    const old = this.workspaces.get(id)!;
    if (old.revision !== revision) return null;
    this.workspaces.set(id, { entries: structuredClone(entries), revision: revision + 1 });
    return revision + 1;
  }
}
// For existing provider/mock tests: inject this repo into createApp, then use this
// cookie plus Host/Origin headers rather than bypassing production auth middleware.
export async function seedTestSession(repository: MemoryAccountRepository): Promise<{ user: AccountUser; cookie: string }> {
  const user = { id: randomUUID(), username: "mock_learner", email: "mock@example.test", avatar: "orbit" };
  await repository.createUser({ ...user, passwordHash: await hashPassword("mock-password-123") });
  const token = "a".repeat(64);
  await repository.createSession(createHash("sha256").update(token).digest("hex"), user.id, new Date(Date.now() + 30 * 86400_000));
  return { user, cookie: `${ACCOUNT_COOKIE}=${token}` };
}
export async function testAccounts(): Promise<void> {
  const repository = new MemoryAccountRepository();
  const server = createServer(createApp(repository));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const request = async (route: string, method = "GET", body?: unknown, cookie?: string, headers: Record<string, string> = {}, raw?: string) => {
    const response = await fetch(`${base}${route}`, {
      method, headers: { origin: base, ...(body !== undefined || raw !== undefined ? { "content-type": "application/json" } : {}), ...(cookie ? { cookie } : {}), ...headers },
      body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
    return { status: response.status, body: await response.json(), cookie: response.headers.get("set-cookie"), headers: response.headers };
  };
  const cookieValue = (value: string | null) => { assert(value); return value.split(";")[0]; };
  try {
    assert.deepEqual((await request("/api/health")).body, { ok: true });
    const anonymous = await request("/api/account/session");
    assert.deepEqual(anonymous.body, { user: null });
    assert.equal(anonymous.headers.get("cache-control"), "no-store");
    for (const route of ["/api/ai", "/api/agent", "/api/future"]) assert.equal((await request(route, "POST", {})).status, 401);
    assert.equal((await request("/api/buddy/status")).status, 401);
    assert.equal((await request("/api/buddy/status?scope=tools")).status, 401);
    assert.equal((await request("/api/account/workspace")).status, 401);
    // Published ingress may completely rebase Host and omit trusted forwarding
    // headers. Simulate that path separately from Preview and plain localhost.
    const published = { origin: 'https://careeros-fyzqdtou.manus.space', 'sec-fetch-site':'same-origin' };
    const credentials = {username:'Publisher_1',email:'ingress@example.test',password:'test-password-78'};
    const publicRegistration = await request('/api/account/register','POST',credentials,undefined,published);
    assert.equal(publicRegistration.status,200,'Published signup reaches authenticated registration behind internal Host');
    const publicId=publicRegistration.body.user.id;
    const publicCookie=cookieValue(publicRegistration.cookie);
    assert.match(publicRegistration.cookie!,/HttpOnly/); assert.match(publicRegistration.cookie!,/Secure; SameSite=None; Partitioned/);
    assert.equal((await request('/api/account/session','GET',undefined,publicCookie,published)).body.user.id,publicId);
    assert.deepEqual((await request('/api/account/workspace','GET',undefined,publicCookie,{...published,'x-workspace-owner':publicId})).body,{entries:{},revision:0});
    assert.equal((await request('/api/account/logout','POST',{},publicCookie,{...published,'x-workspace-owner':publicId})).status,200);
    assert.equal((await request('/api/account/login','POST',{email:credentials.email,password:credentials.password},undefined,published)).status,200);
    for(const rejected of ['https://careeros-rx2vb2fr.manus.space','https://other.manus.space','http://careeros-fyzqdtou.manus.space','https://careeros-fyzqdtou.manus.space.example','null'])
      assert.equal((await request('/api/account/logout','POST',{},undefined,{origin:rejected})).status,403);
    assert.equal((await request('/api/account/logout','POST',{},undefined,{...published,'sec-fetch-site':'cross-site'})).status,403);
    const registration = { username: "Learner_1", email: "LEARNER@example.test", password: "Good-password-123" };
    assert.equal((await request("/api/account/register", "POST", registration, undefined, { origin: "https://evil.example" })).status, 403);
    assert.equal((await request("/api/account/register", "POST", registration, undefined, { origin: "" })).status, 403);
    assert.equal((await request("/api/account/register", "POST", registration, undefined, { "content-type": "text/plain" })).status, 400);
    assert.equal((await request("/api/account/register", "POST", undefined, undefined, {}, "{bad")).status, 400);
    const previewHeaders = { origin: "https://preview.example.test", "x-forwarded-host": "preview.example.test", "x-forwarded-proto": "https" };
    assert.equal((await request("/api/account/register", "POST", {}, undefined, previewHeaders)).status, 400, "Public HTTPS Origin compares against forwarded host, then reaches validation");
    for (const invalid of [{ ...registration, username: "a" }, { ...registration, password: "short" }, { ...registration, email: "invalid" }, { ...registration, avatar: "unknown" }]) assert.equal((await request("/api/account/register", "POST", invalid)).status, 400);
    const registered = await request("/api/account/register", "POST", registration);
    assert.equal(registered.status, 200);
    assert.deepEqual(Object.keys(registered.body.user).sort(), ["avatar", "email", "id", "username"]);
    assert.equal(registered.body.user.avatar, "orbit");
    assert.equal(registered.body.user.email, "learner@example.test");
    const id = registered.body.user.id as string;
    const ownerHeaders = { "x-workspace-owner": id };
    let cookie = cookieValue(registered.cookie);
    assert.match(registered.cookie!, /HttpOnly/);
    assert.match(registered.cookie!, /SameSite=Lax/);
    assert(!registered.cookie!.includes("Secure"));
    const stored = repository.users.get(id)!;
    assert(!stored.passwordHash.includes(registration.password));
    assert(await verifyPassword(registration.password, stored.passwordHash));
    assert(!(await verifyPassword("wrong-password", stored.passwordHash)));
    assert.notEqual(await hashPassword(registration.password), stored.passwordHash);
    assert(!repository.sessions.has(cookie.split("=")[1]));
    assert.equal((await request("/api/account/register", "POST", { ...registration, email: "learner@example.test" })).status, 409);
    assert.equal((await request("/api/account/login", "POST", { email: registration.email, password: "wrong-password" })).status, 401);
    assert.equal((await request("/api/account/login", "POST", { email: "missing@example.test", password: "wrong-password" })).status, 401);
    assert.deepEqual((await request("/api/account/session", "GET", undefined, cookie)).body.user, registered.body.user);
    assert.equal((await request("/api/account/profile", "PATCH", { avatar: "nope" }, cookie, ownerHeaders)).status, 400);
    assert.equal((await request("/api/account/profile", "PATCH", { avatar: "prism" }, cookie)).status, 409);
    const profile = await request("/api/account/profile", "PATCH", { username: "Renamed_1", avatar: "prism" }, cookie, ownerHeaders);
    assert.equal(profile.status, 200);
    assert.equal(profile.body.user.username, "Renamed_1");
    assert.equal(profile.body.user.avatar, "prism");
    assert.equal((await request("/api/account/profile", "PATCH", { email: "new@example.test" }, cookie, ownerHeaders)).status, 400);
    assert.equal((await request("/api/buddy/status", "GET", undefined, cookie)).status, 200);
    assert.equal((await request("/api/ai", "POST", { action: "invalid" }, cookie)).status, 400, "Authenticated requests reach original model validation");
    assert.equal((await request("/api/agent", "POST", {}, cookie, { origin: "https://evil.example" })).status, 403);
    assert.equal((await request("/api/account/workspace", "GET", undefined, cookie)).status, 409);
    assert.deepEqual((await request("/api/account/workspace", "GET", undefined, cookie, ownerHeaders)).body, { entries: {}, revision: 0 });
    const entries = { "careeros.v1": JSON.stringify({ steps: ["learn"] }), "careeros.journey.v1": "{}", "careeros.identity-studio:v1:Maya%20User": "{}", "careeros.radar.types.v2:Maya%20Rao": "[]" };
    assert.deepEqual((await request("/api/account/workspace", "PUT", { entries, revision: 0 }, cookie, ownerHeaders)).body, { revision: 1 });
    assert.equal((await request("/api/account/workspace", "PUT", { entries: {}, revision: 0 }, cookie, ownerHeaders)).status, 409);
    for (const badEntries of [{ "other.key": "x" }, { "careeros.auth": "x" }, { "careeros.auth:v1:user": "x" }, { "careeros.session": "x" }, { "careeros.v1": 42 }, { "careeros.v1": "x".repeat(262145) }, { "careeros.identity-studio:v1:Bad%ZZ": "x" }, Object.fromEntries(Array.from({ length: 129 }, (_, i) => [`careeros.k${i}`, "x"]))]) assert.equal((await request("/api/account/workspace", "PUT", { entries: badEntries, revision: 1 }, cookie, ownerHeaders)).status, 400);
    const race = await Promise.all([1, 2].map((value) => request("/api/account/workspace", "PUT", { entries: { "careeros.v1": String(value) }, revision: 1 }, cookie, ownerHeaders)));
    assert.deepEqual(race.map((result) => result.status).sort(), [200, 409]);
    const second = await request("/api/account/register", "POST", { ...registration, username: "Other_2", email: "other@example.test", avatar: "tide" });
    assert.equal(second.status, 200);
    const cookie2 = cookieValue(second.cookie);
    const id2 = second.body.user.id;
    assert.equal((await request("/api/account/workspace", "GET", undefined, cookie2, ownerHeaders)).status, 409);
    assert.deepEqual((await request("/api/account/workspace", "GET", undefined, cookie2, { "x-workspace-owner": id2 })).body.entries, {});
    assert.equal((await request("/api/account/profile", "PATCH", { avatar: "comet" }, cookie2, ownerHeaders)).status, 409);
    assert.equal((await request("/api/account/profile", "PATCH", { username: "renamed_1" }, cookie2, { "x-workspace-owner": id2 })).status, 409);
    const oldCookie = cookie;
    const login = await request("/api/account/login", "POST", { username: "renamed_1", password: registration.password }, cookie, { origin: "https://preview.example.test", "x-forwarded-host": "preview.example.test", "x-forwarded-proto": "https" });
    assert.equal(login.status, 200);
    cookie = cookieValue(login.cookie);
    assert.match(login.cookie!, /Secure; SameSite=None; Partitioned/);
    assert.notEqual(cookie, oldCookie);
    assert.equal((await request("/api/account/session", "GET", undefined, oldCookie)).body.user, null);
    assert.equal((await request("/api/account/logout", "POST", {}, cookie, { ...previewHeaders, "x-workspace-owner": id2 })).status, 409);
    const logout = await request("/api/account/logout", "POST", {}, cookie, { ...previewHeaders, ...ownerHeaders });
    assert.deepEqual(logout.body, { user: null });
    assert.match(logout.cookie!, /Max-Age=0/);
    assert.match(logout.cookie!, /Secure; SameSite=None; Partitioned/);
    assert.equal((await request("/api/account/session", "GET", undefined, cookie)).body.user, null);
    const hash2 = createHash("sha256").update(cookie2.split("=")[1]).digest("hex");
    repository.sessions.get(hash2)!.expiresAt = new Date(Date.now() - 1);
    assert.equal((await request("/api/account/session", "GET", undefined, cookie2)).body.user, null);
    assert.equal((await request("/api/account/workspace", "PUT", {}, cookie2, { "x-workspace-owner": id2 })).status, 401);
    // Finish the credential window to prove expensive scrypt work is bounded.
    let limited = false;
    for (let i = 0; i < 21; i++) if ((await request("/api/account/login", "POST", { email: "missing@example.test", password: "wrong-password" })).status === 429) { limited = true; break; }
    assert(limited);
    const malformed = await request("/api/account/workspace", "PUT", undefined, cookie, {}, "x".repeat(1024 * 1024 + 1));
    assert.equal(malformed.status, 413);
    console.log("PASS: account HTTP register/login/session/profile/logout; salted scrypt; no hash/token leakage; JSON and origin CSRF; cookie Preview/local policy; rotation, invalidation and expiry; gated AI/status; per-account workspace owner isolation, optimistic concurrency and size/key bounds; credential rate limit. In-memory repository only; no production accounts or workspace writes.");
  } finally { await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) void testAccounts().catch((error) => { console.error(error); process.exitCode = 1; });
