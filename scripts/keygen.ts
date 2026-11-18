/**
 * Creates a fresh, throwaway Sui keypair for the proof pool and writes the private key into .env.
 * The key is never printed. Only the public address is shown.
 * Run: npm run keygen
 */
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import fs from "node:fs";

const file = ".env";
const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
if (/^PROOF_WALLET_PRIVATE_KEY=.+/m.test(text)) {
  console.error("PROOF_WALLET_PRIVATE_KEY is already set in .env. Remove it first if you want a new one.");
  process.exit(1);
}

const kp = Ed25519Keypair.generate();
const line = `PROOF_WALLET_PRIVATE_KEY=${kp.getSecretKey()}`;
const next = /^PROOF_WALLET_PRIVATE_KEY=\s*$/m.test(text)
  ? text.replace(/^PROOF_WALLET_PRIVATE_KEY=\s*$/m, line)
  : `${text}${text && !text.endsWith("\n") ? "\n" : ""}${line}\n`;
fs.writeFileSync(file, next);
console.log(`Saved a new key to .env. Wallet address: ${kp.toSuiAddress()}`);
console.log("Seeding will fund it from the testnet faucet.");
