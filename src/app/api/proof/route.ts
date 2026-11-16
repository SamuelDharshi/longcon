import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { config, explorer } from "@/lib/config";
import { health } from "@/lib/memory/client";
import { paymentsEnabled } from "@/lib/payments/mpp";
import { llmEnabled } from "@/lib/engine/paraphrase";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export async function GET(req: Request) {
  try {
    const p = new URL(req.url).searchParams.get("player");
    const db = getDb();
    const c = config();
    const outbox = (p ? db.prepare("SELECT * FROM outbox WHERE player = ? ORDER BY created_at DESC LIMIT 200").all(p) : db.prepare("SELECT * FROM outbox ORDER BY created_at DESC LIMIT 200").all()) as { blob_id: string | null }[];
    const recalls = db.prepare("SELECT * FROM recall_log ORDER BY id DESC LIMIT 30").all();
    const tatum = db.prepare("SELECT * FROM tatum_log ORDER BY id DESC LIMIT 40").all();
    const pool = (db.prepare("SELECT * FROM proof_pool ORDER BY created_at").all() as { digest: string; kind: string }[]).map((r) => ({
      ...r,
      url: r.kind === "ghost" ? null : explorer.tx(r.digest),
    }));
    const relayer = await health().catch((e: Error) => ({ error: e.message }));
    const rate = (tool: string) => {
      const r = db.prepare("SELECT SUM(ok) AS ok, COUNT(*) AS n FROM tatum_log WHERE tool = ?").get(tool) as unknown as { ok: number | null; n: number };
      return r.n === 0 ? "no calls yet" : `${r.ok ?? 0}/${r.n} calls succeeded`;
    };
    const stored = outbox.filter((o) => (o as { status?: string }).status === "stored").length;
    const names = (() => {
      try {
        return (db.prepare("SELECT COUNT(*) AS n FROM suins_names").get() as unknown as { n: number }).n;
      } catch {
        return 0;
      }
    })();
    const llmDetail = () => {
      try {
        const r = db.prepare("SELECT SUM(outcome='used') u, SUM(outcome!='used') f FROM llm_log").get() as unknown as { u: number | null; f: number | null };
        return `${r.u ?? 0} reworded, ${r.f ?? 0} fell back to the template`;
      } catch {
        return "no calls yet";
      }
    };
    const failedWrites = outbox.filter((o) => (o as { status?: string }).status === "failed").length;
    const status = [
      { name: "Walrus Memory relayer", ok: !("error" in (relayer as object)), detail: c.MEMWAL_SERVER_URL },
      { name: "Memories stored", ok: failedWrites === 0, detail: `${stored} stored, ${failedWrites} failed` },
      { name: "Trace (Sui gRPC GetTransaction)", ok: true, detail: rate("trace") },
      { name: "Whois (Sui gRPC NameService)", ok: true, detail: rate("whois") },
      { name: "Screen (Tatum security API)", ok: true, detail: rate("screen") },
      { name: "Agent payments (MPP, Sui USDC)", ok: paymentsEnabled().ok, detail: paymentsEnabled().ok ? "seller wallet set" : (paymentsEnabled().reason ?? "off") },
      { name: "Dialogue paraphrase (Claude)", ok: llmEnabled(), detail: llmEnabled() ? llmDetail() : "off: fixed templates are used (set PARAPHRASE_ENABLED=true and an API key to turn on)" },
      { name: "Lookalike SuiNS names", ok: names > 0, detail: `${names} registered on ${c.NETWORK}` },
      { name: "Proof pool", ok: pool.length > 0, detail: `${pool.length} transactions and digests` },
    ];
    return NextResponse.json({
      status,
      network: c.NETWORK,
      relayer: c.MEMWAL_SERVER_URL,
      relayerHealth: relayer,
      grpc: c.TATUM_SUI_GRPC_URL,
      stored: outbox.filter((o) => (o as { status?: string }).status === "stored").length,
      outbox: outbox.map((o) => ({ ...o, blobUrl: o.blob_id ? explorer.blob(o.blob_id) : null })),
      recalls,
      tatum,
      pool,
    });
  } catch (e) {
    return fail(e);
  }
}
