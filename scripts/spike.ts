/**
 * Day-1 risk spike against the real services (no mocks):
 *   1. MemWal remember -> wait -> recall from a *fresh* client
 *   2. Tatum Sui gRPC GetTransaction (existing + non-existing digest)
 *   3. Tatum Sui gRPC NameService lookup
 *   4. Tatum /v3/security/address on a candidate address
 * Run: npm run spike -- [tronAddress]
 */
import { config } from "../src/lib/config";
import { recall, remember, flush, NS } from "../src/lib/memory/client";
import { getDb } from "../src/lib/db";
import { screen, trace, whois } from "../src/lib/chain/tatum";

const player = "spike";
const ok = (s: string) => console.log(`  ✔ ${s}`);

async function main() {
  const c = config();
  console.log(`network=${c.NETWORK} relayer=${c.MEMWAL_SERVER_URL} grpc=${c.TATUM_SUI_GRPC_URL}`);

  console.log("1. MemWal");
  const marker = `SPIKE_V1 ${JSON.stringify({ at: new Date().toISOString(), note: "urgency worked" })}`;
  const id = remember(player, NS.dossier(player), marker);
  await flush(player);
  const row = getDb().prepare("SELECT status, blob_id, error FROM outbox WHERE id = ?").get(id) as {
    status: string;
    blob_id: string | null;
    error: string | null;
  };
  if (row.status !== "stored") throw new Error(`remember did not reach stored: ${JSON.stringify(row)}`);
  ok(`stored blob ${row.blob_id}`);
  const hits = await recall(player, NS.dossier(player), "urgency worked");
  if (!hits.some((h) => h.blob_id === row.blob_id)) throw new Error("recall did not return the memory just written");
  ok(`recall returned ${hits.length} memories incl. the new blob`);

  console.log("2. Tatum gRPC GetTransaction");
  const known = getDb().prepare("SELECT digest FROM proof_pool LIMIT 1").get() as { digest: string } | undefined;
  if (known) {
    const t = await trace(known.digest);
    if (!t.exists) throw new Error("proof-pool digest not found");
    ok(`found ${known.digest} sender ${t.sender}`);
  } else {
    console.log("  (no proof-pool tx yet: run npm run seed:proof, then re-run the spike)");
  }
  const ghost = "5".repeat(43) + "A";
  const g = await trace(ghost);
  if (g.exists) throw new Error("fabricated digest unexpectedly exists");
  ok("non-existent digest reported as not found");

  console.log("3. Tatum gRPC NameService");
  const w = await whois("sui.sui");
  ok(`sui.sui resolved=${w.resolved} ${w.address ?? ""}`);

  console.log("4. Tatum security API");
  const tron = process.argv[2];
  if (tron) {
    const s = await screen(tron, "TRON");
    ok(`${tron} → ${s.detail}`);
  } else {
    console.log("  (pass a TRON address as argv to test)");
  }
  console.log("spike complete");
}

main().catch((e) => {
  console.error("SPIKE FAILED:", e);
  process.exit(1);
});
