import { MemWal } from "@mysten-incubation/memwal";
import { after } from "next/server";
import { randomUUID } from "node:crypto";
import { config } from "../config";
import { all, get, run } from "../db";

export const NS = {
  dossier: (p: string) => `vesper:dossier:${p}`,
  lessons: (p: string) => `guardian:lessons:${p}`,
  immunity: (p: string) => `player:immunity:${p}`,
};

const clients = new Map<string, MemWal>();

function memwal(namespace: string): MemWal {
  let m = clients.get(namespace);
  if (!m) {
    const c = config();
    m = MemWal.create({
      key: c.MEMWAL_PRIVATE_KEY,
      accountId: c.MEMWAL_ACCOUNT_ID,
      serverUrl: c.MEMWAL_SERVER_URL,
      namespace,
    });
    clients.set(namespace, m);
  }
  return m;
}

export interface OutboxRow {
  id: string;
  player: string;
  namespace: string;
  text: string;
  status: "queued" | "accepted" | "stored" | "failed";
  job_id: string | null;
  blob_id: string | null;
  attempts: number;
  error: string | null;
  created_at: number;
  updated_at: number;
}

async function update(id: string, patch: Partial<OutboxRow>) {
  const keys = Object.keys(patch) as (keyof OutboxRow)[];
  await run(`UPDATE outbox SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE id = ?`, [
    ...keys.map((k) => patch[k] ?? null),
    Date.now(),
    id,
  ]);
}

/** One writer at a time: the relayer allows 60 weighted requests a minute per delegate key. */
let chain: Promise<void> = Promise.resolve();

function retryAfterMs(e: unknown): number | null {
  const msg = String((e as Error)?.message ?? e);
  if (!/429|rate limit/i.test(msg)) return null;
  const m = msg.match(/retry_after_seconds"?\s*:\s*(\d+)/);
  return ((m ? Number(m[1]) : 60) + 2) * 1000;
}

async function drain(id: string) {
  const row = await get<OutboxRow>("SELECT * FROM outbox WHERE id = ?", [id]);
  if (!row || row.status === "stored") return;
  const m = memwal(row.namespace);
  let attempt = Number(row.attempts);
  while (attempt < 5) {
    try {
      attempt++;
      await update(id, { attempts: attempt });
      const accepted = await m.remember(row.text, { idempotencyKey: id });
      await update(id, { status: "accepted", job_id: accepted.job_id, error: null });
      const done = await m.waitForRememberJob(accepted.job_id, { timeoutMs: 120_000, pollIntervalMs: 2500 });
      await update(id, { status: "stored", blob_id: done.blob_id });
      return;
    } catch (e) {
      await update(id, { error: String((e as Error).message ?? e) });
      const wait = retryAfterMs(e);
      if (wait) attempt--; // being told to wait is not a failed attempt
      await new Promise((r) => setTimeout(r, wait ?? 1500 * attempt));
    }
  }
  await update(id, { status: "failed" });
}

/** Queue a write, and on serverless keep the function alive until the queue has drained. */
function enqueue(id: string) {
  chain = chain.then(() => drain(id)).catch(() => {});
  const pending = chain;
  try {
    after(() => pending);
  } catch {
    /* not inside a request (scripts, server start): the process stays alive on its own */
  }
}

async function requeue(rows: { id: string }[]) {
  for (const r of rows) {
    await update(r.id, { status: "queued", attempts: 0 });
    enqueue(r.id);
  }
  return rows.length;
}

/** Re-queue writes that failed or were left unfinished (for example after a restart). */
export async function resumePending(player?: string) {
  const rows = await all<{ id: string }>(
    `SELECT id FROM outbox WHERE status IN ('queued','accepted','failed') ${player ? "AND player = ?" : ""} ORDER BY created_at`,
    player ? [player] : [],
  );
  return requeue(rows);
}

/** A serverless function can be stopped mid-write. Anything untouched for a while is picked up again. */
export async function resumeStale(ids: string[], olderThanMs = 180_000) {
  if (ids.length === 0) return 0;
  const rows = await all<{ id: string }>(
    `SELECT id FROM outbox WHERE id IN (${ids.map(() => "?").join(",")}) AND status IN ('queued','accepted') AND updated_at < ?`,
    [...ids, Date.now() - olderThanMs],
  );
  return requeue(rows);
}

/** Persist to the outbox first, then push to Walrus in the background: queued → accepted → stored. */
export async function remember(player: string, namespace: string, text: string): Promise<string> {
  const id = randomUUID();
  const now = Date.now();
  await run("INSERT INTO outbox (id, player, namespace, text, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?)", [
    id, player, namespace, text, "queued", now, now,
  ]);
  enqueue(id);
  return id;
}

/** Block until every queued write for this player is stored (or failed). */
export async function flush(player: string, timeoutMs = 150_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const row = await get<{ n: number }>("SELECT COUNT(*) AS n FROM outbox WHERE player = ? AND status IN ('queued','accepted')", [player]);
    if (!row || Number(row.n) === 0) return;
    await new Promise((r) => setTimeout(r, 750));
  }
}

export interface RecalledMemory {
  blob_id: string;
  text: string;
  distance: number;
  created_at?: string;
}

/** recall() with the call logged for the on-screen recall panel and /proof. */
export async function recall(player: string, namespace: string, query: string, topK = 60): Promise<RecalledMemory[]> {
  const started = Date.now();
  const res = await memwal(namespace).recall({ query, topK, namespace });
  const results = res.results as RecalledMemory[];
  await run("INSERT INTO recall_log (player, namespace, query, returned, blob_ids, ms, at) VALUES (?,?,?,?,?,?,?)", [
    player, namespace, query, results.length, JSON.stringify(results.map((r) => r.blob_id)), Date.now() - started, Date.now(),
  ]);
  return results;
}

export async function restore(namespace: string) {
  return memwal(namespace).restore(namespace);
}

export async function health() {
  return memwal("default").health();
}

/** Parse tagged JSON payloads such as `LONGCON_V1 {...}` out of recalled text. */
export function parseTagged<T>(tag: string, memories: RecalledMemory[]): (T & { blob_id: string; created_at?: string })[] {
  const out: (T & { blob_id: string; created_at?: string })[] = [];
  for (const m of memories) {
    const i = m.text.indexOf(tag + " ");
    if (i < 0) continue;
    try {
      out.push({ ...(JSON.parse(m.text.slice(i + tag.length + 1)) as T), blob_id: m.blob_id, created_at: m.created_at });
    } catch {
      /* not one of ours */
    }
  }
  return out;
}

/**
 * The outbox is durable but the writer lives in the server process. On a long-running server, a restart picks up
 * anything queued or half-written. Serverless instances rely on resumeStale() instead.
 */
const g = globalThis as unknown as { __longconBooted?: boolean };
if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.VERCEL && !g.__longconBooted) {
  g.__longconBooted = true;
  setTimeout(() => {
    void resumePending()
      .then((n) => n > 0 && console.log(`[memory] resumed ${n} unfinished Walrus writes`))
      .catch(() => {
        g.__longconBooted = false;
      });
  }, 1500);
}
