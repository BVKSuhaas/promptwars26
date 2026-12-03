import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import path from "node:path";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { createAccountPool } from "./account-repository";

export async function migrateAccounts(): Promise<void> {
  const pool = createAccountPool();
  let connection: PoolConnection | undefined;
  let locked = false;
  try {
    const version = "0001_accounts";
    const sql = await readFile(new URL("./account-migrations/0001_accounts.sql", import.meta.url), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    connection = await pool.getConnection();
    // A normal restart should be read-only: do not lock or execute DDL on an
    // existing installation unless a schema version is actually missing.
    const applied = async (): Promise<boolean> => {
      const [rows] = await connection!.execute<RowDataPacket[]>("SELECT checksum FROM careeros_account_migrations WHERE version=?", [version]);
      if (!rows[0]) return false;
      if (rows[0].checksum !== checksum) throw new Error("Applied migration checksum changed");
      return true;
    };
    try {
      if (await applied()) { console.log("Account schema ready; no changes."); return; }
    } catch (error) {
      if ((error as {code?: string}).code !== "ER_NO_SUCH_TABLE") throw error;
    }
    const [lockRows] = await connection.execute<RowDataPacket[]>("SELECT GET_LOCK('careeros_accounts_migration', 20) AS acquired");
    if (Number(lockRows[0].acquired) !== 1) throw new Error("Migration lock unavailable");
    locked = true;
    await connection.execute(`CREATE TABLE IF NOT EXISTS careeros_account_migrations (
      version VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
      checksum CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB`);
    if (await applied()) {
      console.log("Account migration 0001_accounts already applied; no changes.");
      return;
    }
    // MySQL DDL auto-commits. Each statement is additive and repeatable; history is
    // recorded only after all statements succeed, so a partial failure can be retried.
    for (const statement of sql.split(";").map((part) => part.trim()).filter(Boolean)) await connection.execute(statement);
    await connection.execute("INSERT INTO careeros_account_migrations (version,checksum) VALUES (?,?)", [version, checksum]);
    console.log("Account migration 0001_accounts applied (schema only; no seed accounts).");
  } finally {
    try { if (locked && connection) await connection.execute("SELECT RELEASE_LOCK('careeros_accounts_migration')"); }
    finally { connection?.release(); await pool.end(); }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  void migrateAccounts().catch(() => {
    console.error("Account migration failed. Check database availability and migration state; no credentials were logged.");
    process.exitCode = 1;
  });
}
