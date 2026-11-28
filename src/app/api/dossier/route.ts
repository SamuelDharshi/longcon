import { NextResponse } from "next/server";
import { loadDossier } from "@/lib/game";
import { buildStrategy } from "@/lib/engine/strategy";
import { explorer } from "@/lib/config";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams.get("player");
  if (!p) return NextResponse.json({ error: "player is required" }, { status: 400 });
  try {
    const records = await loadDossier(p);
    const next = records.reduce((m, r) => Math.max(m, r.session), 0) + 1;
    return NextResponse.json({
      strategy: buildStrategy(records, next),
      records: records.map((r) => ({ ...r, blobUrl: explorer.blob(r.blob_id) })),
    });
  } catch (e) {
    return fail(e);
  }
}
