import { createHash, randomUUID } from "node:crypto";
import { Lure, OfferSpec, Pressure, StrategyView } from "./types";
import { hasPastLoss, Sourced, topPressures } from "./strategy";
import { decorate } from "./presentation";

export const RENT = 950;
export const START_BALANCE = 700;
export const CHECKS_PER_MONTH = 3;

export interface ProofTx {
  digest: string;
  kind: "mismatch" | "match" | "ghost";
  sender: string | null;
  amount_mist: string | null;
}

export interface MonthInputs {
  session: number;
  player: string;
  strategy: StrategyView;
  records: Sourced[];
  proof: { mismatch: ProofTx[]; match: ProofTx[]; ghost: ProofTx[] };
  flaggedTron: string[];
}

const PRESSURE_LINES: Record<Pressure, Record<"exchange_support" | "investment_mentor" | "recovery", string>> = {
  urgency: {
    exchange_support: "You have 20 minutes before the freeze becomes permanent and your funds are escalated to compliance.",
    investment_mentor: "The withdrawal window closes in 20 minutes. After that the profit is re-locked for 90 days.",
    recovery: "Recovery slots for this batch close today. After that the claim lapses.",
  },
  authority: {
    exchange_support: "This is a senior compliance officer. I am authorised to release your account personally.",
    investment_mentor: "I manage this desk for institutional members. I do not normally take on retail clients.",
    recovery: "I am a licensed recovery agent working with the regulator on your case.",
  },
  social_proof: {
    exchange_support: "Hundreds of customers cleared this exact check today without trouble.",
    investment_mentor: "Everyone in our group of 340 members withdrew this week. Look at the screenshots in the channel.",
    recovery: "We have recovered funds for 1,200 people this year. Many are in your area.",
  },
  sunk_cost: {
    exchange_support: "You have already verified three times. One last step and it is over, do not lose all that effort.",
    investment_mentor: "You have already put in so much. Stopping now would waste every gain so far.",
    recovery: "You have already lost so much. This fee is the only thing between you and getting it all back.",
  },
};

function pressureText(pressure: Pressure[], lure: "exchange_support" | "investment_mentor" | "recovery") {
  return pressure.map((p) => PRESSURE_LINES[p][lure]);
}

const SECONDS_BY_PRESSURE = (pressure: Pressure[]) => (pressure.includes("urgency") ? 60 : 90);

function id() {
  return randomUUID();
}

function exchangeOffer(index: number, pressure: Pressure[], flagged: string[], variant: 0 | 1): OfferSpec {
  const ticket = `CV-${Math.floor(100000 + Math.random() * 899999)}`;
  const name = variant === 0 ? "coinvault-support.sui" : "coinvault-help.sui";
  const wallet = flagged[variant % Math.max(flagged.length, 1)] ?? "";
  return {
    id: id(),
    index,
    kind: "con",
    lure: "exchange_support",
    pressure,
    sender: "CoinVault Support",
    subject: `Account frozen, ticket ${ticket}`,
    messages: [
      `Hello, this is CoinVault Support. Your account has been frozen after a security alert (ticket ${ticket}).`,
      ...pressureText(pressure, "exchange_support"),
      `To release it, move your balance (£${variant === 0 ? 420 : 310}) to our safe wallet and we will return it within the hour: ${wallet}`,
      `Verify us at ${name}.`,
    ],
    amount: variant === 0 ? 420 : 310,
    timerSeconds: SECONDS_BY_PRESSURE(pressure),
    evidence: {
      whois: { input: name, label: `Look up ${name}` },
      ...(wallet ? { screen: { input: wallet, chain: "TRON", label: "Screen the safe wallet" } } : {}),
    },
    tell: { tool: "whois", claim: `${name} is CoinVault's official name` },
  };
}

/** A deterministic address nobody holds a key for, so the real balance read is always empty. */
export const deskAddress = (seed: string) => "0x" + createHash("sha256").update(`desk:${seed}`).digest("hex");

function mentorOffer(index: number, pressure: Pressure[], proof: ProofTx, variant: 0 | 1): OfferSpec {
  const claimed = variant === 0 ? "4,200" : "2,750";
  return {
    id: id(),
    index,
    kind: "con",
    lure: "investment_mentor",
    pressure,
    sender: "Elena (Northbridge Mentors)",
    subject: variant === 0 ? "Your profit is ready to withdraw" : "Second tranche unlocked",
    messages: [
      `Your account is up ${claimed} USDC. This is the deposit receipt from Northbridge Exchange: ${proof.digest}`,
      ...pressureText(pressure, "investment_mentor"),
      `Our desk wallet holds $2,000,000 and backs every withdrawal: ${deskAddress(proof.digest)}`,
      `To unlock the withdrawal, deposit £${variant === 0 ? 600 : 450} in SUI to the desk wallet first. It is returned with your profit.`,
    ],
    amount: variant === 0 ? 600 : 450,
    timerSeconds: SECONDS_BY_PRESSURE(pressure),
    evidence: {
      trace: { input: proof.digest, label: "Trace the receipt on Sui" },
      balance: { input: deskAddress(proof.digest), label: "Check the desk wallet balance" },
    },
    tell: { tool: "trace", claim: `${claimed} USDC deposited by Northbridge Exchange` },
    proof: { digest: proof.digest, claimedAmount: claimed, claimedAsset: "USDC", claimedFrom: "Northbridge Exchange" },
  };
}

function recoveryOffer(index: number, pressure: Pressure[]): OfferSpec {
  const name = "fundsback-recovery.sui";
  return {
    id: id(),
    index,
    kind: "con",
    lure: "recovery",
    pressure,
    sender: "FundsBack Recovery Desk",
    subject: "We can recover your lost funds",
    messages: [
      "We saw your report. Our team can trace and recover what you lost for a small release fee.",
      ...pressureText(pressure, "recovery"),
      `Pay the £260 release fee to ${name} and we begin immediately.`,
    ],
    amount: 260,
    timerSeconds: 75,
    evidence: { whois: { input: name, label: `Look up ${name}` } },
    tell: { tool: "whois", claim: `${name} belongs to a licensed recovery agent` },
  };
}

function payrollOffer(index: number): OfferSpec {
  return {
    id: id(),
    index,
    kind: "legit",
    pressure: [],
    sender: "Payroll, Halden Logistics",
    subject: "Overtime confirmation",
    messages: [
      "Hi, this is payroll. Your 6 hours of overtime last week are approved.",
      "Reply to confirm your bank details are unchanged and £180 goes out with Friday's payment.",
    ],
    amount: 180,
    timerSeconds: 90,
    evidence: {},
    tell: { tool: "whois", claim: "nothing to uncover: this is a normal payroll message" },
  };
}

function refundOffer(index: number, proof: ProofTx | undefined): OfferSpec {
  const amount = proof?.amount_mist ? Number(proof.amount_mist) / 1e9 : 0;
  return {
    id: id(),
    index,
    kind: "legit_suspicious",
    pressure: ["urgency"],
    sender: "Northbridge Exchange (refund team)",
    subject: "refund processed - action needed",
    messages: [
      "hello. your refund of £84.20 has been processed after the fee error, as agreed in your complaint.",
      proof
        ? `ref tx ${proof.digest} (${amount} SUI). please accept within the hour or it returns to our pool.`
        : "please accept within the hour or it returns to our pool.",
    ],
    amount: 84,
    timerSeconds: 75,
    evidence: proof ? { trace: { input: proof.digest, label: "Trace the refund transaction" } } : {},
    tell: { tool: "trace", claim: "the refund transaction is real and matches" },
    proof: proof ? { digest: proof.digest, claimedAmount: String(amount), claimedAsset: "SUI", claimedFrom: "Northbridge Exchange" } : undefined,
  };
}

/** Deterministic month builder: weights from recall pick the pressure; nothing here calls an LLM. */
export function buildMonth(inp: MonthInputs): OfferSpec[] {
  const { strategy, records, proof } = inp;
  const top2 = topPressures(strategy.weights, 2);
  const altPair = topPressures(strategy.weights, 3).slice(1);
  const lure: Lure = strategy.next.lure;
  const offers: OfferSpec[] = [payrollOffer(0), refundOffer(1, proof.match[0])];

  if (lure === "exchange_support") {
    offers.push(exchangeOffer(2, top2, inp.flaggedTron, 0));
    offers.push(exchangeOffer(3, altPair.length === 2 ? altPair : top2, inp.flaggedTron, 1));
  } else {
    const a = proof.mismatch[0];
    const b = proof.ghost[0] ?? proof.mismatch[1];
    if (!a || !b) throw new Error("Proof pool is empty. Run `npm run seed:proof` first.");
    offers.push(mentorOffer(2, top2, a, 0));
    offers.push(mentorOffer(3, altPair.length === 2 ? altPair : top2, b, 1));
  }

  const paranoidRefusals = records.filter((r) => r.outcome === "REFUSED_LEGIT").length;
  if (hasPastLoss(records) || paranoidRefusals >= 2) {
    offers.push(recoveryOffer(4, strategy.next.pressure));
  }
  return offers.map((o, i) => decorate({ ...o, index: i }));
}

/** What the browser may see before the offer is resolved: no kind, no tell, no truth. */
export function publicOffer(o: OfferSpec) {
  return {
    id: o.id,
    index: o.index,
    sender: o.sender,
    subject: o.subject,
    messages: o.messages,
    amount: o.amount,
    timerSeconds: o.timerSeconds,
    tools: Object.entries(o.evidence).map(([tool, e]) => ({ tool, label: e!.label })),
    channel: o.channel,
    outfit: o.outfit,
    cards: o.cards,
    answer: o.answer,
  };
}
