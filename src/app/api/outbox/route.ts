import { NextResponse } from "next/server";
import { outboxStatus } from "@/lib/game";
import { explorer } from "@/lib/config";
import { resumeStale } from "@/lib/memory/client";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(Boolean);
  await resumeStale(ids);
  const rows = (await outboxStatus(ids)).map((r) => ({ ...r, blobUrl: r.blob_id ? explorer.blob(r.blob_id) : null }));
  return NextResponse.json(rows);
}
