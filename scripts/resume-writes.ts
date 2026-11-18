/** Pushes any failed or unfinished Walrus writes again. Run: npm run resume -- [player] */
import { flush, resumePending } from "../src/lib/memory/client";
import { getDb } from "../src/lib/db";

async function main() {
  const player = process.argv[2];
  const n = resumePending(player);
  console.log(`re-queued ${n} writes`);
  const who = player ?? (getDb().prepare("SELECT player FROM outbox LIMIT 1").get() as { player: string } | undefined)?.player;
  if (who) await flush(who, 600_000);
  console.log(getDb().prepare("SELECT status, COUNT(*) n FROM outbox GROUP BY status").all());
}
main();
