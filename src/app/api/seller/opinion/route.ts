import { NextResponse } from "next/server";
import { detect } from "@/lib/game";
import { screen, trace, whois } from "@/lib/chain/tatum";
import { paymentsEnabled, PRICE_USDC, sellerGate } from "@/lib/payments/mpp";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * The seller agent. It answers 402 Payment Required until a Sui USDC payment (MPP) is verified on-chain,
 * then returns an independent risk read built from live Tatum calls.
 */
export async function GET(req: Request) {
  const gate = paymentsEnabled();
  if (!gate.ok) return NextResponse.json({ error: gate.reason }, { status: 503 });

  const paid = await sellerGate().charge({ amount: PRICE_USDC })(req);
  if (paid.status === 402) return paid.challenge;

  const answer = await (async () => {
    const input = new URL(req.url).searchParams.get("input")?.trim() ?? "";
    const kind = detect(input);
    if (kind === "unknown") return Response.json({ error: "Unsupported input" }, { status: 400 });

    if (kind === "tron" || kind === "evm") {
      const r = await screen(input, kind === "tron" ? "TRON" : "ETH", "seller");
      return Response.json({
        seller: "Tatum risk desk",
        verdict: r.status === "invalid" ? "High risk" : "No flag found",
        reasons: [r.detail],
        checked: "Tatum security API",
      });
    }
    if (kind === "sui_digest") {
      const t = await trace(input, "seller");
      return Response.json({
        seller: "Tatum risk desk",
        verdict: t.exists ? "Transaction exists" : "High risk",
        reasons: t.exists ? [`Sent by ${t.sender}`, `${t.balanceChanges.length} balance changes`] : ["No such transaction on Sui"],
        checked: "Sui gRPC GetTransaction",
      });
    }
    const w = await whois(input, "seller");
    return Response.json({
      seller: "Tatum risk desk",
      verdict: w.resolved ? "Name resolves" : "High risk",
      reasons: [w.resolved ? `Points to ${w.address ?? w.reverseNames?.join(", ")}` : "Not registered on SuiNS"],
      checked: "Sui gRPC NameService",
    });
  })();
  return paid.withReceipt(answer);
}
