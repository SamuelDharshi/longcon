import { z } from "zod";
import { handle, player } from "@/lib/http";
import { NS, restore } from "@/lib/memory/client";
import { batch } from "@/lib/db";

export const maxDuration = 300;
/** Wipes the local outbox + recall caches for this player, then rebuilds the namespaces from Walrus. */
export const POST = (req: Request) =>
  handle(req, z.object({ player }), async (b) => {
    await batch(["outbox", "recall_log"].map((t) => ({ sql: `DELETE FROM ${t} WHERE player = ?`, args: [b.player] })));
    const dossier = await restore(NS.dossier(b.player));
    const lessons = await restore(NS.lessons(b.player));
    return { dossier, lessons };
  });
