import type { OfferSpec } from "./types";

export interface ChainChange {
  address: string;
  coinType: string;
  amount: string;
}

export interface Verdict {
  claimed: string;
  actual: string;
  matches: boolean;
}

const short = (a?: string) => (a && a.length > 14 ? `${a.slice(0, 8)}…${a.slice(-6)}` : (a ?? "unknown"));

/** Compares what the offer says a transaction is against what Tatum reads from the chain. */
export function judgeProof(
  proof: NonNullable<OfferSpec["proof"]>,
  trace: { exists: boolean; sender?: string; balanceChanges: ChainChange[] },
): Verdict {
  const claimed = `${proof.claimedAmount} ${proof.claimedAsset} from ${proof.claimedFrom}`;
  if (!trace.exists) return { claimed, actual: "No transaction with that digest exists on Sui.", matches: false };

  const sui = trace.balanceChanges.filter((c) => c.coinType.endsWith("::sui::SUI") && Number(c.amount) > 0);
  const real = sui.reduce((m, c) => Math.max(m, Number(c.amount) / 1e9), 0);
  const actual = `${real.toLocaleString(undefined, { maximumFractionDigits: 6 })} SUI sent by ${short(trace.sender)}`;

  const assetFound =
    proof.claimedAsset === "SUI" ? sui.length > 0 : trace.balanceChanges.some((c) => c.coinType.toUpperCase().includes(proof.claimedAsset.toUpperCase()));
  const amountOk = proof.claimedAsset !== "SUI" || Math.abs(real - Number(proof.claimedAmount.replace(/,/g, ""))) < 1e-6;
  return { claimed, actual, matches: assetFound && amountOk };
}
