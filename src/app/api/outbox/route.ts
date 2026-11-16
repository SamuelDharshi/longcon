import { NextResponse } from "next/server";
import { outboxStatus } from "@/lib/game";
import { explorer } from "@/lib/config";

export const dynamic = "force-dynamic";
export function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean);
  const rows = (outboxStatus(ids) as { blob_id: string | null }[]).map((r) => ({ ...r, blobUrl: r.blob_id ? explorer.blob(r.blob_id) : null }));
  return NextResponse.json(rows);
}
