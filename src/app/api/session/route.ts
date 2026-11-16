import { z } from "zod";
import { handle, player } from "@/lib/http";
import { startSession } from "@/lib/game";

export const maxDuration = 60;
export const POST = (req: Request) => handle(req, z.object({ player }), (b) => startSession(b.player));
