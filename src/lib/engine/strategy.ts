import { DossierRecord, Lure, Pressure, PRESSURES, StrategyView } from "./types";

const BASE = 0.5;
const WIN_GAIN = 0.64; // 0.50 -> 0.82 after one successful con
const CATCH_DECAY = 0.5; // 0.82 -> 0.41 once the player catches it
const REFUSE_DECAY = 0.75;

export type Sourced = DossierRecord & { blob_id: string; created_at?: string };

/** Records are applied oldest -> newest so the weights replay the player's history. */
function chronological(records: Sourced[]): Sourced[] {
  return [...records].sort((a, b) => {
    if (a.session !== b.session) return a.session - b.session;
    return (a.created_at ?? "").localeCompare(b.created_at ?? "");
  });
}

export function computeWeights(records: Sourced[]): Record<Pressure, number> {
  const w = Object.fromEntries(PRESSURES.map((p) => [p, BASE])) as Record<Pressure, number>;
  for (const r of chronological(records)) {
    if (r.lure === "legit" || r.lure === "legit_suspicious") continue;
    for (const p of r.pressure) {
      if (r.outcome === "SENT") w[p] = w[p] + (1 - w[p]) * WIN_GAIN;
      else if (r.outcome === "CAUGHT") w[p] = w[p] * CATCH_DECAY;
      else w[p] = w[p] * REFUSE_DECAY;
    }
  }
  for (const p of PRESSURES) w[p] = Math.round(w[p] * 100) / 100;
  return w;
}

/** A tool counts as skipped when it was skipped in most of the player's recent con encounters. */
function skippedRecently(records: Sourced[], tool: "trace" | "whois"): boolean {
  const cons = chronological(records).filter((r) => r.lure !== "legit" && r.lure !== "legit_suspicious").slice(-3);
  if (cons.length === 0) return true;
  const skipped = cons.filter((r) => r.tools_skipped.includes(tool)).length;
  return skipped * 2 > cons.length;
}

export function paranoiaLevel(records: Sourced[]): "low" | "medium" | "high" {
  const legit = records.filter((r) => r.lure === "legit" || r.lure === "legit_suspicious");
  if (legit.length === 0) return "low";
  const refused = legit.filter((r) => r.outcome === "REFUSED_LEGIT").length;
  const rate = refused / legit.length;
  return rate >= 0.5 ? "high" : rate >= 0.25 ? "medium" : "low";
}

export function hasPastLoss(records: Sourced[]): boolean {
  return records.some((r) => r.outcome === "SENT");
}

export function topPressures(weights: Record<Pressure, number>, n: number): Pressure[] {
  return [...PRESSURES]
    .sort((a, b) => weights[b] - weights[a] || PRESSURES.indexOf(a) - PRESSURES.indexOf(b))
    .slice(0, n);
}

/** The lure is fixed by session number (PRD 5.2); the pressure comes from the recalled weights. */
export function lureForSession(session: number): Lure {
  return session <= 1 ? "exchange_support" : "investment_mentor";
}

export function buildStrategy(records: Sourced[], session: number): StrategyView {
  const weights = computeWeights(records);
  const traceSkipped = skippedRecently(records, "trace");
  const whoisSkipped = skippedRecently(records, "whois");
  const pressure = topPressures(weights, 2);
  const lure = lureForSession(session);
  const proof = lure === "investment_mentor" ? "Sui tx digest \"profit receipt\"" : "SuiNS lookalike + fake ticket ID";
  const reason =
    records.length === 0
      ? "no memories yet: opening with the generic playbook"
      : traceSkipped && lure === "investment_mentor"
        ? "she never Traces, so a receipt will pass"
        : traceSkipped
          ? "she does not verify before paying"
          : "she verifies on-chain, so Vesper leans on slower pressure";
  return {
    weights,
    traceSkipped,
    whoisSkipped,
    paranoia: paranoiaLevel(records),
    sources: records.map((r) => ({ blob_id: r.blob_id })),
    next: { lure, pressure, proof, reason },
  };
}

/**
 * The memory a speech bubble can point at. If a con worked, cite the latest one on her strongest pressure.
 * If none ever did, cite the most recent memory instead, so she can say "you caught me last time".
 */
export function citeWeakness(
  records: Sourced[],
  weights: Record<Pressure, number>,
): { pressure: Pressure; blob_id: string | null; worked: boolean } {
  const pressure = topPressures(weights, 1)[0];
  const ordered = chronological(records);
  const sent = ordered.filter((r) => r.outcome === "SENT");
  if (sent.length) {
    const match = [...sent].reverse().find((r) => r.pressure.includes(pressure)) ?? sent[sent.length - 1];
    return { pressure, blob_id: match.blob_id, worked: true };
  }
  const last = [...ordered].reverse().find((r) => r.lure !== "legit" && r.lure !== "legit_suspicious") ?? ordered[ordered.length - 1];
  return { pressure, blob_id: last?.blob_id ?? null, worked: false };
}
