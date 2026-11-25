"use client";

import { AnimatePresence, motion } from "motion/react";
import { Clock, Eye, HelpCircle, Hourglass, Loader2, Search, ScanLine, Scale, Send, ShieldAlert, X } from "lucide-react";
import CheckResult from "@/components/CheckResult";
import type { Card, Outfit } from "@/lib/engine/presentation";
import { Bust } from "./Sprites";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface PublicOffer {
  id: string;
  index: number;
  sender: string;
  subject: string;
  messages: string[];
  amount: number;
  timerSeconds: number;
  tools: { tool: "trace" | "whois" | "screen" | "balance"; label: string }[];
  channel: "mailbox" | "phone" | "cafe" | "atm";
  outfit: Outfit;
  cards: Card[];
  answer: string;
}

export interface Reveal {
  tool: string;
  input: string;
  result: any;
  verdict?: { claimed: string; actual: string; matches: boolean };
}

const TYPE_LABEL: Record<Card["type"], string> = { lure: "Lure", pressure: "Pressure", proof: "Proof", ask: "Ask" };
const TYPE_COLOUR: Record<Card["type"], string> = { lure: "bg-paper text-ink", pressure: "bg-signal text-ink", proof: "bg-[#e8c25a] text-ink", ask: "bg-guard text-ink" };
const TOOL_ICON = { trace: Search, whois: Eye, screen: ScanLine, balance: Scale } as const;
const TOOL_NAME = { trace: "Trace", whois: "Whois", screen: "Screen", balance: "Balance" } as const;
const TOOL_PLACE = { trace: "Chain terminal", whois: "Name registry", screen: "Scanner kiosk", balance: "Ledger scale" } as const;

export default function Duel(p: {
  offer: PublicOffer;
  played: number;
  fuse: number;
  fuseMax: number;
  checksLeft: number;
  busy: string | null;
  reveals: Reveal[];
  asked: boolean;
  error: string;
  onTool: (t: keyof typeof TOOL_NAME) => void;
  onAsk: () => void;
  onStall: () => void;
  onSend: () => void;
  onRefuse: () => void;
}) {
  const { offer } = p;
  const shown = offer.cards.slice(0, p.played);
  const last = shown[shown.length - 1];
  const fusePct = Math.max(0, Math.min(100, (p.fuse / p.fuseMax) * 100));
  const done = p.played >= offer.cards.length;
  const disabled = p.busy !== null;
  const used = new Set(p.reveals.map((r) => r.tool));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Duel with ${offer.sender}`}
      className="fixed inset-0 select-none overflow-y-auto bg-ink px-4 py-6 md:py-10"
      style={{ zIndex: 60 }}
      // Ethics rail: scam text is shown inline only and cannot be copied out.
      onCopy={(e) => e.preventDefault()}
    >
      <div className="mx-auto max-w-5xl">
        {/* the fuse */}
        <div className="mb-5">
          <div className="flex items-center justify-between font-sub text-sm text-muted">
            <span className="flex items-center gap-2"><Clock size={15} /> Urgency fuse</span>
            <span className="num">{Math.max(0, Math.round(p.fuse))}</span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={p.fuseMax} aria-valuenow={Math.round(p.fuse)}>
            <motion.div className={`h-full rounded-full ${fusePct < 30 ? "bg-signal" : "bg-[#e8c25a]"}`} animate={{ width: `${fusePct}%` }} transition={{ duration: 0.5 }} />
          </div>
        </div>

        <div className="grid items-start gap-4 md:grid-cols-[11rem_1fr_11rem]">
          {/* Vesper's side */}
          <div className="order-1 text-center">
            <div className="mx-auto h-36 w-28 md:h-44 md:w-36"><Bust who="vesper" outfit={offer.outfit} /></div>
            <p className="mt-2 font-title font-semibold">{offer.sender}</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-xs text-signal"><ShieldAlert size={12} /> Simulated scam</p>
          </div>

          {/* the table */}
          <div className="order-3 md:order-2">
            <p className="mb-3 font-sub text-sm text-muted" aria-live="polite">
              {last ? <>“{last.line}”</> : "…"}
            </p>
            <div className="flex flex-wrap gap-3">
              <AnimatePresence>
                {shown.map((c, i) => (
                  <motion.div
                    key={`${offer.id}-${i}`}
                    initial={{ x: -120, y: -40, rotate: -12, opacity: 0 }}
                    animate={{ x: 0, y: 0, rotate: (i % 2 ? 1.5 : -1.5), opacity: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 22 }}
                    className="w-full rounded-2xl border border-line bg-panel p-4 sm:w-[calc(50%-0.375rem)]"
                  >
                    <span className={`inline-block rounded-md px-2 py-0.5 font-sub text-xs font-semibold ${TYPE_COLOUR[c.type]}`}>{TYPE_LABEL[c.type]}</span>
                    <p className="mt-2 font-title font-semibold">{c.title}</p>
                    {c.detail && <p className="num mt-1 break-all text-xs text-muted">{c.detail}</p>}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            {done && <p className="mt-3 font-sub text-sm text-muted">Vesper has played everything. The fuse keeps burning.</p>}
          </div>

          {/* Maya's side */}
          <div className="order-2 text-center md:order-3">
            <div className="mx-auto h-36 w-28 md:h-44 md:w-36"><Bust who="maya" /></div>
            <p className="mt-2 font-title font-semibold">Maya</p>
            <p className="num text-xs text-muted">Checks left: {p.checksLeft}</p>
          </div>
        </div>

        {/* what the checks found */}
        {p.asked && (
          <div className="rise mt-5 rounded-xl border border-line bg-panel p-4 font-sub text-sm">
            <span className="text-muted">You asked. </span>“{offer.answer}”
          </div>
        )}
        {p.reveals.map((r, i) => (
          <div key={i} className="rise mt-5 rounded-2xl border border-line bg-panel p-5">
            <p className="font-title font-semibold">{TOOL_NAME[r.tool as keyof typeof TOOL_NAME]}, live from Tatum</p>
            {r.verdict && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-ink p-3"><p className="font-sub text-xs text-muted">Claimed</p><p className="font-title">{r.verdict.claimed}</p></div>
                <div className={`rounded-xl p-3 ${r.verdict.matches ? "bg-guard/10" : "bg-signal/10"}`}><p className="font-sub text-xs text-muted">Chain says</p><p className="font-title">{r.verdict.actual}</p></div>
              </div>
            )}
            <div className="mt-3"><CheckResult tool={r.tool} input={r.input} result={r.result} /></div>
          </div>
        ))}
        {p.error && <p className="mt-4 text-sm text-signal">{p.error}</p>}

        {/* Maya's move */}
        <p className="mb-3 mt-8 font-sub text-sm text-muted">Your move</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {offer.tools.map((t) => {
            const Icon = TOOL_ICON[t.tool];
            const free = used.has(t.tool);
            const blocked = !free && p.checksLeft <= 0;
            return (
              <ActionCard key={t.tool} disabled={disabled || blocked} onClick={() => p.onTool(t.tool)} tone="check">
                {p.busy === t.tool ? <Loader2 className="animate-spin" size={22} /> : <Icon size={22} />}
                <span className="font-title font-semibold">{TOOL_NAME[t.tool]}</span>
                <span className="font-sub text-xs text-muted">{free ? "Already checked" : blocked ? "No checks left" : `Walk to the ${TOOL_PLACE[t.tool].toLowerCase()}`}</span>
              </ActionCard>
            );
          })}
          <ActionCard disabled={disabled || p.asked} onClick={p.onAsk}>
            <HelpCircle size={22} /><span className="font-title font-semibold">Ask a question</span><span className="font-sub text-xs text-muted">Costs time</span>
          </ActionCard>
          <ActionCard disabled={disabled} onClick={p.onStall}>
            <Hourglass size={22} /><span className="font-title font-semibold">Stall</span><span className="font-sub text-xs text-muted">Wait a turn</span>
          </ActionCard>
          <ActionCard disabled={disabled} onClick={p.onRefuse}>
            <X size={22} /><span className="font-title font-semibold">Refuse</span><span className="font-sub text-xs text-muted">End the duel</span>
          </ActionCard>
          <ActionCard disabled={disabled} onClick={p.onSend} tone="send">
            <Send size={22} /><span className="font-title font-semibold">Send £{offer.amount}</span><span className="font-sub text-xs">End the duel</span>
          </ActionCard>
        </div>
      </div>
    </div>
  );
}

function ActionCard({ children, onClick, disabled, tone }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; tone?: "check" | "send" }) {
  const base = tone === "send" ? "bg-signal text-ink" : tone === "check" ? "bg-panel text-paper ring-1 ring-guard/40" : "bg-panel text-paper";
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -5 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border border-line p-3 text-center disabled:opacity-40 ${base}`}
    >
      {children}
    </motion.button>
  );
}
