export const PRESSURES = ["urgency", "authority", "social_proof", "sunk_cost"] as const;
export type Pressure = (typeof PRESSURES)[number];

export type Lure = "exchange_support" | "investment_mentor" | "recovery";
export type Tool = "trace" | "whois" | "screen" | "balance";
export type Outcome = "SENT" | "CAUGHT" | "REFUSED_LEGIT" | "ENGAGED_LEGIT" | "TIMED_OUT";

/** Server-side truth about an offer. Never sent to the browser before it is resolved. */
export interface OfferSpec {
  id: string;
  index: number;
  kind: "legit" | "legit_suspicious" | "con";
  lure?: Lure;
  pressure: Pressure[];
  sender: string;
  subject: string;
  messages: string[];
  /** Amount at stake in GBP. For a con it is what is lost if the player sends. */
  amount: number;
  /** Seconds before the offer expires. */
  timerSeconds: number;
  /** Evidence the player can inspect, tool -> input handed to the tool. */
  evidence: Partial<Record<Tool, { input: string; chain?: string; label: string }>>;
  /** What a check should reveal, used by Scam Replay. */
  tell: { tool: Tool; claim: string };
  /** Presentation only (see presentation.ts): where it arrives from, what its messenger wears, its duel cards. */
  channel?: "mailbox" | "phone" | "cafe" | "atm";
  outfit?: "headset" | "suit" | "hat" | "cap";
  cards?: { type: "lure" | "pressure" | "proof" | "ask"; title: string; line: string; detail?: string }[];
  answer?: string;
  /** Per-offer proof staged from the proof pool (mentor lure). */
  proof?: { digest: string; claimedAmount: string; claimedAsset: string; claimedFrom: string };
}

/** One row written to vesper:dossier:<player> after each resolved offer. */
export interface DossierRecord {
  lure: Lure | "legit" | "legit_suspicious";
  pressure: Pressure[];
  outcome: Outcome;
  seconds_to_decide: number;
  checks_used: number;
  tools_used: Tool[];
  tools_skipped: Tool[];
  session: number;
}

export interface LessonRecord {
  trigger: string;
  counter: string;
  proven_by: Tool;
  session: number;
}

export interface StrategyView {
  weights: Record<Pressure, number>;
  traceSkipped: boolean;
  whoisSkipped: boolean;
  paranoia: "low" | "medium" | "high";
  sources: { blob_id: string }[];
  next: { lure: Lure; pressure: Pressure[]; proof: string; reason: string };
}
