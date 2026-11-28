import { z } from "zod";
import { handle, player } from "@/lib/http";
import { guardian } from "@/lib/game";

export const maxDuration = 300;
export const POST = (req: Request) => handle(req, z.object({ player, input: z.string().min(1).max(200) }), (b) => guardian(b.player, b.input));
