import mysql, { type Pool, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";

export type AccountUser = { id: string; username: string; email: string; avatar: string };
export type StoredAccount = AccountUser & { passwordHash: string };
export type Workspace = { entries: Record<string, string>; revision: number };
export interface AccountRepository {
  createUser(user: StoredAccount): Promise<void>;
  findByIdentifier(identifier: string): Promise<StoredAccount | null>;
  updateUser(id: string, profile: { username?: string; avatar?: string }): Promise<AccountUser>;
  createSession(hash: string, userId: string, expiresAt: Date): Promise<void>;
  getSession(hash: string, now: Date): Promise<AccountUser | null>;
  deleteSession(hash: string): Promise<void>;
  getWorkspace(userId: string): Promise<Workspace>;
  putWorkspace(userId: string, entries: Record<string, string>, revision: number): Promise<number | null>;
}
export class AccountConflict extends Error {}

export function createAccountPool(): Pool {
  const dsn = process.env.DATABASE_URL;
  if (!dsn) throw new Error("Account database unavailable");
  // maxIdle must be below connectionLimit for mysql2's idle reaper to run.
  return mysql.createPool({ uri: dsn, connectionLimit: 5, maxIdle: 2,
    idleTimeout: 240_000, waitForConnections: true, queueLimit: 50,
    connectTimeout: 10_000, enableKeepAlive: true, timezone: "Z" });
}
const publicUser = (row: RowDataPacket): AccountUser => ({
  id: String(row.id), username: row.username, email: row.email, avatar: row.avatar,
});
export class MysqlAccountRepository implements AccountRepository {
  private pool?: Pool;
  private db(): Pool { return this.pool ??= createAccountPool(); }
  async close(): Promise<void> { await this.pool?.end(); }
  private async read(sql: string, values: (string | Date)[]): Promise<RowDataPacket[]> {
    for (let attempt = 0; ; attempt++) {
      try { return (await this.db().execute<RowDataPacket[]>(sql, values))[0]; }
      catch (error) {
        const code = (error as { code?: string }).code;
        if (attempt === 0 && ["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"].includes(code ?? "")) continue;
        throw error;
      }
    }
  }
  async createUser(user: StoredAccount): Promise<void> {
    const connection = await this.db().getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute("INSERT INTO careeros_accounts (id,username,email,avatar,password_hash) VALUES (?,?,?,?,?)",
        [user.id, user.username, user.email, user.avatar, user.passwordHash]);
      await connection.execute("INSERT INTO careeros_workspaces (user_id,entries,revision) VALUES (?, ?, 0)", [user.id, "{}"]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      if ((error as { code?: string }).code === "ER_DUP_ENTRY") throw new AccountConflict();
      throw error;
    } finally { connection.release(); }
  }
  async findByIdentifier(identifier: string): Promise<StoredAccount | null> {
    const rows = await this.read("SELECT id,username,email,avatar,password_hash FROM careeros_accounts WHERE email=? OR username=? LIMIT 1", [identifier, identifier]);
    return rows[0] ? { ...publicUser(rows[0]), passwordHash: rows[0].password_hash } : null;
  }
  async updateUser(id: string, profile: { username?: string; avatar?: string }): Promise<AccountUser> {
    try {
      await this.db().execute("UPDATE careeros_accounts SET username=COALESCE(?,username),avatar=COALESCE(?,avatar) WHERE id=?", [profile.username ?? null, profile.avatar ?? null, id]);
    } catch (error) {
      if ((error as { code?: string }).code === "ER_DUP_ENTRY") throw new AccountConflict();
      throw error;
    }
    const rows = await this.read("SELECT id,username,email,avatar FROM careeros_accounts WHERE id=?", [id]);
    if (!rows[0]) throw new Error("Account not found");
    return publicUser(rows[0]);
  }
  async createSession(hash: string, userId: string, expiresAt: Date): Promise<void> {
    const connection = await this.db().getConnection();
    try {
      await connection.beginTransaction();
      // Serialize session issuance for this user; retain at most ten active devices.
      await connection.execute("SELECT id FROM careeros_accounts WHERE id=? FOR UPDATE", [userId]);
      await connection.execute("DELETE FROM careeros_account_sessions WHERE user_id=? AND expires_at<=UTC_TIMESTAMP(3)", [userId]);
      const [sessions] = await connection.execute<RowDataPacket[]>("SELECT token_hash FROM careeros_account_sessions WHERE user_id=? ORDER BY created_at DESC,token_hash DESC", [userId]);
      for (const session of sessions.slice(9)) await connection.execute("DELETE FROM careeros_account_sessions WHERE user_id=? AND token_hash=?", [userId, session.token_hash]);
      await connection.execute("INSERT INTO careeros_account_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)", [hash, userId, expiresAt]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }
  async getSession(hash: string, now: Date): Promise<AccountUser | null> {
    const rows = await this.read("SELECT a.id,a.username,a.email,a.avatar FROM careeros_account_sessions s JOIN careeros_accounts a ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?", [hash, now]);
    return rows[0] ? publicUser(rows[0]) : null;
  }
  async deleteSession(hash: string): Promise<void> {
    await this.db().execute("DELETE FROM careeros_account_sessions WHERE token_hash=?", [hash]);
  }
  async getWorkspace(userId: string): Promise<Workspace> {
    const rows = await this.read("SELECT entries,revision FROM careeros_workspaces WHERE user_id=?", [userId]);
    if (!rows[0]) throw new Error("Workspace not found");
    const entries = typeof rows[0].entries === "string" ? JSON.parse(rows[0].entries) : rows[0].entries;
    return { entries, revision: Number(rows[0].revision) };
  }
  async putWorkspace(userId: string, entries: Record<string, string>, revision: number): Promise<number | null> {
    const [result] = await this.db().execute<ResultSetHeader>("UPDATE careeros_workspaces SET entries=?,revision=revision+1 WHERE user_id=? AND revision=?", [JSON.stringify(entries), userId, revision]);
    return result.affectedRows === 1 ? revision + 1 : null;
  }
}
