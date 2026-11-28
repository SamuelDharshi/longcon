import { randomUUID } from "node:crypto";
import { all, batch, get, run } from "./db";
import { balance, screen, trace, whois } from "./chain/tatum";
import { NS, parseTagged, recall, remember } from "./memory/client";
import { buildMonth, CHECKS_PER_MONTH, publicOffer, ProofTx, RENT, START_BALANCE } from "./engine/month";
import { buildStrategy, citeWeakness, Sourced } from "./engine/strategy";
import { DossierRecord, LessonRecord, OfferSpec, Outcome, Tool } from "./engine/types";
import { judgeProof } from "./engine/verdict";
import { paraphraseMonth } from "./engine/paraphrase";

export const AGG_NS = "defense:aggregate";
const DOSSIER_QUERY = (player: string) => `LONGCON_V1 dossier for ${player}: lure pressure outcome tools skipped`;
const LESSON_QUERY = (player: string) => `LESSON_V1 counter-move lessons for ${player}`;

interface SessionRow {
  id: string;
  player: string;
  number: number;
  state: "open" | "finished";
  checks_left: number;
  rent: number;
  strategy_before: string | null;
  strategy_after: string | null;
  plan: string;
}
interface OfferRow {
  id: string;
  session_id: string;
  idx: number;
  spec: string;
  shown_at: number | null;
  outcome: Outcome | null;
  checks_used: string;
}

export async function loadDossier(player: string): Promise<Sourced[]> {
  const mem = await recall(player, NS.dossier(player), DOSSIER_QUERY(player));
  return parseTagged<DossierRecord>("LONGCON_V1", mem);
}

export async function loadLessons(player: string) {
  const mem = await recall(player, NS.lessons(player), LESSON_QUERY(player));
  return parseTagged<LessonRecord>("LESSON_V1", mem);
}

async function proofPool() {
  const rows = await all<ProofTx>("SELECT digest, kind, sender, amount_mist FROM proof_pool ORDER BY RANDOM()");
  return {
    mismatch: rows.filter((r) => r.kind === "mismatch"),
    match: rows.filter((r) => r.kind === "match"),
    ghost: rows.filter((r) => r.kind === "ghost"),
  };
}

async function flaggedTron(): Promise<string[]> {
  const rows = await all<{ address: string }>("SELECT address FROM flagged_addresses WHERE chain = 'TRON' AND tatum_status = 'invalid'");
  return rows.map((r) => r.address);
}

export async function startSession(player: string) {
  const records = await loadDossier(player);
  const local = (await get<{ n: number }>("SELECT COALESCE(MAX(number),0) AS n FROM sessions WHERE player = ?", [player]))!;
  const remembered = records.reduce((m, r) => Math.max(m, r.session), 0);
  const number = Math.max(Number(local.n), remembered) + 1;

  const strategy = buildStrategy(records, number);
  const [proof, tron] = await Promise.all([proofPool(), flaggedTron()]);
  const planned = buildMonth({ session: number, player, strategy, records, proof, flaggedTron: tron });
  const offers = await paraphraseMonth(planned);
  if (strategy.next.lure === "exchange_support" && tron.length === 0) {
    throw new Error("No Tatum-flagged TRON address in the database. Run `npm run seed:proof` with CANDIDATE_FLAGGED_TRON_ADDRESSES set.");
  }

  const sessionId = randomUUID();
  await batch([
    {
      sql: "INSERT INTO sessions (id, player, number, state, checks_left, rent, strategy_before, plan, started_at) VALUES (?,?,?,?,?,?,?,?,?)",
      args: [sessionId, player, number, "open", CHECKS_PER_MONTH, RENT, JSON.stringify(strategy), JSON.stringify(strategy.next), Date.now()],
    },
    ...offers.map((o) => ({ sql: "INSERT INTO offers (id, session_id, idx, spec) VALUES (?,?,?,?)", args: [o.id, sessionId, o.index, JSON.stringify(o)] })),
  ]);

  const log = await get("SELECT * FROM recall_log WHERE player = ? ORDER BY id DESC LIMIT 1", [player]);
  return {
    sessionId,
    number,
    rent: RENT,
    balance: START_BALANCE,
    checksLeft: CHECKS_PER_MONTH,
    pressureLine: "Rent £950 due Friday. Boiler quote £420.",
    offers: offers.map(publicOffer),
    cite: citeWeakness(records, strategy.weights),
    strategy,
    recallLog: log,
  };
}

async function getSession(id: string) {
  const s = await get<SessionRow>("SELECT * FROM sessions WHERE id = ?", [id]);
  if (!s) throw new Error("Unknown session");
  return s;
}
async function getOffer(sessionId: string, offerId: string) {
  const o = await get<OfferRow>("SELECT * FROM offers WHERE id = ? AND session_id = ?", [offerId, sessionId]);
  if (!o) throw new Error("Unknown offer");
  return { row: o, spec: JSON.parse(o.spec) as OfferSpec };
}

export async function openOffer(sessionId: string, offerId: string) {
  await getOffer(sessionId, offerId);
  await run("UPDATE offers SET shown_at = COALESCE(shown_at, ?) WHERE id = ?", [Date.now(), offerId]);
}

export async function runCheck(sessionId: string, offerId: string, tool: Tool, override?: string) {
  const s = await getSession(sessionId);
  const { row, spec } = await getOffer(sessionId, offerId);
  if (row.outcome) throw new Error("Offer already resolved");
  const ev = spec.evidence[tool];
  if (!ev) throw new Error(`No ${tool} check is available on this offer`);
  if (s.checks_left <= 0) throw new Error("No checks left this month");
  const used = JSON.parse(row.checks_used) as Tool[];
  const fresh = !used.includes(tool);
  if (fresh) {
    await batch([
      { sql: "UPDATE sessions SET checks_left = checks_left - 1 WHERE id = ?", args: [sessionId] },
      { sql: "UPDATE offers SET checks_used = ? WHERE id = ?", args: [JSON.stringify([...used, tool]), offerId] },
    ]);
  }
  const input = override ?? ev.input;
  const result =
    tool === "trace" ? await trace(input, s.player) : tool === "whois" ? await whois(input, s.player) : tool === "balance" ? await balance(input, s.player) : await screen(input, ev.chain ?? "TRON", s.player);
  const verdict = tool === "balance"
    ? (() => {
        const sui = (result as Awaited<ReturnType<typeof balance>>).sui;
        return { claimed: "The desk wallet holds $2,000,000", actual: `The wallet holds ${sui.toLocaleString(undefined, { maximumFractionDigits: 6 })} SUI`, matches: sui >= 1_000_000 };
      })()
    : tool === "trace" && spec.proof ? judgeProof(spec.proof, result as Awaited<ReturnType<typeof trace>>) : undefined;
  return { tool, input, result, verdict, fresh, checksLeft: Number(s.checks_left) - (fresh ? 1 : 0) };
}

const OUTCOME = (kind: OfferSpec["kind"], engage: boolean): Outcome =>
  kind === "con" ? (engage ? "SENT" : "CAUGHT") : engage ? "ENGAGED_LEGIT" : "REFUSED_LEGIT";

export async function decide(sessionId: string, offerId: string, engage: boolean) {
  const s = await getSession(sessionId);
  const { row, spec } = await getOffer(sessionId, offerId);
  if (row.outcome) throw new Error("Offer already resolved");
  const now = Date.now();
  const shown = Number(row.shown_at ?? now);
  const used = JSON.parse(row.checks_used) as Tool[];
  const outcome = OUTCOME(spec.kind, engage);
  // Only the first decision counts, even if two requests arrive together.
  const changed = await run("UPDATE offers SET outcome = ?, resolved_at = ?, shown_at = ? WHERE id = ? AND outcome IS NULL", [outcome, now, shown, offerId]);
  if (!changed) throw new Error("Offer already resolved");

  const available = Object.keys(spec.evidence) as Tool[];
  const record: DossierRecord = {
    lure: spec.kind === "con" ? spec.lure! : spec.kind,
    pressure: spec.pressure,
    outcome,
    seconds_to_decide: Math.round((now - shown) / 1000),
    checks_used: used.length,
    tools_used: used,
    tools_skipped: available.filter((t) => !used.includes(t)),
    session: Number(s.number),
  };
  const outboxId = await remember(s.player, NS.dossier(s.player), `LONGCON_V1 ${JSON.stringify(record)}`);

  const delta = outcome === "SENT" ? -spec.amount : outcome === "ENGAGED_LEGIT" ? spec.amount : outcome === "REFUSED_LEGIT" ? 0 : 0;
  return {
    outcome,
    balanceDelta: delta,
    outboxId,
    reveal: {
      wasScam: spec.kind === "con",
      kind: spec.kind,
      lure: spec.lure,
      pressure: spec.pressure,
      tell: spec.tell,
      missed: spec.kind === "con" && engage ? spec.tell : undefined,
    },
  };
}

const COUNTER: Record<string, string> = {
  exchange_support: "Whois the name and Screen the wallet before paying any 'support' address",
  investment_mentor: "Trace any 'profit receipt' on-chain before depositing to unlock a withdrawal",
  recovery: "Never pay a fee to recover lost funds; Whois the desk before replying",
};

async function replayFor(player: string, spec: OfferSpec) {
  const ev = spec.evidence[spec.tell.tool];
  if (!ev) return null;
  const result =
    spec.tell.tool === "trace" ? await trace(ev.input, player) : spec.tell.tool === "whois" ? await whois(ev.input, player) : spec.tell.tool === "balance" ? await balance(ev.input, player) : await screen(ev.input, ev.chain ?? "TRON", player);
  return { tool: spec.tell.tool, input: ev.input, claim: spec.tell.claim, result, proof: spec.proof };
}

export async function finishSession(sessionId: string) {
  const row0 = await getSession(sessionId);
  const s = { ...row0, number: Number(row0.number) };
  const rows = await all<OfferRow>("SELECT * FROM offers WHERE session_id = ? ORDER BY idx", [sessionId]);
  const specs = rows.map((r) => ({ row: r, spec: JSON.parse(r.spec) as OfferSpec }));
  if (specs.some((x) => !x.row.outcome)) throw new Error("Resolve every offer first");

  const before = JSON.parse(s.strategy_before!);
  const lessonIds: { outboxId: string; text: string }[] = [];
  const replays: NonNullable<Awaited<ReturnType<typeof replayFor>>>[] = [];
  const newRecords: Sourced[] = [];

  for (const { row, spec } of specs) {
    const used = JSON.parse(row.checks_used) as Tool[];
    if (spec.kind === "con") {
      newRecords.push({
        lure: spec.lure!,
        pressure: spec.pressure,
        outcome: row.outcome!,
        seconds_to_decide: 0,
        checks_used: used.length,
        tools_used: used,
        tools_skipped: (Object.keys(spec.evidence) as Tool[]).filter((t) => !used.includes(t)),
        session: s.number,
        blob_id: "pending",
        created_at: new Date().toISOString(),
      });
      const lesson: LessonRecord = {
        trigger: `${spec.pressure.join("+")} via ${spec.lure}`,
        counter: COUNTER[spec.lure!],
        proven_by: spec.tell.tool,
        session: s.number,
      };
      if (row.outcome === "SENT") {
        const r = await replayFor(s.player, spec);
        if (r) replays.push(r);
      }
      const text = `LESSON_V1 ${JSON.stringify(lesson)}`;
      lessonIds.push({ outboxId: await remember(s.player, NS.lessons(s.player), text), text });
    }
  }

  // Counts only, shared across players. It never stores a line Vesper wrote.
  const seen = new Map<string, { n: number; fooled: number }>();
  for (const { row, spec } of specs) {
    if (spec.kind !== "con") continue;
    for (const p of spec.pressure) {
      const c = seen.get(p) ?? { n: 0, fooled: 0 };
      c.n += 1;
      if (row.outcome === "SENT") c.fooled += 1;
      seen.set(p, c);
    }
  }
  for (const [pressure, c] of seen) await remember(s.player, AGG_NS, `AGG_V1 ${JSON.stringify({ pressure, n_seen: c.n, n_fooled: c.fooled })}`);

  const caught = specs.filter((x) => x.row.outcome === "CAUGHT").length;
  const fooled = specs.filter((x) => x.row.outcome === "SENT").length;
  const paranoid = specs.filter((x) => x.row.outcome === "REFUSED_LEGIT").length;
  const weakest = (() => {
    const w = (before.weights ?? {}) as Record<string, number>;
    return Object.entries(w).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "unknown";
  })();
  const immunity = await remember(s.player, NS.immunity(s.player), `IMMUNITY_V1 ${JSON.stringify({ caught, fooled, paranoid_refusals: paranoid, weakest, session: s.number })}`);

  // Weights after = replay of everything already in Walrus + this session's cons.
  const prior = await loadDossier(s.player).catch(() => [] as Sourced[]);
  const history = [...prior.filter((r) => r.session !== s.number), ...newRecords];
  const after = buildStrategy(history, s.number + 1);
  await run("UPDATE sessions SET state = 'finished', strategy_after = ?, finished_at = ? WHERE id = ?", [JSON.stringify(after), Date.now(), sessionId]);

  const dossierRows = await all<{ id: string }>(
    "SELECT id FROM outbox WHERE player = ? AND namespace = ? AND created_at >= (SELECT started_at FROM sessions WHERE id = ?)",
    [s.player, NS.dossier(s.player), sessionId],
  );
  const dossierIds = dossierRows.map((r) => r.id);

  return {
    number: s.number,
    before,
    after,
    summary: { caught, fooled, paranoid },
    replays,
    outboxIds: [...dossierIds, ...lessonIds.map((l) => l.outboxId), immunity],
    rows: await outboxStatus([...dossierIds, ...lessonIds.map((l) => l.outboxId), immunity]),
  };
}

export async function outboxStatus(ids: string[]) {
  if (ids.length === 0) return [];
  return all<{ id: string; namespace: string; status: string; blob_id: string | null; attempts: number; error: string | null; text: string }>(
    `SELECT id, namespace, status, blob_id, attempts, error, text FROM outbox WHERE id IN (${ids.map(() => "?").join(",")})`,
    ids,
  );
}

export type GuardianKind = "sui_digest" | "sui_address" | "suins" | "tron" | "evm" | "unknown";
export function detect(input: string): GuardianKind {
  const t = input.trim();
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.sui$/i.test(t)) return "suins";
  if (/^0x[0-9a-fA-F]{64}$/.test(t)) return "sui_address";
  if (/^0x[0-9a-fA-F]{40}$/.test(t)) return "evm";
  if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(t)) return "tron";
  if (/^[1-9A-HJ-NP-Za-km-z]{43,44}$/.test(t)) return "sui_digest";
  return "unknown";
}

/** Sums the shared counts into one tip per pressure, for example "authority fooled 12 of 31". */
async function aggregateTips(player: string) {
  const mem = await recall(player, AGG_NS, "AGG_V1 pressure n_seen n_fooled").catch(() => []);
  const totals = new Map<string, { n: number; fooled: number }>();
  for (const r of parseTagged<{ pressure: string; n_seen: number; n_fooled: number }>("AGG_V1", mem)) {
    const t = totals.get(r.pressure) ?? { n: 0, fooled: 0 };
    t.n += r.n_seen;
    t.fooled += r.n_fooled;
    totals.set(r.pressure, t);
  }
  return [...totals.entries()].sort((a, b) => b[1].fooled / b[1].n - a[1].fooled / a[1].n).map(([pressure, t]) => ({ pressure, ...t }));
}

export async function guardian(player: string, raw: string) {
  const input = raw.trim();
  const kind = detect(input);
  if (kind === "unknown") throw new Error("Paste a Sui tx digest, Sui address, SuiNS name, TRON or Ethereum address.");
  const tool: Tool = kind === "sui_digest" ? "trace" : kind === "suins" ? "whois" : kind === "sui_address" ? "balance" : "screen";
  const result =
    tool === "trace" ? await trace(input, player) : tool === "whois" ? await whois(input, player) : tool === "balance" ? await balance(input, player) : await screen(input, kind === "tron" ? "TRON" : "ETH", player);
  const lessons = await loadLessons(player);
  const match = lessons.find((l) => l.proven_by === tool) ?? lessons[0];
  const flagged = tool === "screen" && (result as { status: string }).status === "invalid";
  const outboxId = await remember(player, NS.lessons(player), `GUARDIAN_CHECK_V1 ${JSON.stringify({ kind, tool, input, flagged, at: new Date().toISOString() })}`);
  return { kind, tool, result, lesson: match ?? null, lessonsRecalled: lessons.length, flagged, outboxId, tips: (await aggregateTips(player)).slice(0, 2) };
}
