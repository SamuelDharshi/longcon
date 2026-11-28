import { z } from "zod";
import { handle, player } from "@/lib/http";
import { carry } from "@/lib/carry";
import { startSession } from "@/lib/game";

export const maxDuration = 300;
export const POST = (req: Request) => handle(req, z.object({ player }), async (b) => {
  const month = await startSession(b.player);
  return { ...month, ...(await carry(month.sessionId)) };
});
