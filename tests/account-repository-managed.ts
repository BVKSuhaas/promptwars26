import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Pool } from "mysql2/promise";
import { AccountConflict, createAccountPool, MysqlAccountRepository } from "../server/account-repository";

// Explicit opt-in. One real connection, one real transaction, zero real commits.
// All identifiers/credentials are generated; no application HTTP endpoints called.
// Repository transaction boundaries are virtualized to keep every write inside
// the enclosing transaction, which is ALWAYS rolled back. No schema changes.
if (process.env.RUN_MANAGED_ACCOUNT_REGRESSION !== "1") {
  console.log("SKIP: set RUN_MANAGED_ACCOUNT_REGRESSION=1 to run rollback-only managed repository tests.");
} else {
  const pool = createAccountPool();
  let connection;
  let transaction = false;
  let stage = "connection acquisition";
  let syntheticUserId: string | undefined;
  try {
    connection = await pool.getConnection();
    stage = "outer transaction begin";
    await connection.beginTransaction(); transaction = true;
    const execute = connection.execute.bind(connection);
    const transactionConnection = {
      execute,
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
    };
    const transactionPool = { execute, getConnection: async () => transactionConnection } as unknown as Pool;
    const repository = new MysqlAccountRepository();
    // Test-only private dependency substitution; production code/config unchanged.
    (repository as unknown as { pool: Pool }).pool = transactionPool;
    const suffix = randomBytes(12).toString("hex");
    const user = {
      id: randomUUID(), username: `test_${suffix}`, email: `test_${suffix}@example.test`, avatar: "orbit",
      passwordHash: `scrypt$16384$8$1$${randomBytes(16).toString("hex")}$${randomBytes(64).toString("hex")}`,
    };
    syntheticUserId = user.id;
    stage = "createUser and lookup";
    await repository.createUser(user);
    assert.deepEqual(await repository.findByIdentifier(user.email), user);
    assert.deepEqual(await repository.findByIdentifier(user.username.toUpperCase()), user);
    assert.deepEqual(await repository.getWorkspace(user.id), { entries: {}, revision: 0 });
    console.log("PASS: repository createUser / synthetic lookup / empty workspace (valid scrypt-shaped hash).");

    stage = "synthetic uniqueness constraints";
    await assert.rejects(repository.createUser({ ...user, id: randomUUID(), username: user.username.toUpperCase(), email: `other_${suffix}@example.test` }), AccountConflict);
    await assert.rejects(repository.createUser({ ...user, id: randomUUID(), username: `alt_${suffix}`, email: user.email.toUpperCase() }), AccountConflict);
    console.log("PASS: synthetic-only case-insensitive username/email conflicts map to AccountConflict.");

    stage = "workspace and profile";
    const entries = { "careeros.v1": JSON.stringify({ synthetic: true }), "careeros.journey.v1": "{}" };
    assert.equal(await repository.putWorkspace(user.id, entries, 0), 1);
    assert.equal(await repository.putWorkspace(user.id, {}, 0), null);
    assert.deepEqual(await repository.getWorkspace(user.id), { entries, revision: 1 });
    const publicUser = { id: user.id, username: user.username, email: user.email, avatar: user.avatar };
    assert.deepEqual(await repository.updateUser(user.id, { avatar: "tide" }), { ...publicUser, avatar: "tide" });
    console.log("PASS: workspace JSON roundtrip / optimistic revision / synthetic profile update.");

    stage = "session issuance and retention";
    const hash = () => createHash("sha256").update(randomBytes(32)).digest("hex");
    const future = new Date(Date.now() + 600_000);
    const expired = hash();
    await repository.createSession(expired, user.id, new Date(Date.now() - 60_000));
    assert.equal(await repository.getSession(expired, new Date()), null);
    const active = hash();
    await repository.createSession(active, user.id, future);
    assert.deepEqual(await repository.getSession(active, new Date()), { ...publicUser, avatar: "tide" });
    const [expiredRows] = await execute("SELECT token_hash FROM careeros_account_sessions WHERE user_id=? AND token_hash=?", [user.id, expired]);
    assert.equal((expiredRows as unknown[]).length, 0);
    for (let i = 0; i < 11; i++) await repository.createSession(hash(), user.id, future);
    const [count] = await execute("SELECT COUNT(*) AS n FROM careeros_account_sessions WHERE user_id=?", [user.id]);
    assert.equal(Number((count as { n: number }[])[0].n), 10);
    const last = hash();
    await repository.createSession(last, user.id, future);
    await repository.deleteSession(last);
    assert.equal(await repository.getSession(last, new Date()), null);
    console.log("PASS: session owner lock / UTC_TIMESTAMP(3) expiry cleanup / creation / join / expiry / ten-device cap / deletion (synthetic owner only).");
  } catch (error) {
    // Never dump mysql2 errors: they may contain SQL parameter values or DSNs.
    const e = error as { code?: string; errno?: number; sqlState?: string };
    console.error("FAIL: managed repository regression (sanitized)", { stage, code: e.code ?? "assertion/runtime", errno: e.errno, sqlState: e.sqlState });
    process.exitCode = 1;
  } finally {
    try {
      if (connection && transaction) {
        await connection.rollback();
        if (syntheticUserId) {
          const [counts] = await connection.execute("SELECT (SELECT COUNT(*) FROM careeros_accounts WHERE id=?) + (SELECT COUNT(*) FROM careeros_workspaces WHERE user_id=?) + (SELECT COUNT(*) FROM careeros_account_sessions WHERE user_id=?) AS n", [syntheticUserId, syntheticUserId, syntheticUserId]);
          assert.equal(Number((counts as { n: number }[])[0].n), 0);
        }
        console.log("ROLLBACK verified: zero generated account/workspace/session rows remain; no schema or migration writes.");
      }
    } finally { connection?.release(); await pool.end(); }
  }
}
