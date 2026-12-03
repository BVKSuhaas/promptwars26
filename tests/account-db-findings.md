# Managed account database diagnosis

## Conclusion

No reproducible SQL break was found in registration, workspace initialization/read/write, or session issuance on the current real managed TiDB database. A repository fix is therefore **not justified** by these results, and `server/account-repository.ts` was not modified. One regression invocation failed with sanitized `ETIMEDOUT` before entering its enclosing transaction; a subsequent run and the final verification run passed. This is evidence of a transient connection-acquisition failure, not evidence that it caused the reported registration failure.

The registration route calls `createUser` (account insert + workspace insert in a transaction), then `createSession` (a separate transaction). Its generic exception handler maps non-conflict failures to 503 without exposing the failing stage. The database-only evidence cannot establish which stage failed in the original request. Existing memory-backed HTTP tests do not exercise managed SQL or connectivity.

## Managed guide and schema comparison

Read `/home/ubuntu/skills/webdev/references/database.md`. Development and deployment share the database. No migrations, persistent DDL, seed accounts or real-user mutations were performed. The existing pool already uses the guide's 240-second idle timeout and `maxIdle < connectionLimit`; read operations already retry selected lost-connection errors once. Connection acquisition and writes do not retry. Retrying ambiguous registration writes indiscriminately would be unsafe, so no retry change was made.

Read `server/account-migrate.ts` and `server/account-migrations/0001_accounts.sql`. Sanitized metadata checks found:

- Engine identifies itself as TiDB.
- Known migration `0001_accounts` is recorded and its SHA-256 checksum matches the checked-in SQL.
- The accounts, sessions, workspaces and migration-history tables match migration-defined column names, types, nullability and collations.
- Account primary key and username/email unique indexes match.
- Workspace primary key, session primary key and owner/expiry index match.
- Both owner foreign keys are present and point to the expected account ID column.

No raw metadata rows, database/host names, checksums, credential values, or real account data were displayed. Default expressions were not compared; successful synthetic inserts exercised defaults needed by this flow. This was a comparison of this application's known migration, not an inventory of unrelated database objects.

## Exact SQL evidence

The original statements all succeeded with generated parameters inside one rollback-only transaction:

1. `INSERT INTO careeros_accounts (id,username,email,avatar,password_hash) VALUES (?,?,?,?,?)`
2. `INSERT INTO careeros_workspaces (user_id,entries,revision) VALUES (?, ?, 0)`
3. `SELECT entries,revision FROM careeros_workspaces WHERE user_id=?`
4. `UPDATE careeros_workspaces SET entries=?,revision=revision+1 WHERE user_id=? AND revision=?`
5. `SELECT id FROM careeros_accounts WHERE id=? FOR UPDATE`
6. `DELETE FROM careeros_account_sessions WHERE user_id=? AND expires_at<=UTC_TIMESTAMP(3)` — generated owner only; rolled back.
7. `SELECT token_hash FROM careeros_account_sessions WHERE user_id=? ORDER BY created_at DESC,token_hash DESC`
8. `INSERT INTO careeros_account_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)`
9. Session/account JOIN scoped to the generated token hash.

Unquoted `entries` works in the actual engine, so a reserved-keyword explanation is disproven for these statements in this environment. Quoted workspace SELECT/UPDATE also work, but quoting is not a confirmed fix. `UTC_TIMESTAMP(3)`, millisecond Date parameters, row locking, JSON values and schema defaults worked.

The initial diagnostic mistakenly attempted a second workspace INSERT for the same generated owner after the original INSERT had succeeded. It correctly received `ER_DUP_ENTRY` (1062), then rolled back. The diagnostic was corrected to use a synthetic-only upsert to compare quoted syntax. This was a probe artifact, **not** the registration failure.

## Dedicated regression

Added `tests/account-repository-managed.ts`. It is opt-in and uses actual `MysqlAccountRepository` methods, bound through a test-only pool adapter to one physical connection and one physical transaction. Inner repository begin/commit/rollback/release calls are virtualized; the real enclosing transaction is always rolled back. It makes no application API requests or schema changes. Its synthetic-only deletes exercise repository session cleanup, retention and deletion. After rollback it verifies that zero generated account, workspace or session rows remain.

Passing checks:

- `createUser`, generated email/username lookup, initial empty workspace; realistic generated scrypt-shaped password hash.
- Case-insensitive username and email conflicts map to `AccountConflict`.
- JSON roundtrip and optimistic workspace revision conflicts.
- Profile update scoped to the generated user.
- Session owner lock, expiry cleanup, insertion, JOIN lookup, expired-session rejection, ten-device retention and deletion.
- Explicit zero-row verification after rollback.

Commands:

```sh
RUN_MANAGED_ACCOUNT_REGRESSION=1 pnpm exec tsx tests/account-repository-managed.ts
pnpm exec tsx tests/account-repository-managed.ts # default SKIP, no database access
pnpm typecheck
```

Final managed run: all checks passed; rollback verified. Default safe-skip run and TypeScript check passed. `tests/account-db-diagnostic.ts` is a separate sanitized schema/direct-SQL diagnosis, always rollback-only when run.

## Scope and remaining uncertainty

Only these two test scripts and this findings file were added by this diagnostic task. No changes to `server/account.ts`, client code, environment files, migration SQL or repository implementation were made by this task; concurrent parent changes were left untouched. No commit was created.

To attribute the original registration 503 conclusively requires the parent's request/runtime evidence, particularly whether it happened before database connection acquisition, during `createUser`, or during the subsequent `createSession`. Current SQL and schema evidence rules out the suspected reserved keyword/schema/constraint mismatch for a fresh valid synthetic registration, but does not reproduce published process pool state, separate transaction commits, network instability, or the historical failing request. Commit behavior was intentionally not tested because only non-persisting operations were authorized.
