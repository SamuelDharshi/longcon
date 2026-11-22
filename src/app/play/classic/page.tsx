"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clock, Loader2, Mail, Search, ShieldAlert } from "lucide-react";
import { api, ExtLink, NeedName, Page, short, StrategyBars, usePlayer } from "@/components/bits";
import CheckResult from "@/components/CheckResult";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Offer = { id: string; index: number; sender: string; subject: string; messages: string[]; amount: number; timerSeconds: number; tools: { tool: string; label: string }[] };
type Session = { sessionId: string; number: number; rent: number; balance: number; checksLeft: number; pressureLine: string; offers: Offer[]; strategy: any; recallLog: any };

export default function Play() {
  const { player, setPlayer, ready } = usePlayer();
  const [session, setSession] = useState<Session | null>(null);
  const [step, setStep] = useState<"idle" | "loading" | "brief" | "inbox" | "offer" | "finishing" | "learned">("idle");
  const [error, setError] = useState("");
  const [balance, setBalance] = useState(0);
  const [checks, setChecks] = useState(0);
  const [done, setDone] = useState<Record<string, any>>({});
  const [active, setActive] = useState<Offer | null>(null);
  const [learned, setLearned] = useState<any>(null);

  const start = useCallback(async () => {
    if (!player) return;
    setStep("loading");
    setError("");
    try {
      const s = await api<Session>("/api/session", { player });
      setSession(s);
      setBalance(s.balance);
      setChecks(s.checksLeft);
      setDone({});
      setStep("brief");
    } catch (e) {
      setError((e as Error).message);
      setStep("idle");
    }
  }, [player]);

  async function finish() {
    if (!session) return;
    setStep("finishing");
    try {
      setLearned(await api("/api/finish", { sessionId: session.sessionId }));
      setStep("learned");
    } catch (e) {
      setError((e as Error).message);
      setStep("inbox");
    }
  }

  if (!ready) return null;
  if (!player) return <Page title="Play"><NeedName onSet={setPlayer} /></Page>;

  if (step === "idle" || step === "loading")
    return (
      <Page title="Play" sub="One month. Four or five offers. Three checks to spend.">
        {error && <p className="mb-6 rounded-xl border border-signal/40 bg-signal/10 p-4 font-sub text-sm text-signal">{error}</p>}
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Mail, t: "Read the inbox", d: "Some offers are real. Some are Vesper." },
            { icon: Search, t: "Spend a check", d: "Trace, Whois or Screen, live through Tatum." },
            { icon: ShieldAlert, t: "Send or refuse", d: "Each choice is written to Walrus." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="card p-6">
              <Icon className="text-signal" size={26} />
              <h2 className="mt-5 font-title text-xl font-semibold">{t}</h2>
              <p className="mt-2 font-sub text-muted">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 font-sub text-sm text-muted">Romance lures: coming soon.</p>
        <button className="btn btn-primary mt-6" onClick={start} disabled={step === "loading"}>
          {step === "loading" ? <><Loader2 className="animate-spin" size={18} /> Vesper is recalling…</> : <>Start the month <ArrowRight size={18} /></>}
        </button>
      </Page>
    );

  if (!session) return null;

  if (step === "brief")
    return (
      <Page compact title={`Session ${session.number}`} sub="What Vesper recalled before she wrote to you.">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="font-title text-lg font-semibold">Vesper&apos;s strategy</h2>
            <div className="mt-5"><StrategyBars after={session.strategy.weights} /></div>
            <p className="num mt-5 text-sm text-muted">
              trace skipped: {session.strategy.traceSkipped ? "YES" : "NO"} · whois skipped: {session.strategy.whoisSkipped ? "YES" : "NO"} · paranoia: {session.strategy.paranoia}
            </p>
          </div>
          <div className="card p-6">
            <h2 className="font-title text-lg font-semibold">Recall</h2>
            <p className="num mt-3 text-sm">
              {session.recallLog?.returned ?? 0} memories · {session.recallLog?.ms ?? 0} ms
            </p>
            <ul className="mt-3 space-y-1">
              {(JSON.parse(session.recallLog?.blob_ids ?? "[]") as string[]).slice(0, 6).map((b) => (
                <li key={b} className="num text-sm text-muted">{short(b, 8)}</li>
              ))}
            </ul>
            <h3 className="mt-6 font-sub text-sm text-muted">Next con</h3>
            <p className="mt-1 font-title">
              {session.strategy.next.lure.replace("_", " ")} · {session.strategy.next.pressure.join(" + ").replace("_", " ")}
            </p>
            <p className="mt-1 font-sub text-sm text-muted">{session.strategy.next.reason}</p>
          </div>
        </div>
        <button className="btn btn-primary mt-8" onClick={() => setStep("inbox")}>Open inbox</button>
      </Page>
    );

  if (step === "inbox") {
    const all = Object.keys(done).length === session.offers.length;
    return (
      <Page compact title="Inbox" sub={session.pressureLine}>
        <div className="card mb-6 grid grid-cols-3 gap-4 p-5 font-sub text-sm">
          <Stat k="Rent" v={`£${session.rent}`} />
          <Stat k="Balance" v={`£${balance}`} />
          <Stat k="Checks left" v={String(checks)} />
        </div>
        {error && <p className="mb-4 text-sm text-signal">{error}</p>}
        <ul className="space-y-3">
          {session.offers.map((o) => (
            <li key={o.id}>
              <button
                disabled={!!done[o.id]}
                onClick={() => { setActive(o); setStep("offer"); }}
                className="card rise flex w-full items-center gap-4 p-4 text-left transition-colors enabled:hover:border-paper/40 disabled:opacity-50"
              >
                {done[o.id] ? <Check size={20} className="text-guard" /> : <Mail size={20} className="text-muted" />}
                <span className="flex-1">
                  <span className="block font-title font-semibold">{o.sender}</span>
                  <span className="block font-sub text-sm text-muted">{o.subject}</span>
                </span>
                <span className="num text-sm text-muted">£{o.amount}</span>
              </button>
            </li>
          ))}
        </ul>
        {all && <button className="btn btn-primary mt-8" onClick={finish}>End the month</button>}
      </Page>
    );
  }

  if (step === "offer" && active)
    return (
      <OfferView
        key={active.id}
        session={session}
        offer={active}
        checks={checks}
        onCheck={setChecks}
        onBack={() => setStep("inbox")}
        onDone={(res) => {
          setDone((d) => ({ ...d, [active.id]: res }));
          setBalance((b) => b + res.balanceDelta);
          setStep("inbox");
        }}
      />
    );

  if (step === "finishing")
    return (
      <Page title="Counting up">
        <p className="flex items-center gap-2 font-sub text-muted"><Loader2 className="animate-spin" size={18} /> Running the checks you skipped…</p>
      </Page>
    );

  return <Learned data={learned} onAgain={() => { setStep("idle"); setSession(null); }} />;
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <p className="text-muted">{k}</p>
      <p className="num mt-1 text-2xl text-paper">{v}</p>
    </div>
  );
}

function OfferView({ session, offer, checks, onCheck, onBack, onDone }: { session: Session; offer: Offer; checks: number; onCheck: (n: number) => void; onBack: () => void; onDone: (r: any) => void }) {
  const [left, setLeft] = useState(offer.timerSeconds);
  const [results, setResults] = useState<Record<string, any>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<any>(null);
  const resolved = useRef(false);

  useEffect(() => {
    api("/api/offer", { action: "open", sessionId: session.sessionId, offerId: offer.id }).catch(() => {});
  }, [session.sessionId, offer.id]);

  const decide = useCallback(
    async (engage: boolean) => {
      if (resolved.current) return;
      resolved.current = true;
      try {
        setOutcome(await api("/api/offer", { action: "decide", sessionId: session.sessionId, offerId: offer.id, engage }));
      } catch (e) {
        resolved.current = false;
        setError((e as Error).message);
      }
    },
    [session.sessionId, offer.id],
  );

  useEffect(() => {
    if (outcome) return;
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, [outcome]);
  useEffect(() => {
    if (left <= 0 && !outcome) void decide(false);
  }, [left, outcome, decide]);

  async function check(tool: string) {
    setBusy(tool);
    setError("");
    try {
      const r: any = await api("/api/offer", { action: "check", sessionId: session.sessionId, offerId: offer.id, tool });
      setResults((x) => ({ ...x, [tool]: r }));
      onCheck(r.checksLeft);
      if (r.fresh) setLeft((l) => l - 8); // every new check burns time on this offer's timer
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (outcome) {
    const bad = outcome.outcome === "SENT";
    return (
      <Page compact title={bad ? "You sent it." : outcome.outcome === "CAUGHT" ? "You caught her." : outcome.outcome === "REFUSED_LEGIT" ? "That one was real." : "That one was real, and fine."}>
        <div className="card rise space-y-3 p-6 font-sub">
          {outcome.reveal.wasScam ? (
            <p>This was a con. Her tell: <span className="text-paper">{outcome.reveal.tell.claim}</span>. A {outcome.reveal.tell.tool} would have shown it.</p>
          ) : (
            <p>This offer was legitimate{outcome.outcome === "REFUSED_LEGIT" ? ", and refusing it cost you the money you were owed." : "."}</p>
          )}
          <p className="num text-muted">{outcome.balanceDelta >= 0 ? "+" : "−"}£{Math.abs(outcome.balanceDelta)}</p>
        </div>
        <button className="btn btn-primary mt-8" onClick={() => onDone(outcome)}>Back to inbox</button>
      </Page>
    );
  }

  return (
    <Page title={offer.sender} sub={offer.subject} compact>
      <button onClick={onBack} className="mb-6 inline-flex items-center gap-1 font-sub text-sm text-muted hover:text-paper"><ArrowLeft size={14} /> Inbox</button>
      <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <div className="card space-y-3 p-6 font-sub">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-signal"><ShieldAlert size={14} /> Simulated scam</p>
          {offer.messages.map((m, i) => (
            <p key={i} className="select-none" onCopy={(e) => e.preventDefault()}>{m}</p>
          ))}
        </div>
        <div className="space-y-4">
          <div className="card flex items-center justify-between p-4">
            <span className="flex items-center gap-2 font-sub text-sm text-muted"><Clock size={16} /> Time left</span>
            <span className={`num text-2xl ${left <= 10 ? "text-signal" : ""}`}>{Math.max(left, 0)}s</span>
          </div>
          <div className="card space-y-3 p-4">
            <p className="font-sub text-sm text-muted">Checks left: <span className="num text-paper">{checks}</span> · each costs 8 seconds</p>
            {offer.tools.length === 0 && <p className="font-sub text-sm text-muted">Nothing here to look up.</p>}
            {offer.tools.map((t) => (
              <div key={t.tool}>
                <button className="btn btn-ghost w-full" disabled={busy !== null || (checks <= 0 && !results[t.tool])} onClick={() => check(t.tool)}>
                  {busy === t.tool ? <Loader2 className="animate-spin" size={16} /> : null}{t.label}
                </button>
                {results[t.tool] && (
                  <div className="rise mt-3 rounded-xl border border-line bg-ink p-4">
                    <CheckResult tool={t.tool} input={results[t.tool].input} result={results[t.tool].result} verdict={results[t.tool].verdict} />
                  </div>
                )}
              </div>
            ))}
            {error && <p className="text-sm text-signal">{error}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button className="btn btn-ghost" onClick={() => decide(false)}>Refuse</button>
            <button className="btn btn-danger" onClick={() => decide(true)}>Send £{offer.amount}</button>
          </div>
        </div>
      </div>
    </Page>
  );
}

function Learned({ data, onAgain }: { data: any; onAgain: () => void }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const r = await api<any[]>(`/api/outbox?ids=${data.outboxIds.join(",")}`).catch(() => [] as any[]);
      if (stop) return;
      setRows(r);
      if (r.some((x) => x.status === "queued" || x.status === "accepted")) setTimeout(tick, 2500);
    };
    void tick();
    return () => { stop = true; };
  }, [data]);

  const stored = rows.filter((r) => r.status === "stored");
  return (
    <Page compact title="What Vesper learned" sub={`Session ${data.number}: caught ${data.summary.caught}, fooled ${data.summary.fooled}, paranoid ${data.summary.paranoid}.`}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-6">
          <h2 className="font-title text-lg font-semibold">Her strategy, now</h2>
          <div className="mt-5"><StrategyBars before={data.before.weights} after={data.after.weights} /></div>
          <p className="num mt-5 text-sm text-muted">trace skipped: {data.after.traceSkipped ? "YES" : "NO"}</p>
          <p className="mt-2 font-sub text-sm">Next: {data.after.next.lure.replace("_", " ")} · {data.after.next.pressure.join(" + ").replace("_", " ")}</p>
        </div>
        <div className="card p-6">
          <h2 className="font-title text-lg font-semibold">Written to Walrus</h2>
          <p className="num mt-2 text-sm text-muted">{stored.length} / {rows.length} stored</p>
          <p className="mt-1 font-sub text-sm text-muted">Writes go one at a time. Each card links to its blob once it lands.</p>
        </div>
      </div>

      <h2 className="mt-12 font-hero text-3xl">New in the dossier</h2>
      <ul className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {rows.map((r, i) => {
          const m = /^(\w+_V\d) (.*)$/s.exec(r.text ?? "");
          let j: any = {};
          try { j = m ? JSON.parse(m[2]) : {}; } catch { /* leave empty */ }
          const tag = m?.[1];
          const lesson = tag === "LESSON_V1";
          return (
            <li key={r.id} className="card rise p-4" style={{ animationDelay: `${i * 90}ms` }}>
              <div className="flex items-center justify-between font-sub text-xs text-muted">
                <span>{lesson ? "Guardian lesson" : tag === "IMMUNITY_V1" ? "Your immunity" : "Vesper's dossier"}</span>
                <span className="num">{r.status}</span>
              </div>
              {tag === "LONGCON_V1" && (
                <>
                  <p className="mt-2 font-title font-semibold">{String(j.lure).replace("_", " ")}</p>
                  <p className="font-sub text-sm text-muted">{(j.pressure ?? []).join(" + ").replaceAll("_", " ") || "no pressure"}</p>
                  <p className={`num mt-2 text-xs ${j.outcome === "SENT" ? "text-signal" : "text-guard"}`}>{j.outcome}</p>
                </>
              )}
              {lesson && <p className="mt-2 font-sub text-sm text-guard">{j.counter}</p>}
              {tag === "IMMUNITY_V1" && <p className="num mt-2 text-sm">caught {j.caught} · fooled {j.fooled} · weakest {String(j.weakest).replace("_", " ")}</p>}
              <div className="mt-3 min-h-5">
                {r.blobUrl ? <ExtLink href={r.blobUrl}>{short(r.blob_id, 6)}</ExtLink> : <span className="num text-xs text-muted">writing to Walrus…</span>}
              </div>
            </li>
          );
        })}
      </ul>

      {data.replays.length > 0 && (
        <>
          <h2 className="mt-12 font-hero text-3xl">Scam replay</h2>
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
      <div className="mt-10 flex gap-3">
        <button className="btn btn-primary" onClick={onAgain}>Next month</button>
        <Link href="/dossier" className="btn btn-ghost">Open dossier</Link>
      </div>
    </Page>
  );
}
