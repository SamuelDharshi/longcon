import { NextResponse } from "next/server";
import { all, get } from "@/lib/db";
import { config, explorer } from "@/lib/config";
import { health } from "@/lib/memory/client";
import { paymentsEnabled } from "@/lib/payments/mpp";
import { llmEnabled } from "@/lib/engine/paraphrase";
import { fail } from "@/lib/http";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function GET(req: Request) {
  try {
    const p = new URL(req.url).searchParams.get("player");
    const c = config();
    const outbox = await all<{ blob_id: string | null; status: string }>(
      `SELECT * FROM outbox ${p ? "WHERE player = ?" : ""} ORDER BY created_at DESC LIMIT 200`,
      p ? [p] : [],
    );
    const recalls = await all("SELECT * FROM recall_log ORDER BY id DESC LIMIT 30");
    const tatum = await all("SELECT * FROM tatum_log ORDER BY id DESC LIMIT 40");
    const pool = (await all<{ digest: string; kind: string }>("SELECT * FROM proof_pool ORDER BY created_at")).map((r) => ({
      ...r,
      url: r.kind === "ghost" ? null : explorer.tx(r.digest),
    }));
    const relayer = await health().catch((e: Error) => ({ error: e.message }));
    const rate = async (tool: string) => {
      const r = (await get<{ ok: number | null; n: number }>("SELECT SUM(ok) AS ok, COUNT(*) AS n FROM tatum_log WHERE tool = ?", [tool]))!;
      return Number(r.n) === 0 ? "no calls yet" : `${r.ok ?? 0}/${r.n} calls succeeded`;
    };
    const [traces, whoises, screens] = await Promise.all([rate("trace"), rate("whois"), rate("screen")]);
    const stored = outbox.filter((o) => o.status === "stored").length;
    const names = Number((await get<{ n: number }>("SELECT COUNT(*) AS n FROM suins_names"))?.n ?? 0);
    const llm = (await get<{ u: number | null; f: number | null }>("SELECT SUM(outcome='used') AS u, SUM(outcome!='used') AS f FROM llm_log"))!;
    const llmDetail = () => `${llm.u ?? 0} reworded, ${llm.f ?? 0} fell back to the template`;
    const failedWrites = outbox.filter((o) => o.status === "failed").length;
    const status = [
      { name: "Walrus Memory relayer", ok: !("error" in (relayer as object)), detail: c.MEMWAL_SERVER_URL },
      { name: "Memories stored", ok: failedWrites === 0, detail: `${stored} stored, ${failedWrites} failed` },
      { name: "Trace (Sui gRPC GetTransaction)", ok: true, detail: traces },
      { name: "Whois (Sui gRPC NameService)", ok: true, detail: whoises },
      { name: "Screen (Tatum security API)", ok: true, detail: screens },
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
      stored,
      outbox: outbox.map((o) => ({ ...o, blobUrl: o.blob_id ? explorer.blob(o.blob_id) : null })),
      recalls,
      tatum,
      pool,
    });
  } catch (e) {
    return fail(e);
  }
}
