import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { RowDataPacket } from "mysql2/promise";
import { createAccountPool } from "../server/account-repository";

// Never prints DSN, database names, metadata rows, credentials or account rows.
const pool = createAccountPool();
let connection;
let transaction = false;
try {
  connection = await pool.getConnection();
  const [version] = await connection.execute<RowDataPacket[]>("SELECT VERSION() AS version");
  console.log("Engine is TiDB:", /tidb/i.test(String(version[0].version)));
  const tables = ["careeros_accounts", "careeros_workspaces", "careeros_account_sessions", "careeros_account_migrations"];
  const expected: Record<string, Record<string, [string, string, string | null]>> = {
    careeros_accounts: { id: ["char(36)", "NO", "ascii_bin"], username: ["varchar(32)", "NO", "utf8mb4_unicode_ci"], email: ["varchar(254)", "NO", "utf8mb4_unicode_ci"], avatar: ["varchar(16)", "NO", "ascii_bin"], password_hash: ["varchar(255)", "NO", "ascii_bin"], created_at: ["datetime(3)", "NO", null] },
    careeros_workspaces: { user_id: ["char(36)", "NO", "ascii_bin"], entries: ["json", "NO", null], revision: ["bigint unsigned", "NO", null], updated_at: ["datetime(3)", "NO", null] },
    careeros_account_sessions: { token_hash: ["char(64)", "NO", "ascii_bin"], user_id: ["char(36)", "NO", "ascii_bin"], expires_at: ["datetime(3)", "NO", null], created_at: ["datetime(3)", "NO", null] },
    careeros_account_migrations: { version: ["varchar(80)", "NO", "ascii_bin"], checksum: ["char(64)", "NO", "ascii_bin"], applied_at: ["datetime(3)", "NO", null] },
  };
  for (const table of tables) {
    const [columns] = await connection.execute<RowDataPacket[]>("SELECT COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLLATION_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=?", [table]);
    const matches = columns.length === Object.keys(expected[table]).length && columns.every(row => {
      const value = expected[table][row.COLUMN_NAME];
      return value && String(row.COLUMN_TYPE).replace(/bigint\(20\)/, "bigint") === value[0] && row.IS_NULLABLE === value[1] && row.COLLATION_NAME === value[2];
    });
    console.log(`${table}: migration-defined columns/types/nullability/collations match = ${matches}`);
    assert(matches, "Schema shape differs from migration");
  }
  const sql = await readFile(new URL("../server/account-migrations/0001_accounts.sql", import.meta.url), "utf8");
  const [history] = await connection.execute<RowDataPacket[]>("SELECT checksum FROM careeros_account_migrations WHERE version=?", ["0001_accounts"]);
  console.log("Known migration recorded with matching checksum:", history.length === 1 && history[0].checksum === createHash("sha256").update(sql).digest("hex"));
  const [indexes] = await connection.execute<RowDataPacket[]>("SELECT TABLE_NAME,INDEX_NAME,NON_UNIQUE,COLUMN_NAME,SEQ_IN_INDEX FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN (?,?,?)", tables.slice(0, 3));
  const has = (table: string, name: string, columns: string[], unique: boolean) => {
    const rows = indexes.filter(r => r.TABLE_NAME === table && r.INDEX_NAME === name).sort((a,b) => Number(a.SEQ_IN_INDEX)-Number(b.SEQ_IN_INDEX));
    return rows.length === columns.length && rows.every((r,i) => r.COLUMN_NAME === columns[i] && Number(r.NON_UNIQUE) === Number(!unique));
  };
  console.log("Account primary/username/email unique constraints match:", has(tables[0], "PRIMARY", ["id"], true) && has(tables[0], "careeros_accounts_username_unique", ["username"], true) && has(tables[0], "careeros_accounts_email_unique", ["email"], true));
  console.log("Workspace primary and session primary/owner-expiry index match:", has(tables[1], "PRIMARY", ["user_id"], true) && has(tables[2], "PRIMARY", ["token_hash"], true) && has(tables[2], "careeros_session_owner_expiry", ["user_id", "expires_at"], false));
  const [fks] = await connection.execute<RowDataPacket[]>("SELECT TABLE_NAME,CONSTRAINT_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME,REFERENCED_COLUMN_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN (?,?) AND REFERENCED_TABLE_NAME IS NOT NULL", [tables[1], tables[2]]);
  console.log("Both migration-defined owner foreign keys present:", fks.length === 2 && fks.every(r => r.COLUMN_NAME === "user_id" && r.REFERENCED_TABLE_NAME === tables[0] && r.REFERENCED_COLUMN_NAME === "id"));
  await connection.beginTransaction(); transaction = true;
  const id = randomUUID(), suffix = randomBytes(12).toString("hex");
  const user = [id, `probe_${suffix}`, `probe_${suffix}@example.test`, "orbit", `synthetic_${randomBytes(32).toString("hex")}`];
  await connection.execute("INSERT INTO careeros_accounts (id,username,email,avatar,password_hash) VALUES (?,?,?,?,?)", user);
  console.log("Valid generated account INSERT: PASS (uncommitted)");
  const probe = async (label: string, sql: string, values: unknown[]) => {
    try { await connection!.execute(sql, values); console.log(`${label}: PASS`); }
    catch (error) { const e = error as {code?: string; errno?: number; sqlState?: string}; console.log(`${label}: ${e.code}; errno=${e.errno}; sqlState=${e.sqlState}`); }
  };
  await probe("Original workspace INSERT", "INSERT INTO careeros_workspaces (user_id,entries,revision) VALUES (?, ?, 0)", [id, "{}"]);
  await probe("Original workspace SELECT", "SELECT entries,revision FROM careeros_workspaces WHERE user_id=?", [id]);
  await probe("Original workspace UPDATE", "UPDATE careeros_workspaces SET entries=?,revision=revision+1 WHERE user_id=? AND revision=?", ["{}", id, 0]);
  await connection.execute("INSERT INTO careeros_workspaces (user_id,`entries`,revision) VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE revision=0", [id, "{}"]);
  const [workspace] = await connection.execute<RowDataPacket[]>("SELECT `entries`,revision FROM careeros_workspaces WHERE user_id=?", [id]);
  assert.equal(Number(workspace[0].revision), 0);
  await connection.execute("UPDATE careeros_workspaces SET `entries`=?,revision=revision+1 WHERE user_id=? AND revision=?", [JSON.stringify({ "careeros.v1": "synthetic" }), id, 0]);
  console.log("Quoted workspace INSERT/SELECT/UPDATE: PASS");
  await connection.execute("SELECT id FROM careeros_accounts WHERE id=? FOR UPDATE", [id]);
  await probe("Original session expired-row cleanup", "DELETE FROM careeros_account_sessions WHERE user_id=? AND expires_at<=UTC_TIMESTAMP(3)", [id]);
  await probe("Original session retention SELECT", "SELECT token_hash FROM careeros_account_sessions WHERE user_id=? ORDER BY created_at DESC,token_hash DESC", [id]);
  // Generated owner only, no deletions or queries involving real users.
  const tokenHash = createHash("sha256").update(randomBytes(32)).digest("hex");
  await connection.execute("INSERT INTO careeros_account_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)", [tokenHash, id, new Date(Date.now() + 60_000)]);
  const [sessions] = await connection.execute<RowDataPacket[]>("SELECT a.id,a.username,a.email,a.avatar FROM careeros_account_sessions s JOIN careeros_accounts a ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?", [tokenHash, new Date()]);
  assert.equal(sessions.length, 1);
  console.log("Synthetic session INSERT/JOIN/owner lock: PASS");
} catch (error) {
  const e = error as { code?: string; errno?: number };
  console.error("Diagnostic failed (sanitized):", e.code ?? "assertion/runtime", e.errno ?? "");
  process.exitCode = 1;
} finally {
  if (connection) { if (transaction) { await connection.rollback(); console.log("Single transaction rolled back; no synthetic account/workspace/session persisted."); } connection.release(); }
  await pool.end();
}
