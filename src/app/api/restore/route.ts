import { z } from "zod";
import { handle, player } from "@/lib/http";
import { NS, restore } from "@/lib/memory/client";
import { getDb } from "@/lib/db";

export const maxDuration = 120;
/** Wipes the local outbox + recall caches for this player, then rebuilds the namespaces from Walrus. */
export const POST = (req: Request) =>
  handle(req, z.object({ player }), async (b) => {
    const db = getDb();
    db.prepare("DELETE FROM outbox WHERE player = ?").run(b.player);
    db.prepare("DELETE FROM recall_log WHERE player = ?").run(b.player);
    const dossier = await restore(NS.dossier(b.player));
    const lessons = await restore(NS.lessons(b.player));
    return { dossier, lessons };
  });
