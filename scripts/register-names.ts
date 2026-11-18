/**
 * Registers the lookalike SuiNS names the cons use, on testnet, with real transactions.
 * Each name is owned by the team wallet and points at a throwaway address, so Whois shows a name that
 * resolves to an address that is not the brand's. Every registration is read back through Tatum.
 * Run: npm run register:names
 */
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { decodeSuiPrivateKey } from "@mysten/sui/cryptography";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { Transaction } from "@mysten/sui/transactions";
import { SuinsClient, SuinsTransaction } from "@mysten/suins";
import { config } from "../src/lib/config";
import { getDb } from "../src/lib/db";
import { whois } from "../src/lib/chain/tatum";

const NAMES = ["coinvault-support.sui", "coinvault-help.sui", "fundsback-recovery.sui"];

async function main() {
  const c = config();
  if (c.NETWORK !== "testnet") throw new Error("Name registration is testnet-only here. Register mainnet names deliberately.");
  const pk = process.env.PROOF_WALLET_PRIVATE_KEY;
  if (!pk) throw new Error("PROOF_WALLET_PRIVATE_KEY is required");
  const signer = Ed25519Keypair.fromSecretKey(
    pk.startsWith("suiprivkey") ? decodeSuiPrivateKey(pk).secretKey : Buffer.from(pk.replace(/^0x/, ""), "hex"),
  );
  const owner = signer.toSuiAddress();

  const client = new SuiGrpcClient({ network: "testnet", baseUrl: "https://fullnode.testnet.sui.io" });
  if (!process.env.PYTH_ACCESS_TOKEN) {
    throw new Error("PYTH_ACCESS_TOKEN is required: SuiNS prices SUI through a keyed Pyth feed. See the README for how to get one.");
  }
  const suins = new SuinsClient({ client, network: "testnet", pythAccessToken: process.env.PYTH_ACCESS_TOKEN });
  const db = getDb();
  db.exec("CREATE TABLE IF NOT EXISTS suins_names (name TEXT PRIMARY KEY, target TEXT NOT NULL, digest TEXT NOT NULL, created_at INTEGER NOT NULL)");

  for (const name of NAMES) {
    const have = await whois(name);
    if (have.resolved) {
      console.log(`  ${name} already resolves to ${have.address}`);
      continue;
    }
    const target = Ed25519Keypair.generate().toSuiAddress();
    const tx = new Transaction();
    const suinsTx = new SuinsTransaction(suins, tx);
    const coinConfig = suins.config.coins.SUI;
    const priceInfoObjectId = (await suins.getPriceInfoObject(tx, coinConfig.feed))[0];
    const nft = suinsTx.register({ domain: name, years: 1, coinConfig, priceInfoObjectId });
    suinsTx.setTargetAddress({ nft, address: target });
    tx.transferObjects([nft], owner);
    tx.setSenderIfNotSet(owner);

    const res = await client.core.signAndExecuteTransaction({ transaction: tx, signer, include: { effects: true } });
    const digest = (res.Transaction ?? res.FailedTransaction)?.digest;
    if (!digest || res.FailedTransaction) throw new Error(`registering ${name} failed: ${JSON.stringify(res.FailedTransaction ?? res)}`);
    await client.core.waitForTransaction({ digest });

    // Trust only what Tatum can read back.
    let seen = await whois(name);
    for (let n = 0; !seen.resolved && n < 15; n++) {
      await new Promise((r) => setTimeout(r, 2000));
      seen = await whois(name);
    }
    if (!seen.resolved) throw new Error(`Tatum cannot resolve ${name} yet (tx ${digest}).`);
    db.prepare("INSERT OR REPLACE INTO suins_names (name, target, digest, created_at) VALUES (?,?,?,?)").run(name, seen.address ?? target, digest, Date.now());
    console.log(`  ${name} → ${seen.address}  (tx ${digest})`);
  }
  console.log("done");
}

main().catch((e) => {
  console.error("REGISTER FAILED:", e);
  process.exit(1);
});
