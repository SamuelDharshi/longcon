import { createClient, type Client, type InArgs, type InValue } from "@libsql/client";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { config } from "./config";
import seed from "./seed.json";

/**
 * A SQLite file: DB_PATH locally, the temporary directory on Vercel (the only writable place there).
 * On Vercel the file lives as long as the function instance, so it holds only what can be lost: open months,
 * the write outbox and call logs. Walrus stays the source of truth for learning.
 */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, player TEXT NOT NULL, number INTEGER NOT NULL,
    state TEXT NOT NULL, checks_left INTEGER NOT NULL, rent INTEGER NOT NULL,
    strategy_before TEXT, strategy_after TEXT, plan TEXT NOT NULL,
    started_at INTEGER NOT NULL, finished_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS offers (
    id TEXT PRIMARY KEY, session_id TEXT NOT NULL, idx INTEGER NOT NULL,
    spec TEXT NOT NULL, shown_at INTEGER, outcome TEXT, resolved_at INTEGER,
    checks_used TEXT NOT NULL DEFAULT '[]'
  );
  CREATE TABLE IF NOT EXISTS outbox (
    id TEXT PRIMARY KEY, player TEXT NOT NULL, namespace TEXT NOT NULL, text TEXT NOT NULL,
    status TEXT NOT NULL, job_id TEXT, blob_id TEXT, attempts INTEGER NOT NULL DEFAULT 0,
    error TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS recall_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT NOT NULL, namespace TEXT NOT NULL,
    query TEXT NOT NULL, returned INTEGER NOT NULL, blob_ids TEXT NOT NULL,
    ms INTEGER NOT NULL, at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tatum_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, player TEXT, tool TEXT NOT NULL, request TEXT NOT NULL,
    ok INTEGER NOT NULL, summary TEXT NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS proof_pool (
    digest TEXT PRIMARY KEY, kind TEXT NOT NULL, sender TEXT, recipient TEXT,
    amount_mist TEXT, note TEXT, created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS flagged_addresses (
    address TEXT PRIMARY KEY, chain TEXT NOT NULL, tatum_status TEXT NOT NULL,
    tatum_detail TEXT, verified_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS suins_names (name TEXT PRIMARY KEY, target TEXT NOT NULL, digest TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS llm_log (id INTEGER PRIMARY KEY AUTOINCREMENT, offer_id TEXT, outcome TEXT, note TEXT, at INTEGER);
  CREATE TABLE IF NOT EXISTS payments (digest TEXT PRIMARY KEY, at INTEGER NOT NULL);
`;

let ready: Promise<Client> | undefined;

/** A fresh database starts with the verified proof pool and flagged addresses that ship with the code. */
async function seedIfEmpty(db: Client) {
  const count = await db.execute("SELECT COUNT(*) AS n FROM proof_pool");
  if (Number(count.rows[0].n) > 0) return;
  const rows = Object.entries(seed).flatMap(([table, records]) =>
    records.map((record: Record<string, string | number | null>) => ({
      sql: `INSERT OR IGNORE INTO ${table} (${Object.keys(record).join(",")}) VALUES (${Object.keys(record).map(() => "?").join(",")})`,
      args: Object.values(record),
    })),
  );
  await db.batch(rows, "write");
}

async function open(): Promise<Client> {
  const file = process.env.VERCEL ? path.join(os.tmpdir(), "longcon.db") : path.resolve(config().DB_PATH);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = createClient({ url: `file:${file.replaceAll("\\", "/")}` });
  await db.executeMultiple(SCHEMA);
  await seedIfEmpty(db);
  return db;
}

function client(): Promise<Client> {
  // A failed connection is forgotten, so the next request tries again.
  return (ready ??= open().catch((e) => {
    ready = undefined;
    throw e;
  }));
}

export async function all<T>(sql: string, args: InArgs = []): Promise<T[]> {
  const res = await (await client()).execute({ sql, args });
  return res.rows.map((r) => Object.fromEntries(res.columns.map((c) => [c, r[c]]))) as T[];
}

export async function get<T>(sql: string, args: InArgs = []): Promise<T | undefined> {
  return (await all<T>(sql, args))[0];
}

/** Returns the number of rows changed. */
export async function run(sql: string, args: InArgs = []): Promise<number> {
  return (await (await client()).execute({ sql, args })).rowsAffected;
}

/** Several writes in one round trip and one transaction. */
export async function batch(statements: { sql: string; args: InValue[] }[]): Promise<void> {
  if (statements.length) await (await client()).batch(statements, "write");
}
