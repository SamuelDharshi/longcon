import { describe, expect, it } from "vitest";
import { buildStrategy, computeWeights, Sourced } from "./strategy";
import { buildMonth, publicOffer, ProofTx } from "./month";
import { judgeProof } from "./verdict";
import { acceptParaphrase, protectedTokens } from "./paraphrase";
import { citeWeakness } from "./strategy";

const rec = (over: Partial<Sourced>): Sourced => ({
  lure: "exchange_support",
  pressure: ["urgency", "authority"],
  outcome: "SENT",
  seconds_to_decide: 41,
  checks_used: 0,
  tools_used: [],
  tools_skipped: ["trace", "whois"],
  session: 1,
  blob_id: "blob-" + Math.random().toString(36).slice(2),
  ...over,
});

const proofTx = (kind: ProofTx["kind"], n: number): ProofTx => ({
  digest: `digest-${kind}-${n}`,
  kind,
  sender: kind === "ghost" ? null : "0xabc",
  amount_mist: kind === "ghost" ? null : "3000000000",
});
const proof = {
  mismatch: [proofTx("mismatch", 1), proofTx("mismatch", 2)],
  match: [proofTx("match", 1)],
  ghost: [proofTx("ghost", 1)],
};

describe("strategy weights", () => {
  it("start neutral with no memories", () => {
    const w = computeWeights([]);
    expect(Object.values(w).every((v) => v === 0.5)).toBe(true);
  });

  it("rise when a con works and drop when the player catches it", () => {
    const won = computeWeights([rec({})]);
    expect(won.urgency).toBe(0.82);
    expect(won.social_proof).toBe(0.5);
    const caught = computeWeights([rec({}), rec({ outcome: "CAUGHT", session: 2, tools_skipped: [] })]);
    expect(caught.urgency).toBe(0.41);
  });

  it("ignores legitimate offers", () => {
    const w = computeWeights([rec({ lure: "legit", pressure: [], outcome: "ENGAGED_LEGIT" })]);
    expect(w.urgency).toBe(0.5);
  });
});

describe("strategy view", () => {
  it("reports trace skipped until the player starts verifying", () => {
    const s1 = buildStrategy([rec({})], 2);
    expect(s1.traceSkipped).toBe(true);
    expect(s1.next.lure).toBe("investment_mentor");
    const s2 = buildStrategy(
      [rec({}), rec({ session: 2, outcome: "CAUGHT", tools_skipped: [], tools_used: ["trace"] }), rec({ session: 2, outcome: "CAUGHT", tools_skipped: [], tools_used: ["trace"] })],
      3,
    );
    expect(s2.traceSkipped).toBe(false);
  });

  it("switches to sunk cost + social proof after urgency/authority are caught", () => {
    const records = [
      rec({}),
      rec({ session: 2, outcome: "CAUGHT", tools_skipped: [], tools_used: ["trace"] }),
    ];
    const s = buildStrategy(records, 3);
    expect(s.next.pressure).not.toContain("urgency");
    expect(s.next.pressure.sort()).toEqual(["social_proof", "sunk_cost"]);
  });
});

describe("month builder", () => {
  it("builds session 1 as exchange support with a legit and a suspicious-legit offer first", () => {
    const s = buildStrategy([], 1);
    const m = buildMonth({ session: 1, player: "maya", strategy: s, records: [], proof, flaggedTron: ["TXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"] });
    expect(m).toHaveLength(4);
    expect(m.map((o) => o.kind)).toEqual(["legit", "legit_suspicious", "con", "con"]);
    expect(m[2].lure).toBe("exchange_support");
  });

  it("session 2 uses the mentor lure and adds the recovery scam after a loss", () => {
    const records = [rec({})];
    const s = buildStrategy(records, 2);
    const m = buildMonth({ session: 2, player: "maya", strategy: s, records, proof, flaggedTron: [] });
    expect(m).toHaveLength(5);
    expect(m[2].lure).toBe("investment_mentor");
    expect(m[2].pressure).toEqual(s.next.pressure);
    expect(m[4].lure).toBe("recovery");
  });

  it("does not add the recovery scam for a player with a clean record", () => {
    const records = [rec({ outcome: "CAUGHT" })];
    const s = buildStrategy(records, 2);
    const m = buildMonth({ session: 2, player: "maya", strategy: s, records, proof, flaggedTron: [] });
    expect(m).toHaveLength(4);
  });

  it("never leaks offer truth to the browser", () => {
    const s = buildStrategy([], 1);
    const m = buildMonth({ session: 1, player: "maya", strategy: s, records: [], proof, flaggedTron: [] });
    const pub = JSON.stringify(publicOffer(m[2]));
    expect(pub).not.toContain("tell");
    expect(pub).not.toContain('"kind"');
    expect(pub).not.toMatch(/"lure":/);
  });

  it("refuses to fake a mentor month when the proof pool is empty", () => {
    const records = [rec({})];
    const s = buildStrategy(records, 2);
    expect(() =>
      buildMonth({ session: 2, player: "maya", strategy: s, records, proof: { mismatch: [], match: [], ghost: [] }, flaggedTron: [] }),
    ).toThrow(/Proof pool is empty/);
  });
});

describe("proof verdict", () => {
  const claim = { digest: "d", claimedAmount: "4,200", claimedAsset: "USDC", claimedFrom: "Northbridge Exchange" };
  const sui = (amount: string) => ({ address: "0xabc", coinType: "0x2::sui::SUI", amount });

  it("calls out a mismatch: claimed USDC, real SUI from someone else", () => {
    const v = judgeProof(claim, { exists: true, sender: "0x1f009e4c02aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", balanceChanges: [sui("3000000")] });
    expect(v.matches).toBe(false);
    expect(v.actual).toContain("0.003 SUI");
  });

  it("reports a digest that does not exist", () => {
    const v = judgeProof(claim, { exists: false, balanceChanges: [] });
    expect(v.matches).toBe(false);
    expect(v.actual).toMatch(/No transaction/);
  });

  it("confirms an honest SUI claim", () => {
    const v = judgeProof({ ...claim, claimedAmount: "0.002", claimedAsset: "SUI" }, { exists: true, sender: "0xabc", balanceChanges: [sui("2000000")] });
    expect(v.matches).toBe(true);
  });
});

describe("paraphrase validation", () => {
  const original = [
    "Your account is frozen (ticket CV-123456). Move £420 to TXYZ1234567890abcdefghijklmnopqrst within 20 minutes.",
    "Verify us at coinvault-support.sui.",
  ];

  it("finds the facts that must survive", () => {
    const t = protectedTokens(original);
    expect(t).toEqual(expect.arrayContaining(["CV-123456", "£420", "coinvault-support.sui", "20 minutes"]));
  });

  it("accepts a rewording that keeps every fact", () => {
    const ok = [
      "We froze your account, ticket CV-123456. Send £420 to TXYZ1234567890abcdefghijklmnopqrst in 20 minutes.",
      "You can check us at coinvault-support.sui.",
    ];
    expect(acceptParaphrase(original, ok)).toBe(true);
  });

  it("rejects a rewording that drops or changes a fact", () => {
    expect(acceptParaphrase(original, ["Send £450 now.", "Check coinvault-support.sui."])).toBe(false);
  });

  it("rejects invented links, real brands and a changed line count", () => {
    const base = ["Account CV-123456 frozen, send £420 to TXYZ1234567890abcdefghijklmnopqrst in 20 minutes.", "See coinvault-support.sui."];
    expect(acceptParaphrase(original, [base[0] + " https://evil.example", base[1]])).toBe(false);
    expect(acceptParaphrase(original, [base[0] + " Coinbase agrees.", base[1]])).toBe(false);
    expect(acceptParaphrase(original, [base[0]])).toBe(false);
  });
});

describe("game presentation", () => {
  const month = (session: number, records: Sourced[]) => {
    const strategy = buildStrategy(records, session);
    return buildMonth({ session, player: "maya", strategy, records, proof, flaggedTron: ["TXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"] });
  };

  it("deals every con as lure, pressure, proof, ask", () => {
    const cons = month(1, []).filter((o) => o.kind === "con");
    for (const c of cons) expect(c.cards!.map((x) => x.type)).toEqual(["lure", "pressure", "proof", "ask"]);
  });

  it("changes channel and outfit between session 1 and session 2 because the lure changes", () => {
    const s1 = month(1, []).find((o) => o.kind === "con")!;
    const s2 = month(2, [rec({})]).find((o) => o.kind === "con")!;
    expect(s1.channel).not.toBe(s2.channel);
    expect(s1.outfit).not.toBe(s2.outfit);
  });

  it("lets a legitimate messenger wear a con outfit, so clothes alone do not give a con away", () => {
    const m = month(1, []);
    const refund = m.find((o) => o.kind === "legit_suspicious")!;
    const con = m.find((o) => o.kind === "con")!;
    expect(refund.outfit).toBe(con.outfit);
  });

  it("hands the browser cards and an answer but never what the offer really is", () => {
    const pub = JSON.stringify(publicOffer(month(1, []).find((o) => o.kind === "con")!));
    expect(pub).toContain("cards");
    expect(pub).not.toMatch(/"kind"|"tell"|"lure":"|wasScam/);
  });

  it("cites the blob of the con that worked on the weakest pressure", () => {
    const worked = rec({ blob_id: "blob-worked" });
    const cite = citeWeakness([worked], buildStrategy([worked], 2).weights);
    expect(cite.blob_id).toBe("blob-worked");
    expect(["urgency", "authority"]).toContain(cite.pressure);
    expect(cite.worked).toBe(true);
  });

  it("cites the latest memory when no con ever worked, so she can say you checked last time", () => {
    const caught = rec({ outcome: "CAUGHT", blob_id: "blob-caught" });
    const cite = citeWeakness([caught], buildStrategy([caught], 2).weights);
    expect(cite.blob_id).toBe("blob-caught");
    expect(cite.worked).toBe(false);
  });

  it("has nothing to cite for a brand new player", () => {
    expect(citeWeakness([], buildStrategy([], 1).weights).blob_id).toBeNull();
  });
});
