/** Creates a separate seller wallet for the payment demo and writes SELLER_ADDRESS (and its key) to .env. Run: npm run seller:address */
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import fs from "node:fs";
import { randomBytes } from "node:crypto";

const text = fs.existsSync(".env") ? fs.readFileSync(".env", "utf8") : "";
if (/^SELLER_ADDRESS=.+/m.test(text)) {
  if (!/^MPP_SECRET_KEY=.+/m.test(text)) fs.appendFileSync(".env", `MPP_SECRET_KEY=${randomBytes(32).toString("base64")}
`);
  console.log("SELLER_ADDRESS is already set in .env");
  process.exit(0);
}
const kp = Ed25519Keypair.generate();
fs.writeFileSync(".env", `${text}${text && !text.endsWith("\n") ? "\n" : ""}\n# Seller agent wallet (receives the 0.05 USDC second-opinion payments)\nSELLER_ADDRESS=${kp.toSuiAddress()}\nSELLER_PRIVATE_KEY=${kp.getSecretKey()}\n`);
console.log(`Seller address saved: ${kp.toSuiAddress()}`);
