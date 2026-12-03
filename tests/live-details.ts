import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { spawnSync } from "node:child_process";
import { liveJson, requestAgent, resultLabel } from "../src/live-api";
import { setupLabel } from "../src/components/LiveStatus";
import { requestFuture } from "../src/future-api";
import { requestAI } from "../src/lib";
import { generateSample } from "../shared/generators";
import { futureTimeline, futureLetter } from "../shared/future-model";
import { withProviderTimeout } from "../server/provider-timeout";
import type { AccountRepository } from "../server/account-repository";

const originalFetch = globalThis.fetch;
const originalKey = process.env.CAREEROS_TOOLS_GEMINI_API_KEY;
const originalNoxKey = process.env.GEMINI_API_KEY;
const originalTimer = globalThis.setTimeout;
const sample = generateSample();
const context = { profile: sample.profile!, path: sample.path!, nodes: sample.nodes, tasks: [], jump: 1, message: "What can I try?" };
try {
  assert.match(setupLabel(false, false), /isn’t connected/);
  assert.match(setupLabel(true, false), /Availability is checked when you send/);
  assert.match(setupLabel(null, false), /status is unavailable/);
  assert.doesNotMatch(setupLabel(true, false), /working|online|available now/i);
  assert.doesNotMatch(setupLabel(false, false), /GEMINI_API_KEY|restart/);
  assert.match(resultLabel({ source: "local" }), /Built-in result · not live AI/);
  assert.match(resultLabel({ source: "gemini" }), /^Live AI result/);

  if (!process.env.LIVE_TEST_UNCONFIGURED) {
    for (const source of ["gemini", "local"] as const) {
      globalThis.fetch = async () => Response.json({ source, data: { text: "Specific feedback", tasks: [] }, notice: source === "local" ? "Live AI isn’t connected." : undefined });
      const interview = await requestAgent("interview", context);
      assert.equal(interview.source, source);
      assert.match(resultLabel(interview), source === "local" ? /isn’t connected/ : /Live AI result/);
      globalThis.fetch = async () => Response.json({ source, data: futureTimeline(context), notice: "setup notice" });
      const timeline = await requestFuture("timeline", context);
      assert.equal(timeline.source, source);
      assert.equal(timeline.notice, "setup notice");
    }
    for (const payload of [{ data: { text: "Unattributed" } }, { source: "gemini", data: { text: "" } }, { source: "other", data: { text: "bad" } }]) {
      globalThis.fetch = async () => Response.json(payload);
      await assert.rejects(requestAgent("interview", context), /unreadable/);
      assert.equal((await requestFuture("timeline", context)).source, "local");
      assert.equal((await requestAI("paths", context)).source, "local");
    }
    for (const status of [401, 429, 500]) {
      globalThis.fetch = async () => new Response("private provider details", { status });
      await assert.rejects(requestAgent("interview", context));
      const result = await requestFuture("futureChat", context);
      assert.equal(result.source, "local");
      assert(result.notice);
      assert(!result.notice.includes("private provider details"));
    }
    // Bound a hung fetch and a hung JSON body even if the transport ignores abort.
    let clientSignal: AbortSignal | undefined;
    globalThis.fetch = async (_url, init) => { clientSignal = init?.signal as AbortSignal; return new Promise<Response>(() => {}); };
    await assert.rejects(liveJson("/mock", {}, 5), /timed out/);
    assert.equal(clientSignal?.aborted, true);
    globalThis.fetch = async () => new Response(new ReadableStream({ start() {} }));
    await assert.rejects(liveJson("/mock", {}, 5), /timed out/);
    globalThis.fetch = async () => Response.json({ configured: true });
    assert.deepEqual(await liveJson("/api/buddy/status"), { configured: true });
    let providerSignal: AbortSignal | undefined;
    await assert.rejects(withProviderTimeout(async (signal) => { providerSignal = signal; return new Promise(() => {}); }, 5), /timed out/);
    assert.equal(providerSignal?.aborted, true);
    assert.equal(await withProviderTimeout(async () => "ready", 5), "ready");
    process.env.CAREEROS_TOOLS_GEMINI_API_KEY = "mock-live-details-key";
  } else delete process.env.CAREEROS_TOOLS_GEMINI_API_KEY;

  // Exercise opposite chat/tool setups with fake values: neither credential enables the other.
  if (process.env.LIVE_TEST_UNCONFIGURED) process.env.GEMINI_API_KEY = "mock-nox-only";
  else delete process.env.GEMINI_API_KEY;
  const { gemini } = await import("../server/config");
  const { createApp } = await import("../server/main");
  const token = "b".repeat(64);
  const expectedHash = createHash("sha256").update(token).digest("hex");
  const app = createApp({ getSession: async (hash: string) => hash === expectedHash ? { id: "live-test", username: "Sam", email: "test@example.invalid", avatar: "orbit" } : null } as unknown as AccountRepository);
  function api(url: string, action?: string): Promise<{ status: number; body: any }> {
    return new Promise((resolve, reject) => {
      const req = new IncomingMessage(new Socket()); req.url = url; req.method = action ? "POST" : "GET";
      const payload = action ? JSON.stringify({ action, context }) : "";
      req.headers = { "content-type": "application/json", "content-length": String(Buffer.byteLength(payload)), cookie: `careeros_session=${token}`, host: "careeros.example", origin: "https://careeros.example" };
      const res = new ServerResponse(req);
      res.end = ((chunk?: any) => { try { resolve({ status: res.statusCode, body: chunk ? JSON.parse(String(chunk)) : null }); } catch (error) { reject(error); } return res; }) as typeof res.end;
      app(req, res); req.push(payload); req.push(null);
    });
  }
  assert.deepEqual(await api("/api/buddy/status"), { status: 200, body: { configured: Boolean(process.env.LIVE_TEST_UNCONFIGURED) } });
  assert.deepEqual(await api("/api/buddy/status?scope=tools"), { status: 200, body: { configured: !process.env.LIVE_TEST_UNCONFIGURED } });
  let calls = 0;
  const providerSignals: AbortSignal[] = [];
  if (gemini) {
    gemini.models.generateContent = (async (params: any) => {
      calls++; providerSignals.push(params.config.abortSignal);
      const prompt = params.config.systemInstruction || params.contents;
      const data = prompt.includes("exactly 3 generic opportunity") ? { types: [1, 2, 3].map((n) => ({ title: `Type ${n}`, description: "A generic format", who: "Students" })) }
        : prompt.includes("mock interview") ? "One specific improvement."
        : prompt.includes("Return JSON {text,tasks}") ? futureLetter(context)
        : prompt.includes("Return JSON {events") ? futureTimeline(context)
        : [sample.path, sample.path, sample.path];
      return { text: typeof data === "string" ? data : JSON.stringify(data) };
    }) as typeof gemini.models.generateContent;
    for (const [url, action] of [["/api/agent", "interview"], ["/api/agent", "opportunities"], ["/api/future", "timeline"], ["/api/ai", "paths"]]) {
      const result = await api(url, action);
      assert.equal(result.status, 200);
      assert.equal(result.body.source, "gemini", `${action}: ${JSON.stringify(result.body)}`);
      assert.equal(result.body.notice, undefined);
    }
    assert(providerSignals.every((signal) => signal instanceof AbortSignal && signal.aborted));
    gemini.models.generateContent = (async () => { calls++; return { text: "unreadable" }; }) as unknown as typeof gemini.models.generateContent;
  }
  for (const [url, action] of [["/api/agent", "interview"], ["/api/agent", "opportunities"], ["/api/future", "timeline"], ["/api/ai", "paths"]]) {
    const result = await api(url, action);
    assert.equal(result.status, 200);
    // Interview plain text is valid, while structured malformed outputs fall back.
    if (gemini && action === "interview") continue;
    assert.equal(result.body.source, "local");
    assert.match(result.body.notice, gemini ? /couldn’t complete/ : /isn’t connected/);
    assert.doesNotMatch(result.body.notice, /mock-live-details-key|GEMINI_API_KEY/);
  }
  if (gemini) {
    calls = 0;
    gemini.models.generateContent = (async (params: any) => { calls++; providerSignals.push(params.config.abortSignal); return new Promise(() => {}); }) as typeof gemini.models.generateContent;
    globalThis.setTimeout = ((fn: any, ms: number, ...args: any[]) => originalTimer(fn, ms === 4500 ? 5 : ms, ...args)) as typeof setTimeout;
    const timed = await api("/api/agent", "opportunities");
    assert.equal(timed.body.source, "local"); assert.equal(calls, 2);
    assert(providerSignals.every((signal) => signal.aborted));
  } else assert.equal(calls, 0);
  if (!process.env.LIVE_TEST_UNCONFIGURED) {
    const child = spawnSync(process.execPath, ["--import", "tsx", "tests/live-details.ts"], { cwd: process.cwd(), env: { ...process.env, LIVE_TEST_UNCONFIGURED: "1", CAREEROS_TOOLS_GEMINI_API_KEY: "" }, encoding: "utf8" });
    assert.equal(child.status, 0, child.stdout + child.stderr);
    console.log(child.stdout.trim());
  }
  console.log(`PASS: live details ${gemini ? "mocked success/failure" : "unconfigured"}; attribution, status copy, retries/deadlines, authenticated routes; no provider calls.`);
} finally {
  globalThis.fetch = originalFetch; globalThis.setTimeout = originalTimer;
  if (originalNoxKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = originalNoxKey;
  if (originalKey === undefined) delete process.env.CAREEROS_TOOLS_GEMINI_API_KEY; else process.env.CAREEROS_TOOLS_GEMINI_API_KEY = originalKey;
}
