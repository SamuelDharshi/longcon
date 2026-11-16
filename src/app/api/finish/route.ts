import { z } from "zod";
import { handle } from "@/lib/http";
import { finishSession } from "@/lib/game";

export const maxDuration = 120;
export const POST = (req: Request) => handle(req, z.object({ sessionId: z.string() }), (b) => finishSession(b.sessionId));
