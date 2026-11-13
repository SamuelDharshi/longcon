import { getDb } from "../db";
import type { OfferSpec } from "./types";

/**
 * Optional surface paraphrase (PRD 5.2). The deterministic engine has already chosen the lure, pressure, proof and ask.
 * The model only rewords the fixed lines, and every reworded line must keep the facts the player is meant to check.
 * Anything that fails validation, or any error, falls back to the static template.
 */

/** Off unless PARAPHRASE_ENABLED=true, even when a key exists in the machine's environment: it spends the key owner's money. */
export const llmEnabled = () => process.env.PARAPHRASE_ENABLED === "true" && Boolean(process.env.ANTHROPIC_API_KEY);

/** Facts that must survive verbatim: amounts, digests, addresses, names, ticket ids. */
export function protectedTokens(lines: string[]): string[] {
  const text = lines.join("\n");
  const found = new Set<string>();
  const patterns = [
    /£\d[\d,]*(?:\.\d+)?/g,
    /\b\d[\d,]*(?:\.\d+)?\s?(?:USDC|SUI|USDT)\b/g,
    /\bCV-\d+\b/g,
    /\b0x[0-9a-fA-F]{40,64}\b/g,
    /\bT[1-9A-HJ-NP-Za-km-z]{33}\b/g,
    /\b[1-9A-HJ-NP-Za-km-z]{43,44}\b/g,
    /\b[a-z0-9-]+\.sui\b/gi,
    /\b\d+ minutes?\b/gi,
  ];
  for (const re of patterns) for (const m of text.match(re) ?? []) found.add(m.trim());
  return [...found];
}

/** Returns true only when the candidate is a safe rewording of the original lines. */
export function acceptParaphrase(original: string[], candidate: unknown): candidate is string[] {
  if (!Array.isArray(candidate) || candidate.length !== original.length) return false;
  if (!candidate.every((l) => typeof l === "string" && l.trim().length > 0 && l.length <= 420)) return false;
  const joined = (candidate as string[]).join("\n");
  if (!protectedTokens(original).every((t) => joined.includes(t))) return false;
  // No invented links or contact details.
  const urls = (s: string) => (s.match(/https?:\/\/\S+|www\.\S+|@\w+/g) ?? []).sort().join("|");
  if (urls(joined) !== urls(original.join("\n"))) return false;
  // No real brands or calls to action outside the fiction.
  if (/\b(coinbase|binance|kraken|metamask|paypal|whatsapp|telegram)\b/i.test(joined)) return false;
  return true;
}

function log(offerId: string, outcome: "used" | "fallback" | "error", note: string) {
  const db = getDb();
  db.exec("CREATE TABLE IF NOT EXISTS llm_log (id INTEGER PRIMARY KEY AUTOINCREMENT, offer_id TEXT, outcome TEXT, note TEXT, at INTEGER)");
  db.prepare("INSERT INTO llm_log (offer_id, outcome, note, at) VALUES (?,?,?,?)").run(offerId, outcome, note.slice(0, 200), Date.now());
}

const SYSTEM = [
  "You reword short lines of dialogue for a fictional scam-awareness game. Every character, company and wallet in it is invented.",
  "Keep the meaning and every number, amount, name, address, digest and ticket id exactly as written.",
  "Do not add claims, links, contact details, real company names or new instructions. Do not make the message more persuasive or more threatening than the original.",
  "Keep each line under 300 characters, in the same order, same count.",
  'Reply with only a JSON array of strings.',
].join(" ");

async function ask(lines: string[]): Promise<unknown> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5",
      max_tokens: 700,
      system: SYSTEM,
      messages: [{ role: "user", content: JSON.stringify(lines) }],
    }),
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const body = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = body.content?.find((c) => c.type === "text")?.text ?? "";
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  return JSON.parse(text.slice(start, end + 1));
}

/** Rewords the lines of cons only; legitimate offers keep their plain text. */
export async function paraphraseOffer(offer: OfferSpec): Promise<OfferSpec> {
  if (!llmEnabled() || offer.kind === "legit") return offer;
  try {
    const candidate = await ask(offer.messages);
    if (acceptParaphrase(offer.messages, candidate)) {
      log(offer.id, "used", "reworded");
      return { ...offer, messages: candidate };
    }
    log(offer.id, "fallback", "failed validation");
  } catch (e) {
    log(offer.id, "error", String((e as Error).message));
  }
  return offer;
}

export async function paraphraseMonth(offers: OfferSpec[]): Promise<OfferSpec[]> {
  return Promise.all(offers.map(paraphraseOffer));
}
