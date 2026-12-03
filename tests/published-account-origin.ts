import assert from "node:assert/strict";
import { createServer } from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ACCOUNT_COOKIE, verifyPassword } from "../server/account";
import { DEPLOYMENT_ORIGINS } from "../server/deployment-origins";
import { createApp } from "../server/main";
import { MemoryAccountRepository } from "./accounts";

// Local HTTP only: published URLs are Origin headers, never network destinations.
// All credentials, accounts, sessions and workspaces are synthetic and in memory.
export async function testPublishedAccountOrigin(): Promise<void> {
  const publishedOrigin = DEPLOYMENT_ORIGINS[0];
  assert.equal(publishedOrigin, "https://careeros-fyzqdtou.manus.space", "Regression: the server must use the hostname of this deployed project, not the site the ZIP came from");
  const publishedUrl = new URL(publishedOrigin);
  assert.equal(publishedUrl.protocol, "https:");
  assert.equal(publishedUrl.origin, publishedOrigin, "Use the exact published origin, not a URL with a path");

  const repository = new MemoryAccountRepository();
  const server = createServer(createApp(repository));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  const internalHost = "careeros-internal:3000";
  const previewHeaders = {
    host: internalHost,
    origin: "https://preview.example.test",
    "x-forwarded-host": "preview.example.test",
    "x-forwarded-proto": "https",
  };
  // Production ingress rebases Host and may omit both forwarding and Fetch Metadata.
  const publishedHeaders = { host: internalHost, origin: publishedOrigin };
  const request = async (route: string, method: "GET" | "POST" | "PUT", headers: Record<string, string>, body?: object, cookie?: string) => {
    const response = await fetch(`${base}/api/account/${route}`, {
      method,
      headers: {
        ...headers,
        ...(body ? { "content-type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: await response.json(), cookie: response.headers.get("set-cookie") };
  };
  const cookieValue = (value: string | null): string => {
    assert(value, "Successful authentication must issue a session cookie");
    assert.match(value, new RegExp(`^${ACCOUNT_COOKIE}=[a-f0-9]{64};`));
    assert.match(value, /HttpOnly/);
    assert.match(value, /Secure; SameSite=None; Partitioned/);
    return value.split(";")[0];
  };
  const credentials = {
    username: "Published_Origin_Seed",
    email: "published-origin-seed@example.test",
    password: "synthetic-password-123",
    avatar: "prism",
  };
  const freshCredentials = {
    username: "Published_Origin_Fresh",
    email: "published-origin-fresh@example.test",
    password: "fresh-synthetic-password-456",
    avatar: "tide",
  };

  try {
    const seeded = await request("register", "POST", previewHeaders, credentials);
    assert.equal(seeded.status, 200, "Seed a synthetic account through the trusted loopback Preview forwarding path");
    const previewCookie = cookieValue(seeded.cookie);
    const seededUser = seeded.body.user;
    assert.deepEqual(seededUser, {
      id: seededUser.id, username: credentials.username, email: credentials.email, avatar: credentials.avatar,
    });
    const storedBefore = structuredClone(repository.users.get(seededUser.id));
    assert(storedBefore);
    assert(!storedBefore.passwordHash.includes(credentials.password));
    assert(await verifyPassword(credentials.password, storedBefore.passwordHash));
    const workspaceEntries = { "careeros.v1": JSON.stringify({ steps: ["synthetic saved step"] }) };
    const saved = await request("workspace", "PUT", { ...previewHeaders, "x-workspace-owner": seededUser.id }, { entries: workspaceEntries, revision: 0 }, previewCookie);
    assert.equal(saved.status, 200);

    const sessionCount = repository.sessions.size;
    const wrongPassword = await request("login", "POST", publishedHeaders, { email: credentials.email, password: "incorrect-synthetic-password" });
    assert.equal(wrongPassword.status, 401, "Published origin acceptance must not bypass password verification");
    assert.equal(wrongPassword.cookie, null);
    const missingPassword = await request("login", "POST", publishedHeaders, { email: credentials.email });
    assert.equal(missingPassword.status, 400, "Published login still requires a password");
    assert.equal(missingPassword.cookie, null);
    assert.equal(repository.sessions.size, sessionCount, "Invalid credentials cannot create sessions");

    const loggedIn = await request("login", "POST", publishedHeaders, { email: credentials.email, password: credentials.password });
    assert.equal(loggedIn.status, 200, "The current exact published origin must log in despite internal Host and absent forwarding headers");
    assert.deepEqual(loggedIn.body.user, seededUser, "Published login reuses the Preview-created account, including its profile");
    const publishedCookie = cookieValue(loggedIn.cookie);
    assert.deepEqual((await request("session", "GET", publishedHeaders, undefined, publishedCookie)).body, { user: seededUser });
    const workspace = await request("workspace", "GET", { ...publishedHeaders, "x-workspace-owner": seededUser.id }, undefined, publishedCookie);
    assert.equal(workspace.status, 200);
    assert.deepEqual(workspace.body, { entries: workspaceEntries, revision: 1 }, "Published login retains the same saved workspace");
    const duplicate = await request("register", "POST", publishedHeaders, credentials);
    assert.equal(duplicate.status, 409, "An existing Preview account remains a duplicate over published ingress");
    assert.equal(duplicate.cookie, null);
    assert.equal(repository.users.size, 1);
    assert.deepEqual(repository.users.get(seededUser.id), storedBefore, "Login and duplicate signup cannot replace stored profile or password data");

    const invalidRegistration = await request("register", "POST", publishedHeaders, { ...freshCredentials, password: "short" });
    assert.equal(invalidRegistration.status, 400, "Published registration still enforces password requirements");
    assert.equal(repository.users.size, 1);
    const fresh = await request("register", "POST", { ...publishedHeaders, "sec-fetch-site": "same-origin" }, freshCredentials);
    assert.equal(fresh.status, 200, "Fresh synthetic registration works on the current published origin with internal Host");
    assert.notEqual(fresh.body.user.id, seededUser.id);
    assert.deepEqual(fresh.body.user, {
      id: fresh.body.user.id, username: freshCredentials.username, email: freshCredentials.email, avatar: freshCredentials.avatar,
    });
    const freshCookie = cookieValue(fresh.cookie);
    assert.deepEqual((await request("session", "GET", publishedHeaders, undefined, freshCookie)).body, { user: fresh.body.user });
    assert.equal(repository.users.size, 2);
    assert(await verifyPassword(freshCredentials.password, repository.users.get(fresh.body.user.id)!.passwordHash));

    const siblingOrigin = `https://unrelated-${publishedUrl.hostname}`;
    const foreignPublishedOrigin = "https://other.manus.space";
    const unrelatedActualOrigin = "https://example.com";
    for (const origin of [siblingOrigin, foreignPublishedOrigin, unrelatedActualOrigin]) {
      assert(!DEPLOYMENT_ORIGINS.includes(origin), `${origin} must be unrelated to this project's configured deployments`);
    }
    const rejectedOrigins = new Set([
      siblingOrigin,
      foreignPublishedOrigin,
      unrelatedActualOrigin,
      `http://${publishedUrl.host}`,
      `https://${publishedUrl.hostname}.example.com`,
      `${publishedOrigin}:444`,
      `${publishedOrigin}/not-an-origin`,
      "null",
      "",
    ]);
    const usersBeforeRejections = structuredClone([...repository.users.entries()]);
    const sessionsBeforeRejections = structuredClone([...repository.sessions.entries()]);
    for (const origin of rejectedOrigins) {
      // A claimed same-origin Fetch Metadata header cannot authorize an unrelated Origin.
      const headers = { host: internalHost, origin, "sec-fetch-site": "same-origin" };
      for (const [route, body] of [
        ["login", { email: credentials.email, password: credentials.password }],
        ["register", { username: "Forbidden_Origin_User", email: "forbidden-origin@example.test", password: "synthetic-password-789" }],
      ] as const) {
        const rejected = await request(route, "POST", headers, body);
        assert.equal(rejected.status, 403, `${route} must forbid ${JSON.stringify(origin)} even with sec-fetch-site:same-origin`);
        assert.equal(rejected.cookie, null, "Rejected origins must not receive authentication cookies");
      }
    }
    assert.deepEqual([...repository.users.entries()], usersBeforeRejections, "Forbidden registrations cannot persist accounts");
    assert.deepEqual([...repository.sessions.entries()], sessionsBeforeRejections, "Forbidden logins cannot issue sessions");
    assert.equal((await request("login", "POST", { ...publishedHeaders, "sec-fetch-site": "cross-site" }, { email: credentials.email, password: credentials.password })).status, 403);
    console.log("PASS: exact current published origin behind internal Host; Preview-seeded login/session and saved data; duplicate 409; fresh registration; password enforcement; sibling/foreign/actual unrelated origin rejection despite same-origin metadata. Synthetic in-memory accounts only.");
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  void testPublishedAccountOrigin().catch((error) => { console.error(error); process.exitCode = 1; });
}
