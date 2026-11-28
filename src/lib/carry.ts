import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import type { InValue } from "@libsql/client";
import { all, batch } from "./db";

/**
 * The open month travels with the player. Serverless instances do not share a disk, so each response carries the
 * session as an encrypted blob and the next request brings it back. It is encrypted because it holds the truth about
 * every offer, which the player must not see, and authenticated so it cannot be edited.
 */
type Row = Record<string, InValue>;
interface Carried {
  session: Row;
  offers: Row[];
  /** This month's memory writes, so the end screen can list all of them. */
  writes?: Row[];
}

const key = () => createHash("sha256").update(`longcon-session:${process.env.MPP_SECRET_KEY || process.env.MEMWAL_PRIVATE_KEY}`).digest();

export function seal(data: Carried): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(deflateRawSync(JSON.stringify(data))), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unseal(state: string): Carried {
  const raw = Buffer.from(state, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(inflateRawSync(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()])).toString());
}

const upsert = (table: "sessions" | "offers", row: Row) => ({
  sql: `INSERT OR REPLACE INTO ${table} (${Object.keys(row).join(",")}) VALUES (${Object.keys(row).map(() => "?").join(",")})`,
  args: Object.values(row),
});

/** Write the carried month into this instance's database before handling the request. */
export async function restoreCarried(state: unknown, sessionId: string) {
  if (typeof state !== "string" || !state) return;
  let data: Carried;
  try {
    data = unseal(state);
  } catch {
    throw new Error("This saved month is not valid. Start a new one.");
  }
  if (data.session.id !== sessionId) throw new Error("This saved month belongs to another session.");
  await batch([
    upsert("sessions", data.session),
    ...data.offers.map((o) => upsert("offers", o)),
    // Never overwrite: this instance may know a newer status for a write than the browser does.
    ...(data.writes ?? []).map((w) => ({
      sql: `INSERT OR IGNORE INTO outbox (${Object.keys(w).join(",")}) VALUES (${Object.keys(w).map(() => "?").join(",")})`,
      args: Object.values(w),
    })),
  ]);
}

/** The month as it now stands, with a revision number so the browser never replaces newer state with older. */
export async function carry(sessionId: string) {
  const [session] = await all<Row>("SELECT * FROM sessions WHERE id = ?", [sessionId]);
  if (!session) return {};
  const offers = await all<Row>("SELECT * FROM offers WHERE session_id = ? ORDER BY idx", [sessionId]);
  const writes = await all<Row>(
    "SELECT id, player, namespace, text, status, blob_id, created_at, updated_at FROM outbox WHERE player = ? AND created_at >= ?",
    [session.player, session.started_at],
  );
  const rev = offers.reduce(
    (n, o) => n + (o.shown_at ? 1 : 0) + (o.outcome ? 10 : 0) + (JSON.parse(String(o.checks_used)) as unknown[]).length * 10,
    session.state === "finished" ? 1000 : 0,
  );
  return { sessionId, state: seal({ session, offers, writes }), rev };
}
