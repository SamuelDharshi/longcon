"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { api, ExtLink, short } from "@/components/bits";
import CheckResult from "@/components/CheckResult";
import { Guardian } from "./Sprites";
import { sfx } from "./audio";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** The real-world paste box. Used on the Guardian page and at the Guardian kiosk in the game. */
export default function GuardianPanel({ player, autorun = false }: { player: string; autorun?: boolean }) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [res, setRes] = useState<any>(null);
  const [paying, setPaying] = useState(false);
  const [second, setSecond] = useState<any>(null);
  const [payError, setPayError] = useState("");

  async function check(value: string) {
    setBusy(true);
    setError("");
    setRes(null);
    setSecond(null);
    setPayError("");
    try {
      setRes(await api("/api/guardian", { player, input: value }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function buyOpinion() {
    setPaying(true);
    setPayError("");
    sfx.coin();
    try {
      setSecond(await api("/api/second-opinion", { player, input: input.trim() }));
      sfx.caught();
    } catch (e) {
      setPayError((e as Error).message);
    } finally {
      setPaying(false);
    }
  }

  // A shared link such as /guardian?q=<address> runs the check on arrival.
  useEffect(() => {
    if (!autorun) return;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) {
      setInput(q);
      void check(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);

  return (
    <div>
      <div className="mb-5 flex items-center gap-4">
        <svg viewBox="-20 -72 40 80" className="h-16 w-12 shrink-0" aria-hidden="true"><Guardian /></svg>
        <p className="font-sub text-paper/80">
          {res ? (res.lesson ? "This is your own lesson, from your memory." : "I will learn from this one.") : "Show me anything that feels off. I read the chain, and I remember what fooled you."}
        </p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void check(input); }} className="flex flex-col gap-3 sm:flex-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="TRON or Ethereum address, name.sui, Sui digest, Sui address"
          aria-label="What to check"
          className="num flex-1 rounded-xl border border-line bg-panel px-4 py-3 outline-none focus:border-guard"
        />
        <button className="btn btn-guard" disabled={busy || !input.trim()}>
          {busy ? <Loader2 className="animate-spin" size={16} /> : <ShieldCheck size={16} />} Check
        </button>
      </form>
      {error && <p className="mt-4 text-sm text-signal">{error}</p>}

      {res && (
        <div className="rise mt-6 grid gap-4 md:grid-cols-2">
          <div className="card p-6">
            <p className="font-sub text-sm text-muted">{res.tool}</p>
            <div className="mt-3">
              <CheckResult
                tool={res.tool}
                input={input.trim()}
                result={res.result}
                verdict={res.result?.sui !== undefined ? { claimed: "Any claim about this wallet", actual: `Holds ${res.result.sui} SUI`, matches: true } : undefined}
              />
            </div>
          </div>
          <div className="card border-guard/30 p-6">
            <p className="font-sub text-sm text-guard">Your lesson</p>
            {res.lesson ? (
              <>
                <p className="mt-3 font-title text-lg">{res.lesson.counter}</p>
                <p className="mt-2 font-sub text-sm text-muted">From session {res.lesson.session}, when {res.lesson.trigger} worked on you.</p>
              </>
            ) : (
              <p className="mt-3 font-sub text-muted">No lessons yet. Play a month and Vesper will teach me.</p>
            )}
            <p className="num mt-4 text-xs text-muted">{res.lessonsRecalled} lessons recalled</p>
            {res.tips?.length > 0 && (
              <p className="mt-3 font-sub text-sm text-muted">
                Across players: {res.tips.map((t: any) => `${t.pressure.replace("_", " ")} fooled ${t.fooled} of ${t.n}`).join(", ")}.
              </p>
            )}
          </div>

          <div className="card relative p-6 md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-title text-lg font-semibold">A second opinion</h2>
                <p className="font-sub text-sm text-muted">A seller agent checks it independently. You pay 0.05 USDC on Sui over MPP, and Tatum confirms the payment.</p>
              </div>
              <div className="relative">
                {paying && (
                  <motion.svg
                    viewBox="0 0 20 20"
                    className="absolute -top-8 left-1/2 h-6 w-6 -translate-x-1/2"
                    initial={{ y: -10, opacity: 0 }}
                    animate={{ y: [ -10, 18 ], opacity: [0, 1, 1, 0] }}
                    transition={{ duration: 0.9, repeat: Infinity }}
                    aria-hidden="true"
                  >
                    <circle cx="10" cy="10" r="8" fill="#e8c25a" />
                    <text x="10" y="14" textAnchor="middle" fontSize="10" fill="#0e0d0c" fontWeight="700">$</text>
                  </motion.svg>
                )}
                <button className="btn btn-guard" onClick={buyOpinion} disabled={paying}>
                  {paying ? <Loader2 className="animate-spin" size={16} /> : null} Get a second opinion · 0.05 USDC
                </button>
              </div>
            </div>
            {payError && <p className="mt-4 break-words text-sm text-signal">{payError}</p>}
            {second && (
              <div className="rise mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl bg-ink p-4">
                  <p className="font-title font-semibold">{second.opinion.seller}: {second.opinion.verdict}</p>
                  <ul className="mt-2 space-y-1 font-sub text-sm text-muted">
                    {second.opinion.reasons.map((r: string) => <li key={r}>{r}</li>)}
                  </ul>
                  <p className="num mt-3 text-xs text-muted">via {second.opinion.checked}</p>
                </div>
                {second.payment && (
                  <div className="rounded-xl bg-ink p-4 font-sub text-sm">
                    <p className="font-title font-semibold">{second.payment.verifiedByTatum ? "Payment confirmed by Tatum" : "Payment sent"}</p>
                    <p className="mt-2 text-muted">{second.payment.amount} to the seller</p>
                    <div className="mt-3"><ExtLink href={second.payment.url}>{short(second.payment.digest, 8)}</ExtLink></div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
