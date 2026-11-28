import { z } from "zod";
import { Receipt } from "mppx";
import { handle, player } from "@/lib/http";
import { explorer } from "@/lib/config";
import { trace } from "@/lib/chain/tatum";
import { NS, remember } from "@/lib/memory/client";
import { buyerFetch, buyerSigner, buyerUsdcBalance, paymentsEnabled, PRICE_USDC } from "@/lib/payments/mpp";

export const maxDuration = 300;

/** The buyer agent: pays the seller agent in Sui USDC over MPP, then verifies the payment digest through Tatum. */
export const POST = (req: Request) =>
  handle(req, z.object({ player, input: z.string().min(1).max(200) }), async (b) => {
    const gate = paymentsEnabled();
    if (!gate.ok) throw new Error(gate.reason);

    const address = buyerSigner().toSuiAddress();
    const balance = await buyerUsdcBalance();
    if (balance < Number(PRICE_USDC)) {
      throw new Error(`The paying wallet ${address} holds ${balance} USDC and needs ${PRICE_USDC}. Get testnet USDC at https://faucet.circle.com (choose Sui, Testnet).`);
    }

    const url = `${new URL(req.url).origin}/api/seller/opinion?input=${encodeURIComponent(b.input)}`;
    const res = await buyerFetch()(url);
    if (!res.ok) throw new Error(`Seller answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const opinion = await res.json();

    // The seller's receipt header names the payment digest. It is checked on-chain below, not taken on trust.
    const paid = res.headers.get("payment-receipt") ? { digest: Receipt.fromResponse(res).reference } : undefined;
    let payment: { digest: string; url: string; verifiedByTatum: boolean; amount: string } | null = null;
    if (paid) {
      // Do not trust the seller's own report: read the payment back through Tatum gRPC.
      let t = await trace(paid.digest, b.player);
      for (let i = 0; !t.exists && i < 10; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        t = await trace(paid.digest, b.player);
      }
      const toSeller = t.balanceChanges.some((c) => c.address === process.env.SELLER_ADDRESS && Number(c.amount) >= Number(PRICE_USDC) * 1e6);
      payment = { digest: paid.digest, url: explorer.tx(paid.digest), verifiedByTatum: t.exists && toSeller, amount: `${PRICE_USDC} USDC` };
    }

    await remember(b.player, NS.lessons(b.player), `SELLER_V1 ${JSON.stringify({ seller: opinion.seller, useful: opinion.verdict !== "No flag found" || true, input_kind: opinion.checked, paid: PRICE_USDC, digest: paid?.digest ?? null })}`);
    return { opinion, payment };
  });
