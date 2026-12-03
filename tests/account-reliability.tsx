import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthForm } from '../src/account/Account';
import { WorkspaceSession } from '../src/account/WorkspaceSession';
import { AccountApiError, accountApi, confirmAccountSession } from '../src/account/account-api';
import { attachAccounts } from '../server/account';
import { MemoryAccountRepository, seedTestSession } from './accounts';

// All browser responses are test doubles; all HTTP accounts live in memory only.
const user = { id: 'test-owner', username: 'test_user', email: 'account@example.test', avatar: 'orbit' };
const originalFetch = globalThis.fetch;
const calls: string[] = [];
let session: 'accepted' | 'blocked' | 'outage' | 'changed' = 'accepted';
try {
  globalThis.fetch = async (url, init) => {
    const route = String(url).split('/').pop()!;
    calls.push(`${init?.method ?? 'GET'} ${route}`);
    assert.equal(init?.credentials, 'same-origin');
    assert.equal(init?.cache, 'no-store');
    if (route !== 'session') return Response.json({ user });
    if (session === 'outage') return new Response('private diagnostic must not leak', { status: 503 });
    return Response.json({ user: session === 'blocked' ? null : session === 'changed' ? { ...user, id: 'another-owner' } : user });
  };
  assert.deepEqual(await accountApi.login({ email: user.email, password: 'test-password' }), user);
  assert.deepEqual(calls, ['POST login', 'GET session']);
  for (const operation of ['login', 'register'] as const) {
    calls.length = 0; session = 'blocked';
    await assert.rejects(accountApi[operation]({ email: user.email, username: user.username, password: 'test-password' }), (error: unknown) => {
      assert(error instanceof AccountApiError);
      assert.equal(error.kind, 'cookie'); assert.equal(error.pendingOwner, user.id);
      assert.match(error.message, /cookies/); return true;
    });
    assert.deepEqual(calls, [`POST ${operation}`, 'GET session'], 'Credentials are submitted once only');
    calls.length = 0; session = 'accepted';
    assert.equal((await confirmAccountSession(user.id)).id, user.id);
    assert.deepEqual(calls, ['GET session'], 'Recovery never replays credential writes');
  }
  for (const [result, kind] of [['outage', 'service'], ['changed', 'session-changed']] as const) {
    session = result; calls.length = 0;
    await assert.rejects(accountApi.login({ email: user.email, password: 'test-password' }), (error: unknown) => {
      assert(error instanceof AccountApiError); assert.equal(error.kind, kind);
      assert.equal(error.pendingOwner, user.id); assert(!error.message.includes('private diagnostic')); return true;
    });
    assert.deepEqual(calls, ['POST login', 'GET session']);
  }
  globalThis.fetch = async () => new Response('<html>gateway page</html>', { status: 200 });
  await assert.rejects(accountApi.session(), (error: unknown) => error instanceof AccountApiError && error.kind === 'service' && error.status === 502);
  globalThis.fetch = async () => { throw new TypeError('test-only offline'); };
  await assert.rejects(accountApi.session(), (error: unknown) => error instanceof AccountApiError && error.kind === 'network');
  const html = renderToStaticMarkup(<AuthForm onAuthenticated={() => assert.fail('Must not authenticate during render')} />);
  assert.match(html, /aria-pressed="true"[^>]*>Sign in/);
  assert.match(html, /autoComplete="current-password"/i);
  assert(!html.includes('name="username"'), 'Registration is not the default form');
  assert.match(html, /type="submit"[^>]*>Sign in/);
  const gateway = renderToStaticMarkup(<WorkspaceSession owner="new-owner" onLogout={async () => {}}><div>private saved workspace</div></WorkspaceSession>);
  assert(!gateway.includes('private saved workspace'), 'No private children render before the owner workspace has loaded');
} finally { globalThis.fetch = originalFetch; }
console.log('PASS: default sign-in markup, cookie confirmation, read-only recovery, mismatched owner refusal, service/network distinction and gated private workspace.');

class FailingSessionRepository extends MemoryAccountRepository {
  failCreate = false;
  failDelete = false;
  creates = 0;
  deletes = 0;
  override async createSession(...args: Parameters<MemoryAccountRepository['createSession']>) {
    this.creates++;
    if (this.failCreate) throw new Error('test-only unavailable');
    return super.createSession(...args);
  }
  override async deleteSession(hash: string) {
    this.deletes++;
    if (this.failDelete) throw new Error('test-only unavailable');
    return super.deleteSession(hash);
  }
}
const repository = new FailingSessionRepository();
const seeded = await seedTestSession(repository);
const app = express(); attachAccounts(app, repository);
const server = createServer(app);
await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
const address = server.address(); assert(address && typeof address !== 'string');
const base = `http://127.0.0.1:${address.port}`;
async function post(route: string, body: object, headers: Record<string, string> = {}) {
  return originalFetch(`${base}/api/account/${route}`, {
    method: 'POST', headers: { origin: base, 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
  });
}
async function currentSession() {
  return (await (await originalFetch(`${base}/api/account/session`, { headers: { cookie: seeded.cookie } })).json()).user;
}
try {
  const credentials = { email: seeded.user.email, password: 'mock-password-123' };
  const beforeCreates = repository.creates;
  repository.failCreate = true;
  let response = await post('login', credentials, { cookie: seeded.cookie });
  assert.equal(response.status, 503); assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(repository.creates, beforeCreates + 1, 'No blind session write retry');
  assert.equal(repository.deletes, 0, 'Old session is not revoked when replacement creation fails');
  assert.equal((await currentSession()).id, seeded.user.id);
  repository.failCreate = false; repository.failDelete = true;
  response = await post('login', credentials, { cookie: seeded.cookie });
  assert.equal(response.status, 503); assert.equal(response.headers.get('set-cookie'), null);
  assert.equal((await currentSession()).id, seeded.user.id);
  repository.failDelete = false;
  response = await post('login', credentials, { cookie: seeded.cookie });
  assert.equal(response.status, 200);
  assert.equal(await currentSession(), null, 'Successful rotation invalidates the previous session');

  // A user can still sign in to a created account if subsequent issuance failed.
  repository.failCreate = true;
  const registration = { username: 'ephemeral_user', email: 'ephemeral@example.test', password: 'test-password-123' };
  response = await post('register', registration);
  assert.equal(response.status, 503);
  assert.equal(repository.users.size, 2, 'No duplicate write or destructive account rollback');
  repository.failCreate = false;
  assert.equal((await post('login', registration)).status, 200);

  // Proxy origins stay exact; malformed forwarding values and downgrade are rejected.
  for (const headers of [
    { origin: 'https://preview.example.test', 'x-forwarded-host': 'preview.example.test,evil.example', 'x-forwarded-proto': 'https' },
    { origin: 'https://preview.example.test', 'x-forwarded-host': 'preview.example.test', 'x-forwarded-proto': 'https,http' },
    { origin: 'http://preview.example.test', 'x-forwarded-host': 'preview.example.test', 'x-forwarded-proto': 'http' },
    { origin: 'https://preview.example.test.evil', 'x-forwarded-host': 'preview.example.test', 'x-forwarded-proto': 'https' },
  ]) assert.equal((await post('logout', {}, headers)).status, 403);
  assert.equal((await post('logout', {}, { origin: 'https://preview.example.test', 'x-forwarded-host': 'preview.example.test', 'x-forwarded-proto': 'https' })).status, 200);
  for (let i = 0; i < 25; i++) assert.equal((await post('login', credentials, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post('login', credentials)).status, 200, 'Rejected foreign origins do not consume the shared credential window');
  // Six prior accepted-origin credential requests consumed six of twenty slots.
  for (let i = 0; i < 14; i++) assert.equal((await post('login', {}, { 'x-forwarded-for': `192.0.2.${i + 1}` })).status, 400);
  response = await post('login', credentials, { 'x-forwarded-for': '198.51.100.99' });
  assert.equal(response.status, 429, 'Spoofed client addresses cannot bypass the shared-peer limit');
  assert(Number(response.headers.get('retry-after')) > 0 && Number(response.headers.get('retry-after')) <= 600);
} finally {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
console.log('PASS: failed session rotation preserves existing access, partial registration recovery, exact proxy origins, origin budget protection and spoof-resistant shared-peer credential limit. Memory repositories only.');
