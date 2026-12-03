import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import type { AccountRepository } from "../server/account-repository";
import { DEPLOYMENT_ORIGINS } from "../server/deployment-origins";
import { generateSample } from "../shared/generators";
import { requestAI } from "../src/lib";
import { requestAgent } from "../src/live-api";
import { requestFuture } from "../src/future-api";

const savedKey = process.env.GEMINI_API_KEY;
const savedTools = process.env.CAREEROS_TOOLS_GEMINI_API_KEY;
const savedFetch = globalThis.fetch;
const savedNow = Date.now;
delete process.env.GEMINI_API_KEY;
delete process.env.CAREEROS_TOOLS_GEMINI_API_KEY;
const { createApp } = await import("../server/main");
const { GUEST_LIMITS } = await import("../server/guest-api");
let repositoryCalls = 0, providerCalls = 0;
const repository = new Proxy({}, { get: () => async () => { repositoryCalls++; throw new Error("Guest must never query an account repository"); } }) as AccountRepository;
let app = createApp(repository);
const sample = generateSample();
const context = { profile: sample.profile!, path: sample.path!, nodes: sample.nodes, tasks: sample.tasks, message: "Explain the blue sky.", jump: 1 };
let now = savedNow(); Date.now = () => now;
function api(url: string, body?: unknown, options: { method?: string; headers?: Record<string, string>; ip?: string; raw?: string } = {}): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const socket = new Socket(); Object.defineProperty(socket, "remoteAddress", { value: options.ip ?? "127.0.0.1" }); Object.defineProperty(socket, "encrypted", { value: true });
    const req = new IncomingMessage(socket); req.url = url; req.method = options.method ?? (body === undefined ? "GET" : "POST");
    const payload = options.raw ?? (body === undefined ? "" : JSON.stringify(body));
    req.headers = { host: "careeros.example", origin: "https://careeros.example", "content-type": "application/json", "content-length": String(Buffer.byteLength(payload)), cookie: `careeros_guest=${"a".repeat(32)}`, ...options.headers };
    const res = new ServerResponse(req);
    res.end = ((chunk?: any) => { try { res.emit("finish"); resolve({ status: res.statusCode, body: chunk ? JSON.parse(String(chunk)) : null }); } catch (error) { reject(error); } return res; }) as typeof res.end;
    app(req, res); if (payload) req.push(payload); req.push(null);
  });
}
try {
  globalThis.fetch = async () => { throw new Error("External provider calls prohibited in guest tests"); };
  assert.deepEqual(await api("/api/guest/status"), { status: 200, body: { configured: false } });
  assert.equal((await api("/api/guest/status", undefined, { headers: { origin: "", "sec-fetch-site": "same-origin" } })).status, 200);
  assert.equal((await api("/api/guest/status", undefined, { headers: { origin: "" } })).status, 403);
  for (const route of ["agent", "ai", "future"]) {
    assert.equal((await api(`/api/guest/${route}`, {}, { headers: { origin: "https://evil.example" } })).status, 403);
    assert.equal((await api(`/api/guest/${route}`, {}, { headers: { origin: "" } })).status, 403);
    assert.equal((await api(`/api/guest/${route}`, {}, { headers: { "sec-fetch-site": "cross-site" } })).status, 403);
    assert.equal((await api(`/api/guest/${route}`, {}, { headers: { "content-type": "text/plain" } })).status, 400);
  }
  assert.equal((await api("/api/guest/ai", {}, { raw: "[]" })).status, 400);
  assert.equal((await api("/api/guest/ai", {}, { raw: "{" })).status, 400);
  assert.equal((await api("/api/guest/ai", { context: "x".repeat(100000) })).status, 413);
  for (const route of ["account/workspace", "account/session", "buddy/status", "agent/extra", "../account/workspace"]) assert.equal((await api(`/api/guest/${route}`)).status, 404);
  assert.equal((await api("/api/guest/agent", {}, { method: "DELETE" })).status, 404);
  const published = DEPLOYMENT_ORIGINS[0];
  assert.equal((await api("/api/guest/ai", { action: "paths", context }, { ip: "198.51.100.1", headers: { host: "internal-gateway:3000", origin: published, cookie: "" } })).status, 200);
  assert.equal((await api("/api/guest/status", undefined, { ip: "198.51.100.1", headers: { host: "internal-gateway:3000", origin: "", referer: `${published}/app` } })).status, 200);
  assert.equal((await api("/api/guest/status", undefined, { ip: "198.51.100.1", headers: { host: "internal-gateway:3000", origin: "", referer: "https://other.manus.space/app" } })).status, 403);
  assert.equal((await api("/api/guest/ai", { action: "paths", context }, { ip: "198.51.100.1", headers: { host: "internal-gateway:3000", origin: "https://spoof.example", "x-forwarded-host": "spoof.example", "x-forwarded-proto": "https" } })).status, 403);
  assert.equal(repositoryCalls, 0);
  for (const [route, action] of [["ai", "paths"], ["agent", "interview"], ["future", "timeline"]]) {
    const result = await api(`/api/guest/${route}`, { action, context }); assert.equal(result.status, 200); assert.equal(result.body.source, "local");
  }
  process.env.GEMINI_API_KEY = "mock-guest-test-not-a-secret";
  globalThis.fetch = async (url) => {
    providerCalls++; assert.match(String(url), /^https:\/\/generativelanguage.googleapis.com\//);
    return Response.json({ candidates: [{ content: { role: "model", parts: [{ text: "Nox mock answer grounded only in supplied context." }] }, finishReason: "STOP" }] });
  };
  const chat = await api("/api/guest/agent", { action: "chat", context });
  assert.equal(chat.status, 200); assert.equal(chat.body.source, "gemini"); assert.match(chat.body.data.text, /Nox mock answer/); assert.equal(providerCalls, 1);
  assert.equal(repositoryCalls, 0);
  // Previously authenticated endpoints are still closed; no shared-user bypass.
  for (const route of ["/api/agent", "/api/ai", "/api/future"]) assert.equal((await api(route, {}, { headers: { cookie: "" } })).status, 401);
  assert.equal((await api("/api/buddy/status", undefined, { headers: { cookie: "" } })).status, 401);
  for (let i = 4; i < GUEST_LIMITS.visitorMinute; i++) assert.equal((await api("/api/guest/ai", { action: "paths", context })).status, 200);
  assert.equal((await api("/api/guest/ai", { action: "paths", context })).status, 429);
  // Rotating cookies cannot bypass the peer-IP cap.
  for (let i = GUEST_LIMITS.visitorMinute; i < GUEST_LIMITS.ipMinute; i++) assert.equal((await api("/api/guest/ai", { action: "paths", context }, { headers: { cookie: "" } })).status, 200);
  assert.equal((await api("/api/guest/ai", { action: "paths", context }, { headers: { cookie: "" } })).status, 429);
  now += 60_001; assert.equal((await api("/api/guest/ai", { action: "paths", context })).status, 200);
  app = createApp(repository);
  for (let i = 0; i < GUEST_LIMITS.globalMinute; i++) assert.equal((await api("/api/guest/ai", { action: "paths", context }, { ip: `192.0.2.${i + 1}`, headers: { cookie: "" } })).status, 200);
  assert.equal((await api("/api/guest/ai", { action: "paths", context }, { ip: "192.0.2.200", headers: { cookie: "" } })).status, 429);
  // Client URL contract: all live compute calls stay on same-origin guest routes.
  const urls: string[] = [];
  globalThis.fetch = async (url) => { urls.push(String(url)); return Response.json({ source: "gemini", data: { text: "Mock reply", tasks: [] } }); };
  await requestAI("chat", context); await requestAI("paths", context); await requestAgent("interview", context); await requestFuture("futureChat", context);
  assert.deepEqual(urls, ["/api/guest/agent", "/api/guest/ai", "/api/guest/agent", "/api/guest/future"]);
  console.log("guest-api: PASS (mock Nox; local tools; isolation; origins/JSON; visitor/IP/global caps; client URLs; no database or external calls)");
} finally {
  Date.now = savedNow; globalThis.fetch = savedFetch;
  if (savedKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = savedKey;
  if (savedTools === undefined) delete process.env.CAREEROS_TOOLS_GEMINI_API_KEY; else process.env.CAREEROS_TOOLS_GEMINI_API_KEY = savedTools;
}
