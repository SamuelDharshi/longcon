import { z } from "zod";
import { handleMonth } from "@/lib/http";
import { decide, openOffer, runCheck } from "@/lib/game";

export const maxDuration = 300;
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), sessionId: z.string(), offerId: z.string() }),
  z.object({ action: z.literal("check"), sessionId: z.string(), offerId: z.string(), tool: z.enum(["trace", "whois", "screen", "balance"]) }),
  z.object({ action: z.literal("decide"), sessionId: z.string(), offerId: z.string(), engage: z.boolean() }),
]);

export const POST = (req: Request) =>
  handleMonth(req, body, async (b) => {
    if (b.action === "open") {
      await openOffer(b.sessionId, b.offerId);
      return { ok: true };
    }
    if (b.action === "check") return runCheck(b.sessionId, b.offerId, b.tool);
    return decide(b.sessionId, b.offerId, b.engage);
  });
