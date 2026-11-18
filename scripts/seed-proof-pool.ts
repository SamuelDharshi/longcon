/**
 * Builds the proof pool with REAL on-chain data:
 *  - tiny SUI transfers from the team wallet (kind mismatch / match)
 *  - well-formed digests that do not exist (kind ghost)
 *  - TRON addresses that Tatum itself returns as "invalid" (flagged_addresses)
 * Every digest is re-read through Tatum gRPC before it is stored.
 * Run: npm run seed:proof
 */
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { decodeSuiPrivateKey } from "@mysten/sui/cryptography";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { Transaction } from "@mysten/sui/transactions";
import { requestSuiFromFaucetV2, getFaucetHost } from "@mysten/sui/faucet";
import { toBase58 } from "@mysten/sui/utils";
import { randomBytes } from "node:crypto";
import { config } from "../src/lib/config";
import { getDb } from "../src/lib/db";
import { screen, trace } from "../src/lib/chain/tatum";

const MISMATCH = 6;
const MATCH = 4;
const GHOST = 10;

async function main() {
  const c = config();
  if (c.NETWORK !== "testnet") throw new Error("Proof-pool seeding is testnet-only. For mainnet, fund the pool deliberately.");
  const pk = process.env.PROOF_WALLET_PRIVATE_KEY;
  if (!pk) throw new Error("PROOF_WALLET_PRIVATE_KEY is required (a team-owned testnet wallet, suiprivkey1...)");
  const signer = Ed25519Keypair.fromSecretKey(
    pk.startsWith("suiprivkey") ? decodeSuiPrivateKey(pk).secretKey : Buffer.from(pk.replace(/^0x/, ""), "hex"),
  );
  const address = signer.toSuiAddress();
  const db = getDb();

  // Writes go to the public fullnode; every read-back goes through Tatum.
  const writer = new SuiGrpcClient({ network: "testnet", baseUrl: "https://fullnode.testnet.sui.io" });
  const { balance } = await writer.core.getBalance({ owner: address });
  console.log(`team wallet ${address} balance ${Number(balance.balance) / 1e9} SUI`);
  if (Number(balance.balance) < 0.5e9) {
    console.log("requesting testnet faucet funds…");
    await requestSuiFromFaucetV2({ host: getFaucetHost("testnet"), recipient: address });
    await new Promise((r) => setTimeout(r, 6000));
  }

  const have = (kind: string) => (db.prepare("SELECT COUNT(*) n FROM proof_pool WHERE kind = ?").get(kind) as { n: number }).n;
  const insert = db.prepare("INSERT OR IGNORE INTO proof_pool (digest, kind, sender, recipient, amount_mist, note, created_at) VALUES (?,?,?,?,?,?,?)");

  for (const [kind, target] of [["mismatch", MISMATCH], ["match", MATCH]] as const) {
    for (let i = have(kind); i < target; i++) {
      const recipient = Ed25519Keypair.generate().toSuiAddress();
      const amount = 1_000_000 + Math.floor(Math.random() * 4) * 1_000_000; // 0.001–0.004 SUI
      const tx = new Transaction();
      const [coin] = tx.splitCoins(tx.gas, [amount]);
      tx.transferObjects([coin], recipient);
      const res = await writer.core.signAndExecuteTransaction({ transaction: tx, signer, include: { effects: true } });
      const digest = (res.Transaction ?? res.FailedTransaction)?.digest;
      if (!digest || res.FailedTransaction) throw new Error(`transfer failed: ${JSON.stringify(res)}`);
      await writer.core.waitForTransaction({ digest });
      // Re-read through Tatum before trusting it.
      let t = await trace(digest);
      for (let n = 0; !t.exists && n < 15; n++) {
        await new Promise((r) => setTimeout(r, 2000));
        t = await trace(digest);
      }
      if (!t.exists) throw new Error(`Tatum still cannot see ${digest} after 30s.`);
      insert.run(digest, kind, t.sender ?? address, recipient, String(amount), `${kind} tx`, Date.now());
      console.log(`  ${kind} ${digest} (${amount / 1e9} SUI)`);
    }
  }

  for (let i = have("ghost"); i < GHOST; i++) {
    const digest = toBase58(randomBytes(32));
    const t = await trace(digest);
    if (t.exists) continue; // astronomically unlikely, but verify rather than assume
    insert.run(digest, "ghost", null, null, null, "well-formed digest that does not exist", Date.now());
    console.log(`  ghost ${digest}`);
  }

  const candidates = (process.env.CANDIDATE_FLAGGED_TRON_ADDRESSES ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const flag = db.prepare("INSERT OR REPLACE INTO flagged_addresses (address, chain, tatum_status, tatum_detail, verified_at) VALUES (?,?,?,?,?)");
  for (const a of candidates) {
    const r = await screen(a, "TRON");
    flag.run(a, "TRON", r.status, r.detail, Date.now());
    console.log(`  TRON ${a} → ${r.detail}${r.status === "invalid" ? "  (kept)" : "  (not flagged by Tatum, ignored by the game)"}`);
  }

  const counts = db.prepare("SELECT kind, COUNT(*) n FROM proof_pool GROUP BY kind").all();
  const flagged = (db.prepare("SELECT COUNT(*) n FROM flagged_addresses WHERE tatum_status = 'invalid'").get() as { n: number }).n;
  console.log("proof pool:", counts, "flagged TRON:", flagged);
}

main().catch((e) => {
  console.error("SEED FAILED:", e);
  process.exit(1);
});
