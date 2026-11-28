import { USDC, USDC_TESTNET, sui as suiServer } from "@suimpp/mpp/server";
import { sui as suiClientMethod, USDC as USDC_CLIENT, USDC_TESTNET as USDC_TESTNET_CLIENT } from "@suimpp/mpp/client";
import { Mppx as MppxServer } from "mppx/server";
import { Mppx as MppxClient } from "mppx/client";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { decodeSuiPrivateKey } from "@mysten/sui/cryptography";
import { config } from "../config";
import { get, run } from "../db";

export const PRICE_USDC = "0.05";

export function paymentsEnabled(): { ok: boolean; reason?: string } {
  if (!process.env.SELLER_ADDRESS) return { ok: false, reason: "SELLER_ADDRESS is not set (run `npm run seller:address`)." };
  if (!process.env.MPP_SECRET_KEY) return { ok: false, reason: "MPP_SECRET_KEY is not set (run `npm run seller:address`)." };
  if (!process.env.PROOF_WALLET_PRIVATE_KEY) return { ok: false, reason: "PROOF_WALLET_PRIVATE_KEY is not set." };
  return { ok: true };
}

const net = () => config().NETWORK;
const fullnode = () => (net() === "mainnet" ? "https://fullnode.mainnet.sui.io:443" : "https://fullnode.testnet.sui.io:443");

/**
 * Replay protection for payment digests. On Vercel it holds per function instance, which is enough for testnet.
 */
const store = {
  async has(digest: string) {
    return Boolean(await get("SELECT digest FROM payments WHERE digest = ?", [digest]));
  },
  async set(digest: string) {
    await run("INSERT OR IGNORE INTO payments (digest, at) VALUES (?,?)", [digest, Date.now()]);
  },
};

function makeGate() {
  return MppxServer.create({
    secretKey: process.env.MPP_SECRET_KEY!,
    methods: [
      suiServer({
        currency: net() === "mainnet" ? USDC : USDC_TESTNET,
        recipient: process.env.SELLER_ADDRESS!,
        network: net(),
        rpcUrl: fullnode(),
        store,
      }),
    ],
  });
}

let gate: ReturnType<typeof makeGate> | undefined;
/** The seller agent's payment gate: answers 402 until a Sui USDC payment of the right size is verified on-chain. */
export function sellerGate() {
  return (gate ??= makeGate());
}

export function buyerSigner(): Ed25519Keypair {
  const pk = process.env.PROOF_WALLET_PRIVATE_KEY!;
  return Ed25519Keypair.fromSecretKey(pk.startsWith("suiprivkey") ? decodeSuiPrivateKey(pk).secretKey : Buffer.from(pk.replace(/^0x/, ""), "hex"));
}

/** The buyer agent: an HTTP client that pays any 402 from the seller automatically in Sui USDC. */
export function buyerFetch() {
  const client = new SuiGrpcClient({ network: net(), baseUrl: fullnode() });
  const mppx = MppxClient.create({
    methods: [suiClientMethod({ client, signer: buyerSigner(), currency: net() === "mainnet" ? USDC_CLIENT : USDC_TESTNET_CLIENT })],
  });
  return mppx.fetch.bind(mppx);
}

export async function buyerUsdcBalance(): Promise<number> {
  const client = new SuiGrpcClient({ network: net(), baseUrl: fullnode() });
  const coinType = (net() === "mainnet" ? USDC : USDC_TESTNET).type;
  const { balance } = await client.core.getBalance({ owner: buyerSigner().toSuiAddress(), coinType });
  return Number(balance.balance) / 1e6;
}
