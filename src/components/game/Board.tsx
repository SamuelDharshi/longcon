"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { api, ExtLink, short, StrategyBars } from "@/components/bits";
import CheckResult from "@/components/CheckResult";


/* eslint-disable @typescript-eslint/no-explicit-any */

const DISGUISE: Record<string, string> = { exchange_support: "support agent", investment_mentor: "investment mentor", recovery: "recovery agent" };

/** Vesper's dossier board after the month: the new memories pinned up, her strategy moving, and what would have caught her. */
export default function Board({ data, onNext, onGuardian }: { data: any; onNext: () => void; onGuardian: () => void }) {
  const [rows, setRows] = useState<any[]>(data.rows ?? []);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const r = await api<any[]>(`/api/outbox?ids=${data.outboxIds.join(",")}`).catch(() => [] as any[]);
      if (stop) return;
      setRows((known) => [...known.map((k) => r.find((x) => x.id === k.id) ?? k), ...r.filter((x) => !known.some((k) => k.id === x.id))]);
      if (r.some((x) => x.status === "queued" || x.status === "accepted")) setTimeout(tick, 2500);
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [data]);

  const stored = rows.filter((r) => r.status === "stored").length;
  const next = data.after.next;

  return (
    <div role="dialog" aria-modal="true" aria-label="What Vesper learned" className="fixed inset-0 overflow-y-auto bg-ink px-4 py-6 md:py-10" style={{ zIndex: 60 }}>
      <div className="mx-auto max-w-5xl">
        <h2 className="font-hero text-[clamp(2.4rem,6vw,4.5rem)] leading-none">What Vesper learned</h2>
        <p className="mt-3 font-sub text-paper/80">
          Month {data.number}: caught {data.summary.caught}, fooled {data.summary.fooled}, paranoid {data.summary.paranoid}.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="card p-6">
            <h3 className="font-title text-lg font-semibold">Her strategy</h3>
            <div className="mt-5"><StrategyBars before={data.before.weights} after={data.after.weights} /></div>
            <p className="num mt-5 text-sm text-muted">trace skipped: {data.after.traceSkipped ? "YES" : "NO"} · whois skipped: {data.after.whoisSkipped ? "YES" : "NO"}</p>
          </div>
          <div className="card p-6">
            <h3 className="font-title text-lg font-semibold">Next month</h3>
            <p className="mt-3 font-sub text-paper/90">
              Vesper is planning: {DISGUISE[next.lure] ?? next.lure} disguise · {next.pressure.join(" + ").replaceAll("_", " ")}
            </p>
            <p className="mt-2 font-sub text-sm text-muted">{next.reason}</p>
            <p className="num mt-5 text-sm text-muted">{stored} / {rows.length} memories on Walrus</p>
          </div>
        </div>

        <h3 className="mt-10 font-hero text-3xl">Pinned to her board</h3>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((r, i) => {
            const m = /^(\w+_V\d) (.*)$/s.exec(r.text ?? "");
            let j: any = {};
            try {
              j = m ? JSON.parse(m[2]) : {};
            } catch {
              /* leave empty */
            }
            const tag = m?.[1];
            return (
              <motion.li
                key={r.id}
                initial={{ opacity: 0, y: -24, rotate: i % 2 ? 3 : -3 }}
                animate={{ opacity: 1, y: 0, rotate: i % 2 ? 1.2 : -1.2 }}
                transition={{ delay: 0.12 * i, type: "spring", stiffness: 220, damping: 20 }}
                className="relative rounded-xl border border-line bg-panel p-4 pt-6"
              >
                <span aria-hidden="true" className="absolute left-1/2 top-2 h-3 w-3 -translate-x-1/2 rounded-full bg-signal" />
                <p className="font-sub text-xs text-muted">{tag === "LESSON_V1" ? "Guardian lesson" : tag === "IMMUNITY_V1" ? "Your immunity" : tag === "AGG_V1" ? "Counts only" : "Vesper's dossier"}</p>
                {tag === "LONGCON_V1" && (
                  <>
                    <p className="mt-1 font-title font-semibold">{String(j.lure).replaceAll("_", " ")}</p>
                    <p className="font-sub text-sm text-muted">{(j.pressure ?? []).join(" + ").replaceAll("_", " ") || "no pressure"}</p>
                    <p className={`num mt-1 text-xs ${j.outcome === "SENT" ? "text-signal" : "text-guard"}`}>{j.outcome}</p>
                  </>
                )}
                {tag === "LESSON_V1" && <p className="mt-1 font-sub text-sm text-guard">{j.counter}</p>}
                {tag === "IMMUNITY_V1" && <p className="num mt-1 text-sm">caught {j.caught} · fooled {j.fooled}</p>}
                {tag === "AGG_V1" && <p className="num mt-1 text-sm">{String(j.pressure).replace("_", " ")}: {j.n_fooled} of {j.n_seen}</p>}
                <div className="mt-3 min-h-5">
                  {r.blobUrl ? <ExtLink href={r.blobUrl}>{short(r.blob_id, 6)}</ExtLink> : <span className="num text-xs text-muted">saving…</span>}
                </div>
              </motion.li>
            );
          })}
        </ul>

        {data.replays.length > 0 && (
          <>
            <h3 className="mt-12 font-hero text-3xl">Scam replay</h3>
            <p className="mt-2 font-sub text-muted">The one check that would have exposed her. We just ran it.</p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {data.replays.map((r: any, i: number) => (
                <div key={i} className="card p-6">
                  <p className="font-sub text-sm text-muted">She claimed</p>
                  <p className="font-title">{r.claim}</p>
                  <p className="mt-4 font-sub text-sm text-muted">One {r.tool} would have shown</p>
                  <div className="mt-2"><CheckResult tool={r.tool} input={r.input} result={r.result} /></div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="mt-10 flex flex-wrap gap-3 pb-6">
          <button className="btn btn-primary" onClick={onNext}>Next month</button>
          <button className="btn btn-guard" onClick={onGuardian}>Walk to the Guardian</button>
          <Link href="/dossier" className="btn btn-ghost">Open dossier</Link>
          <Link href="/proof" className="btn btn-ghost">Proof</Link>
        </div>
      </div>
    </div>
  );
}

