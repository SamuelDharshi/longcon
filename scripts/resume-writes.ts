/** Pushes any failed or unfinished Walrus writes again. Run: npm run resume -- [player] */
import { flush, resumePending } from "../src/lib/memory/client";
import { all, get } from "../src/lib/db";

async function main() {
  const player = process.argv[2];
  const n = await resumePending(player);
  console.log(`re-queued ${n} writes`);
  const who = player ?? (await get<{ player: string }>("SELECT player FROM outbox LIMIT 1"))?.player;
  if (who) await flush(who, 600_000);
  console.log(await all("SELECT status, COUNT(*) AS n FROM outbox GROUP BY status"));
}
main();
