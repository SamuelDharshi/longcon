import { z } from "zod";
import { handle, player } from "@/lib/http";
import { batch } from "@/lib/db";

export const maxDuration = 300;
/**
 * "Start fresh": clears everything this app keeps locally for the player. The client then switches to a new
 * player name, which points at brand-new Walrus namespaces, so Vesper starts with no memory of the old one.
 * Walrus blobs cannot be deleted by the SDK; they stay encrypted until their storage period ends.
 */
export const POST = (req: Request) =>
  handle(req, z.object({ player }), async (b) => {
    await batch([
      { sql: "DELETE FROM offers WHERE session_id IN (SELECT id FROM sessions WHERE player = ?)", args: [b.player] },
      ...["sessions", "outbox", "recall_log", "tatum_log"].map((t) => ({ sql: `DELETE FROM ${t} WHERE player = ?`, args: [b.player] })),
    ]);
    return { ok: true };
  });
