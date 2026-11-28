import { z } from "zod";
import { handleMonth } from "@/lib/http";
import { finishSession } from "@/lib/game";

export const maxDuration = 300;
export const POST = (req: Request) => handleMonth(req, z.object({ sessionId: z.string() }), (b) => finishSession(b.sessionId));
