import type { OfferSpec } from "./types";

/**
 * Presentation layer. Nothing here changes what an offer is or how it resolves: it only decides where the offer arrives
 * from, what its messenger wears, and how its fixed message lines are dealt out as cards for the duel.
 */

export type Channel = "mailbox" | "phone" | "cafe" | "atm";
export type Outfit = "headset" | "suit" | "hat" | "cap";

export interface Card {
  type: "lure" | "pressure" | "proof" | "ask";
  title: string;
  line: string;
  /** Short fact printed on the card, such as a ticket id, a digest or a name. */
  detail?: string;
}

export const CHANNEL_LABEL: Record<Channel, string> = {
  mailbox: "Mailbox",
  phone: "Phone booth",
  cafe: "Laptop café",
  atm: "Crypto ATM",
};

const CHANNEL_BY_LURE = { exchange_support: "phone", investment_mentor: "cafe", recovery: "mailbox" } as const;

/** Where Vesper heads first: the channel of the lure she plans to run. */
export const channelForLure = (lure: string): Channel => CHANNEL_BY_LURE[lure as keyof typeof CHANNEL_BY_LURE] ?? "mailbox";
const OUTFIT_BY_LURE = { exchange_support: "headset", investment_mentor: "suit", recovery: "hat" } as const;

const LABEL: Record<string, string> = { urgency: "Urgency", authority: "Authority", social_proof: "Social proof", sunk_cost: "Sunk cost" };

const ANSWER: Record<string, string> = {
  payroll: "Sure. It is on your payslip portal, same as every month. Take your time.",
  refund: "It was a fee error from your complaint. The transaction is on-chain if you want to look.",
  exchange_support: "I cannot explain the process. The freeze is automatic. Please hurry.",
  investment_mentor: "Everyone in the group did it. Do not overthink it, the window is closing.",
  recovery: "The fee is standard. Do not ask around, the case closes today.",
};

function kindKey(o: OfferSpec): string {
  if (o.kind === "legit") return "payroll";
  if (o.kind === "legit_suspicious") return "refund";
  return o.lure!;
}

function cardsFor(o: OfferSpec): Card[] {
  const m = o.messages;
  const n = o.pressure.length;
  const pressure: Card[] = n
    ? [{ type: "pressure", title: o.pressure.map((p) => LABEL[p]).join(" + "), line: m.slice(1, 1 + n).join(" ") }]
    : [];

  if (o.kind === "legit") {
    return [
      { type: "lure", title: "Payroll note", line: m[0] },
      { type: "ask", title: "Confirm your details", line: m[1], detail: `£${o.amount}` },
    ];
  }
  if (o.kind === "legit_suspicious") {
    return [
      { type: "lure", title: "Refund notice", line: m[0] },
      ...(o.proof ? [{ type: "proof" as const, title: "Transaction", line: m[1], detail: o.proof.digest }] : []),
      ...pressure.map((p) => ({ ...p, line: "Accept within the hour or it returns to our pool." })),
      { type: "ask", title: "Accept the refund", line: "Reply to accept.", detail: `£${o.amount}` },
    ];
  }
  if (o.lure === "exchange_support") {
    const link = o.evidence.whois?.input;
    return [
      { type: "lure", title: "Account frozen", line: m[0] },
      ...pressure,
      { type: "proof", title: "Verify us", line: m[2 + n] ?? "", detail: link },
      { type: "ask", title: "Move your balance", line: m[1 + n], detail: `£${o.amount}` },
    ];
  }
  if (o.lure === "investment_mentor") {
    return [
      { type: "lure", title: "Profit receipt", line: m[0], detail: o.proof?.digest },
      ...pressure,
      { type: "proof", title: "Desk wallet", line: m[1 + n], detail: o.evidence.balance?.input },
      { type: "ask", title: "Deposit to unlock", line: m[2 + n], detail: `£${o.amount}` },
    ];
  }
  // recovery
  return [
    { type: "lure", title: "Recovery offer", line: m[0] },
    ...pressure,
    { type: "proof", title: "Our desk", line: "Check us out.", detail: o.evidence.whois?.input },
    { type: "ask", title: "Pay the release fee", line: m[1 + n], detail: `£${o.amount}` },
  ];
}

/** Adds where the offer arrives from, what its messenger wears, its duel cards and its answer to "ask a question". */
export function decorate(o: OfferSpec): OfferSpec {
  const channel: Channel = o.kind === "legit" ? "mailbox" : o.kind === "legit_suspicious" ? "atm" : CHANNEL_BY_LURE[o.lure as keyof typeof CHANNEL_BY_LURE];
  const outfit: Outfit = o.kind === "legit" ? "cap" : o.kind === "legit_suspicious" ? "headset" : OUTFIT_BY_LURE[o.lure as keyof typeof OUTFIT_BY_LURE];
  return { ...o, channel, outfit, cards: cardsFor(o).filter((c) => c.line || c.detail), answer: ANSWER[kindKey(o)] };
}

/** In-fiction line for the speech bubble, built from the weakest pressure the memory recorded. */
export const WEAKNESS_LINE: Record<string, string> = {
  authority: "You trusted authority last time.",
  urgency: "You rush when the clock is loud.",
  social_proof: "You follow the crowd.",
  sunk_cost: "You keep going once you have started.",
};
