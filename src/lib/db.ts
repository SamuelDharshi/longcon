import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

let db: DatabaseSync | undefined;

export function getDb(): DatabaseSync {
  if (db) return db;
  const file = path.resolve(config().DB_PATH);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec(`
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
  `);
  return db;
}
