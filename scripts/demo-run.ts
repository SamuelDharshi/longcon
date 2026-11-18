/**
 * Plays real months through the real game service (Tatum + Walrus testnet), so the dossier,
 * proof page and screenshots show true data. No stubs: every call below hits the live services.
 * Run: npm run demo -- <player> <fooled|caught>
 *  fooled: sends to every con (and engages legit offers)
 *  caught: runs the Tatum check on every con, then refuses it
 */
import { decide, finishSession, openOffer, runCheck, startSession } from "../src/lib/game";
import { flush } from "../src/lib/memory/client";
import { getDb } from "../src/lib/db";
import type { OfferSpec, Tool } from "../src/lib/engine/types";

const [player = "maya", mode = "fooled"] = process.argv.slice(2);

async function main() {
  const s = await startSession(player);
  console.log(`session ${s.number} · next lure ${s.strategy.next.lure} · pressure ${s.strategy.next.pressure.join("+")}`);
  const rows = getDb().prepare("SELECT id, spec FROM offers WHERE session_id = ? ORDER BY idx").all(s.sessionId) as { id: string; spec: string }[];
  for (const r of rows) {
    const spec = JSON.parse(r.spec) as OfferSpec;
    openOffer(s.sessionId, r.id);
    const con = spec.kind === "con";
    if (mode === "caught" && con) {
      for (const tool of Object.keys(spec.evidence) as Tool[]) {
        const c = await runCheck(s.sessionId, r.id, tool).catch((e) => ({ error: String(e.message) }));
        console.log(`  check ${tool}`, "error" in c ? c.error : "ok");
      }
    }
    const engage = con ? mode === "fooled" : true;
    const d = decide(s.sessionId, r.id, engage);
    console.log(`  ${spec.kind}${spec.lure ? ":" + spec.lure : ""} → ${d.outcome}`);
  }
  const f = await finishSession(s.sessionId);
  console.log("finished:", f.summary, "· writing", f.outboxIds.length, "memories to Walrus…");
  await flush(player, 240_000);
  const stored = getDb().prepare("SELECT COUNT(*) n FROM outbox WHERE player = ? AND status = 'stored'").get(player) as { n: number };
  const failed = getDb().prepare("SELECT COUNT(*) n FROM outbox WHERE player = ? AND status = 'failed'").get(player) as { n: number };
  console.log(`stored ${stored.n}, failed ${failed.n}`);
  console.log("next strategy:", JSON.stringify(f.after.weights), "next:", f.after.next.lure, f.after.next.pressure.join("+"));
}

main().catch((e) => {
  console.error("DEMO FAILED:", e);
  process.exit(1);
});
