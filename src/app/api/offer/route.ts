import { z } from "zod";
import { handle } from "@/lib/http";
import { decide, openOffer, runCheck } from "@/lib/game";

export const maxDuration = 60;
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), sessionId: z.string(), offerId: z.string() }),
  z.object({ action: z.literal("check"), sessionId: z.string(), offerId: z.string(), tool: z.enum(["trace", "whois", "screen", "balance"]) }),
  z.object({ action: z.literal("decide"), sessionId: z.string(), offerId: z.string(), engage: z.boolean() }),
]);

export const POST = (req: Request) =>
  handle(req, body, async (b) => {
    if (b.action === "open") {
      openOffer(b.sessionId, b.offerId);
      return { ok: true };
    }
    if (b.action === "check") return runCheck(b.sessionId, b.offerId, b.tool);
    return decide(b.sessionId, b.offerId, b.engage);
  });
