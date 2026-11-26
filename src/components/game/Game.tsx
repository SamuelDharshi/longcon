"use client";

import Link from "next/link";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, Loader2, Mail, Search, Volume2, VolumeX, X } from "lucide-react";
import { api, ExtLink, short, StrategyBars } from "@/components/bits";
import { channelForLure, WEAKNESS_LINE, type Outfit } from "@/lib/engine/presentation";
import Board from "./Board";
import Duel, { type PublicOffer, type Reveal } from "./Duel";
import GuardianPanel from "./GuardianPanel";
import { isMuted, setMuted, sfx } from "./audio";
import {
  BOARD, DOOR, GUARDIAN_KIOSK, H, MAYA_HOME, ROAD_Y, ROOFTOP, SPEED, SPOTS, START_MINUTE, STATIONS, VESPER_START, W,
  clockText, dist, minutesFor, roadTo, type Pt, type StationId,
} from "./layout";
import { Maya, Person, Smoke, Vesper } from "./Sprites";
import Street from "./Street";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface Session {
  sessionId: string;
  number: number;
  rent: number;
  balance: number;
  checksLeft: number;
  pressureLine: string;
  offers: PublicOffer[];
  strategy: any;
  cite: { pressure: string; blob_id: string | null; worked: boolean };
}

type Decision = "send" | "refuse" | "timeout";
type At = "vesper" | "visitor" | "maya";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const WEAK_NAME: Record<string, string> = { exchange_support: "support agent", investment_mentor: "investment mentor", recovery: "recovery agent" };
const blobUrl = (id: string) => `https://walruscan.com/${process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? "mainnet" : "testnet"}/blob/${id}`;

/** A speech bubble that follows a character without re-rendering every frame. */
function Bubble({ x, y, children, maya = false }: { x: MotionValue<number>; y: MotionValue<number>; children: React.ReactNode; maya?: boolean }) {
  const left = useTransform(x, (v) => `${Math.max(14, Math.min(86, (v / W) * 100))}%`);
  const top = useTransform(y, (v) => `${((v - 78) / H) * 100}%`);
  return (
    <motion.div
      role="status"
      style={{ left, top, x: "-50%", y: "-100%", zIndex: 20 }}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`absolute w-max max-w-[15rem] rounded-2xl px-3 py-2 font-sub text-sm ${maya ? "bg-guard text-ink" : "bg-paper text-ink"}`}
    >
      {children}
      <span aria-hidden="true" className={`absolute left-1/2 top-full h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[8px] border-x-transparent ${maya ? "border-t-guard" : "border-t-paper"}`} />
    </motion.div>
  );
}

export default function Game({ player }: { player: string }) {
  const reduce = useReducedMotion();
  const speed = reduce ? SPEED * 6 : SPEED;

  const [phase, setPhase] = useState<"idle" | "loading" | "playing">("idle");
  const [error, setError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [balance, setBalance] = useState(0);
  const [checks, setChecks] = useState(3);
  const [clock, setClock] = useState(START_MINUTE);
  const [immunity, setImmunity] = useState(50);
  const [weights, setWeights] = useState<Record<string, number> | null>(null);
  const [flags, setFlags] = useState({ trace: true, whois: true });
  const [mute, setMute] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const [say, setSay] = useState<{ at: At; text: React.ReactNode } | null>(null);
  const [guardianOpen, setGuardianOpen] = useState(false);
  const [learned, setLearned] = useState<any>(null);
  const [boardOpen, setBoardOpen] = useState(false);
  const [coins, setCoins] = useState(false);
  const [status, setStatus] = useState("");
  const tourDone = useRef<Promise<void>>(Promise.resolve());
  const tourResolve = useRef<(() => void) | null>(null);

  const mx = useMotionValue(MAYA_HOME.x), my = useMotionValue(MAYA_HOME.y);
  const vx = useMotionValue(VESPER_START.x), vy = useMotionValue(VESPER_START.y);
  const nx = useMotionValue(SPOTS.mailbox.x), ny = useMotionValue(SPOTS.mailbox.y);
  const [vesper, setVesper] = useState({ visible: false, walking: false, smoke: false });
  // Every offer arrives as this one visitor. Whether it was Vesper is only revealed after you decide.
  const [visitor, setVisitor] = useState<{ visible: boolean; outfit: Outfit; walking: boolean; vesper: boolean; smoke: boolean }>({ visible: false, outfit: "cap", walking: false, vesper: false, smoke: false });
  const [mayaWalking, setMayaWalking] = useState(false);

  type DuelState = { offer: PublicOffer; played: number; fuse: number; fuseMax: number; reveals: Reveal[]; asked: boolean; busy: string | null; error: string; visible: boolean };
  const [duel, setDuel] = useState<DuelState | null>(null);
  const duelRef = useRef<DuelState | null>(null);
  const resolver = useRef<((d: Decision) => void) | null>(null);
  const rate = useRef(1);
  const sessionRef = useRef<Session | null>(null);
  const scripted = useRef(false);
  const alive = useRef(true);
  const usedCheck = useRef(false);

  useEffect(() => {
    alive.current = true;
    setMute(isMuted());
    return () => {
      alive.current = false;
    };
  }, []);

  const patchDuel = useCallback((patch: Partial<DuelState> | null) => {
    duelRef.current = patch === null ? null : ({ ...(duelRef.current as DuelState), ...patch } as DuelState);
    setDuel(duelRef.current);
  }, []);
  const spendTime = useCallback((m: number) => setClock((c) => c + m), []);

  const walk = useCallback(
    async (xv: MotionValue<number>, yv: MotionValue<number>, path: Pt[], setWalking: (b: boolean) => void, charge = false) => {
      setWalking(true);
      for (const p of path) {
        if (!alive.current) return;
        const d = dist({ x: xv.get(), y: yv.get() }, p);
        if (d < 1) continue;
        const duration = d / speed;
        await Promise.all([animate(xv, p.x, { duration, ease: "linear" }), animate(yv, p.y, { duration, ease: "linear" })]);
        if (charge) spendTime(minutesFor(d));
      }
      setWalking(false);
    },
    [speed, spendTime],
  );
  const walkMaya = useCallback((path: Pt[], charge = true) => walk(mx, my, path, setMayaWalking, charge), [walk, mx, my]);
  const walkVisitor = useCallback((path: Pt[]) => walk(nx, ny, path, (b) => setVisitor((v) => ({ ...v, walking: b }))), [walk, nx, ny]);
  const walkVesper = useCallback((path: Pt[]) => walk(vx, vy, path, (b) => setVesper((v) => ({ ...v, walking: b }))), [walk, vx, vy]);

  // ---------- free roaming ----------
  const canRoam = phase === "playing" && !duel && !guardianOpen && !boardOpen && !tutorial;
  const roamCost = useRef(0);
  useEffect(() => {
    if (!canRoam) return;
    const keys = new Set<string>();
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keys.add(k);
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const dx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
      const dy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
      if ((dx || dy) && !scripted.current) {
        const n = Math.hypot(dx, dy);
        const step = speed * dt;
        mx.set(Math.max(30, Math.min(W - 30, mx.get() + (dx / n) * step)));
        my.set(Math.max(ROAD_Y + 10, Math.min(H - 30, my.get() + (dy / n) * step)));
        setMayaWalking(true);
        roamCost.current += step;
        if (roamCost.current > 70) {
          spendTime(Math.floor(roamCost.current / 70));
          roamCost.current %= 70;
        }
      } else if (!scripted.current) setMayaWalking(false);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [canRoam, speed, mx, my, spendTime]);

  const moveCtl = useRef<{ stop: () => void }[]>([]);
  const clickMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!canRoam || scripted.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = { x: ((e.clientX - r.left) / r.width) * W, y: Math.max(ROAD_Y + 10, ((e.clientY - r.top) / r.height) * H) };
    moveCtl.current.forEach((c) => c.stop());
    const d = dist({ x: mx.get(), y: my.get() }, p);
    const duration = d / speed;
    setMayaWalking(true);
    moveCtl.current = [animate(mx, p.x, { duration, ease: "linear" }), animate(my, p.y, { duration, ease: "linear" })];
    spendTime(minutesFor(d));
    setTimeout(() => setMayaWalking(false), duration * 1000);
  };

  const onStation = async (id: StationId) => {
    if (!canRoam || scripted.current) return;
    scripted.current = true;
    moveCtl.current.forEach((c) => c.stop());
    const s = STATIONS[id];
    await walkMaya([{ x: s.x, y: s.y - 8 }]);
    setSay({ at: "maya", text: `${s.label}: a live ${s.tatum} through Tatum. Use it when someone knocks.` });
    await sleep(2600);
    setSay(null);
    scripted.current = false;
  };

  const onKiosk = async () => {
    if (!canRoam || scripted.current) return;
    scripted.current = true;
    await walkMaya([{ x: GUARDIAN_KIOSK.x, y: GUARDIAN_KIOSK.y - 8 }]);
    scripted.current = false;
    setGuardianOpen(true);
  };

  // ---------- the duel ----------
  const burn = useCallback(
    (amount: number) => {
      const d = duelRef.current;
      if (!d) return;
      const fuse = d.fuse - amount * rate.current;
      patchDuel({ fuse });
      if (fuse <= 0 && resolver.current) {
        const r = resolver.current;
        resolver.current = null;
        r("timeout");
      }
    },
    [patchDuel],
  );

  const vesperPlays = useCallback(() => {
    const d = duelRef.current;
    if (!d || d.played >= d.offer.cards.length) return;
    if (d.offer.cards[d.played].type === "pressure") rate.current = 1.6;
    sfx.card();
    patchDuel({ played: d.played + 1 });
  }, [patchDuel]);

  const afterTurn = useCallback(
    (cost: number) => {
      spendTime(Math.max(1, Math.round(cost / 4)));
      burn(cost);
      if (resolver.current) setTimeout(vesperPlays, 450);
    },
    [burn, spendTime, vesperPlays],
  );

  const runDuel = useCallback(
    (offer: PublicOffer): Promise<Decision> => {
      rate.current = 1;
      usedCheck.current = false;
      patchDuel({ offer, played: 0, fuse: offer.timerSeconds, fuseMax: offer.timerSeconds, reveals: [], asked: false, busy: null, error: "", visible: true });
      void api("/api/offer", { action: "open", sessionId: sessionRef.current!.sessionId, offerId: offer.id }).catch(() => {});
      setTimeout(vesperPlays, 600);
      return new Promise<Decision>((res) => {
        resolver.current = res;
      });
    },
    [patchDuel, vesperPlays],
  );

  const finishDuel = (d: Decision) => {
    sfx.click();
    const r = resolver.current;
    resolver.current = null;
    r?.(d);
  };

  const onTool = async (tool: "trace" | "whois" | "screen" | "balance") => {
    const d = duelRef.current;
    if (!d || d.busy) return;
    const st = STATIONS[tool as StationId];
    patchDuel({ busy: tool, error: "", visible: false });
    scripted.current = true;
    try {
      await walkMaya([{ x: mx.get(), y: ROAD_Y + 24 }, { x: st.x, y: st.y - 8 }]);
      setSay({ at: "maya", text: `${st.label}: asking Tatum…` });
      sfx.check();
      const r: any = await api("/api/offer", { action: "check", sessionId: sessionRef.current!.sessionId, offerId: d.offer.id, tool });
      usedCheck.current = true;
      setChecks(r.checksLeft);
      patchDuel({ reveals: [...(duelRef.current?.reveals ?? []), { tool, input: r.input, result: r.result, verdict: r.verdict }] });
      setSay(null);
      await walkMaya([{ x: mx.get(), y: ROAD_Y + 24 }, { x: DOOR.x - 50, y: ROAD_Y + 34 }]);
    } catch (e) {
      setSay(null);
      patchDuel({ error: (e as Error).message });
    } finally {
      scripted.current = false;
      patchDuel({ busy: null, visible: true });
      afterTurn(10);
    }
  };

  // ---------- one offer, start to finish ----------
  const playOffer = useCallback(
    async (offer: PublicOffer) => {
      const s = sessionRef.current!;
      const spot = SPOTS[offer.channel];
      nx.set(spot.x);
      ny.set(spot.y + 6);
      setVisitor({ visible: true, outfit: offer.outfit, walking: false, vesper: false, smoke: false });
      scripted.current = true;
      await Promise.all([
        walkVisitor(roadTo({ x: spot.x, y: spot.y + 6 }, { x: DOOR.x - 20, y: ROAD_Y + 30 })),
        walkMaya([{ x: mx.get(), y: ROAD_Y + 40 }, { x: DOOR.x - 62, y: ROAD_Y + 40 }], false),
      ]);
      sfx.knock();
      setStatus("Knock, knock. A duel starts: Vesper plays her cards, you answer.");
      await sleep(500);
      scripted.current = false;

      const decision = await runDuel(offer);
      patchDuel(null);
      scripted.current = true;
      const engage = decision === "send";
      const res: any = await api("/api/offer", { action: "decide", sessionId: s.sessionId, offerId: offer.id, engage });
      const scam: boolean = res.reveal.wasScam;
      let gone = false;
      setBalance((b) => b + res.balanceDelta);

      if (scam && engage) {
        // fooled: the money flies to Vesper and she does a little hop
        setCoins(true);
        sfx.coin();
        await sleep(500);
        setVisitor((v) => ({ ...v, vesper: true, smoke: true }));
        sfx.fooled();
        setImmunity((i) => Math.max(0, i - 5));
        await animate(ny, ny.get() - 22, { duration: 0.18 });
        await animate(ny, ny.get() + 22, { duration: 0.18 });
        setSay({ at: "visitor", text: "Thank you, Maya." });
        await sleep(1700);
        setCoins(false);
        setVisitor((v) => ({ ...v, smoke: false }));
      } else if (scam) {
        // caught: the disguise drops and she escapes in a puff of smoke
        setVisitor((v) => ({ ...v, vesper: true, smoke: true }));
        sfx.caught();
        setImmunity((i) => Math.min(100, i + (usedCheck.current ? 12 : 6)));
        setSay({ at: "visitor", text: decision === "timeout" ? "You stalled me out. Next time." : usedCheck.current ? "Fine. You checked this time." : "…Lucky guess." });
        await sleep(2100);
        setSay(null);
        setVisitor((v) => ({ ...v, smoke: true }));
        await sleep(500);
        setVisitor((v) => ({ ...v, visible: false, smoke: false }));
        gone = true;
      } else if (engage) {
        sfx.coin();
        setSay({ at: "maya", text: "Thanks, that is sorted." });
        await sleep(1300);
      } else {
        // a real offer refused: Vesper laughs from the rooftop
        vx.set(ROOFTOP.x);
        vy.set(ROOFTOP.y);
        setVesper({ visible: true, walking: false, smoke: false });
        setSay({ at: "vesper", text: "Paranoid. I can use that." });
        sfx.laugh();
        setImmunity((i) => Math.max(0, i - 4));
        await sleep(2300);
        setSay(null);
        setVesper({ visible: false, walking: false, smoke: false });
      }
      setSay(null);
      if (!gone) {
        // everyone leaves the same way they came
        await walkVisitor([{ x: nx.get(), y: ROAD_Y + 6 }, { x: spot.x, y: ROAD_Y + 6 }, { x: spot.x, y: spot.y + 6 }]);
        setVisitor((v) => ({ ...v, visible: false, vesper: false }));
      }
      await walkMaya([{ x: MAYA_HOME.x - 40, y: MAYA_HOME.y }], false);
      scripted.current = false;
    },
    [nx, ny, mx, my, vx, vy, walkVisitor, walkMaya, runDuel, patchDuel],
  );

  // ---------- the month ----------
  const startMonth = useCallback(async () => {
    setError("");
    setPhase("loading");
    setLearned(null);
    setBoardOpen(false);
    try {
      const s = await api<Session>("/api/session", { player });
      sessionRef.current = s;
      setSession(s);
      setBalance(s.balance);
      setChecks(s.checksLeft);
      setClock(START_MINUTE);
      setWeights(s.strategy.weights);
      setFlags({ trace: s.strategy.traceSkipped, whois: s.strategy.whoisSkipped });
      setPhase("playing");
      mx.set(MAYA_HOME.x - 40);
      my.set(MAYA_HOME.y);
      setVisitor((v) => ({ ...v, visible: false }));
      if (!localStorage.getItem("longcon:tutorial")) {
        setTutorial(true);
        localStorage.setItem("longcon:tutorial", "yes");
        tourDone.current = new Promise<void>((res) => {
          tourResolve.current = res;
        });
      } else tourDone.current = Promise.resolve();
      void orchestrate(s);
    } catch (e) {
      setError((e as Error).message);
      setPhase("idle");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);

  const orchestrate = async (s: Session) => {
    setStatus("Getting ready…");
    await tourDone.current;
    // Vesper reads her board, then heads for the channel her memory says will work.
    vx.set(VESPER_START.x);
    vy.set(VESPER_START.y);
    setVesper({ visible: true, walking: false, smoke: false });
    setStatus("Vesper is walking to her dossier board to read what she knows about you…");
    await sleep(900);
    await walkVesper([{ x: BOARD.x, y: BOARD.y + 24 }]);
    setStatus("Vesper is reading her board…");
    const cite = s.cite;
    setSay({
      at: "vesper",
      text: cite.blob_id ? (
        <span>
          {cite.worked ? <>I&apos;ve seen this before. {WEAKNESS_LINE[cite.pressure]}</> : <>You checked last time. I need a new angle.</>}{" "}
          <span className="num text-xs">memory {short(cite.blob_id, 5)}</span>
        </span>
      ) : (
        "New face. Let's see what works on you."
      ),
    });
    await sleep(3800);
    const chan = channelForLure(s.strategy.next.lure);
    setStatus(`Vesper is heading to the ${SPOTS[chan].label.toLowerCase()}. Watch the street: someone will knock soon.`);
    setSay({ at: "vesper", text: `Heading to the ${SPOTS[chan].label.toLowerCase()} as a ${WEAK_NAME[s.strategy.next.lure] ?? "stranger"}.` });
    await walkVesper(roadTo({ x: BOARD.x, y: BOARD.y + 24 }, { x: SPOTS[chan].x, y: SPOTS[chan].y + 6 }).slice(0, 2).concat([{ x: SPOTS[chan].x, y: SPOTS[chan].y + 6 }]));
    setSay(null);
    setVesper({ visible: true, walking: false, smoke: true });
    await sleep(500);
    setVesper({ visible: false, walking: false, smoke: false });

    for (const [k, offer] of s.offers.entries()) {
      if (!alive.current) return;
      setStatus(`Visitor ${k + 1} of ${s.offers.length} is walking to Maya's door…`);
      await sleep(600);
      await playOffer(offer);
    }

    setStatus("That is the month. Counting up what Vesper learned and saving it to Walrus…");
    setSay({ at: "maya", text: "That is the month. Counting up…" });
    const fin: any = await api("/api/finish", { sessionId: s.sessionId }).catch((e: Error) => {
      setError(e.message);
      return null;
    });
    setSay(null);
    if (!fin) return;
    setWeights(fin.after.weights);
    setFlags({ trace: fin.after.traceSkipped, whois: fin.after.whoisSkipped });
    vx.set(VESPER_START.x);
    vy.set(VESPER_START.y);
    setVesper({ visible: true, walking: false, smoke: false });
    await walkVesper([{ x: BOARD.x, y: BOARD.y + 24 }]);
    setSay({ at: "vesper", text: "Let me write that down." });
    await sleep(1400);
    setSay(null);
    setLearned(fin);
    setBoardOpen(true);
  };

  const toggleMute = () => {
    setMuted(!mute);
    setMute(!mute);
  };

  const sayPos = say?.at === "vesper" ? [vx, vy] : say?.at === "visitor" ? [nx, ny] : [mx, my];
  const rentPct = session ? Math.max(0, Math.min(100, (balance / session.rent) * 100)) : 0;

  // ---------- render ----------
  if (!session || phase !== "playing") {
    return (
      <div>
        {error && <p className="mb-6 rounded-xl border border-signal/40 bg-signal/10 p-4 font-sub text-sm text-signal">{error}</p>}
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Eye, t: "Watch Vesper", d: "She reads her board, then picks a disguise and a street corner from your memory." },
            { icon: Search, t: "Duel at the door", d: "She plays cards. You answer with Tatum checks, a question, or a refusal." },
            { icon: Mail, t: "She learns", d: "Every move is saved to Walrus. Next month she is different." },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="card p-6">
              <Icon className="text-signal" size={26} />
              <h2 className="mt-5 font-title text-xl font-semibold">{t}</h2>
              <p className="mt-2 font-sub text-muted">{d}</p>
            </div>
          ))}
        </div>
        <button className="btn btn-primary mt-10" onClick={startMonth} disabled={phase === "loading"}>
          {phase === "loading" ? <><Loader2 className="animate-spin" size={18} /> Vesper is recalling you from Walrus…</> : <>Start the month <ArrowRight size={18} /></>}
        </button>
        {phase === "loading" && <p className="mt-4 font-sub text-sm text-muted">Her memories are encrypted. Opening them takes a few seconds, longer the more she knows about you.</p>}
        <p className="mt-6 font-sub text-sm text-muted">
          Romance lures: coming soon. <Link href="/play/classic" className="underline">Classic inbox view</Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* HUD */}
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-line bg-panel px-4 py-3 font-sub text-sm">
        <span className="num text-base text-paper" aria-label="In-game clock">{clockText(clock)}</span>
        <span className="flex items-center gap-2">
          <span className="text-muted">Rent</span>
          <span className="h-2.5 w-28 overflow-hidden rounded-full bg-line"><motion.span className="block h-full rounded-full bg-guard" animate={{ width: `${rentPct}%` }} /></span>
          <span className="num">£{balance} / £{session.rent}</span>
        </span>
        <span className="flex items-center gap-2" aria-label={`${checks} checks left`}>
          <span className="text-muted">Checks</span>
          {[0, 1, 2].map((i) => <span key={i} className={`h-3 w-3 rounded-full ${i < checks ? "bg-signal" : "bg-line"}`} />)}
        </span>
        <span className="flex items-center gap-2"><span className="text-muted">Immunity</span><span className="num">{immunity}</span></span>
        <span className="ml-auto flex items-center gap-3">
          <span className="rounded-md bg-signal/15 px-2 py-1 text-xs text-signal">{process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? "Mainnet" : "Testnet"}</span>
          <span className="num text-xs text-muted">{player}</span>
          <Link href="/proof" className="text-muted hover:text-paper">Proof</Link>
          <Link href="/dossier" className="text-muted hover:text-paper">Dossier</Link>
          <button onClick={toggleMute} aria-label={mute ? "Unmute sound" : "Mute sound"} className="rounded-lg p-1.5 text-muted hover:bg-line hover:text-paper">
            {mute ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </span>
      </div>

      <p className="mb-3 min-h-6 font-sub text-sm text-paper/80" aria-live="polite">{status}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_17rem]">
        <div className="overflow-x-auto rounded-2xl border border-line bg-ink">
          <div className="relative min-w-[680px] sm:min-w-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full touch-none select-none" onClick={clickMove} role="img" aria-label="Maya's block: a street with four channels, four tool stations, Vesper's hideout and Maya's flat">
            <Street onStation={onStation} onKiosk={onKiosk} />

            <motion.g style={{ x: vx, y: vy, opacity: vesper.visible ? 1 : 0, pointerEvents: "none" }}>
              <Vesper bob={vesper.walking} />
              {vesper.smoke && <Smoke />}
            </motion.g>

            <motion.g style={{ x: nx, y: ny, opacity: visitor.visible ? 1 : 0, pointerEvents: "none" }}>
              {visitor.vesper ? <Vesper /> : <Person outfit={visitor.outfit} bob={visitor.walking} />}
              {visitor.smoke && <Smoke />}
            </motion.g>

            {coins &&
              [0, 1, 2, 3, 4].map((i) => (
                <motion.circle
                  key={i}
                  r="7"
                  fill="#e8c25a"
                  initial={{ cx: mx.get(), cy: my.get() - 40, opacity: 1 }}
                  animate={{ cx: nx.get(), cy: ny.get() - 40 - (i % 3) * 8, opacity: [1, 1, 0] }}
                  transition={{ duration: 0.9, delay: i * 0.08 }}
                />
              ))}

            <motion.g style={{ x: mx, y: my, pointerEvents: "none" }}>
              <Maya bob={mayaWalking} />
            </motion.g>
          </svg>

          {say && <Bubble x={sayPos[0]} y={sayPos[1]} maya={say.at === "maya"}>{say.text}</Bubble>}
          <p className="pointer-events-none absolute bottom-2 left-3 font-sub text-xs text-muted">WASD or click to walk. Walking takes time.</p>
          </div>
        </div>

        <aside className="card h-fit p-5" aria-label="Vesper's strategy">
          <h2 className="font-title text-lg font-semibold">Vesper&apos;s strategy</h2>
          {weights && <div className="mt-4"><StrategyBars after={weights} /></div>}
          <p className="num mt-4 text-xs text-muted">trace skipped: {flags.trace ? "YES" : "NO"} · whois skipped: {flags.whois ? "YES" : "NO"}</p>
          <p className="mt-3 font-sub text-xs text-muted">Month {session.number}. {session.cite.blob_id ? <>Built from memory <ExtLink href={blobUrl(session.cite.blob_id)}>{short(session.cite.blob_id, 5)}</ExtLink>.</> : "Her first look at you."}</p>
        </aside>
      </div>

      {error && <p className="mt-4 text-sm text-signal">{error}</p>}

      {duel && duel.visible && (
        <Duel
          offer={duel.offer}
          played={duel.played}
          fuse={duel.fuse}
          fuseMax={duel.fuseMax}
          checksLeft={checks}
          busy={duel.busy}
          reveals={duel.reveals}
          asked={duel.asked}
          error={duel.error}
          onTool={onTool}
          onAsk={() => { sfx.click(); patchDuel({ asked: true }); afterTurn(8); }}
          onStall={() => { sfx.click(); afterTurn(10); }}
          onSend={() => finishDuel("send")}
          onRefuse={() => finishDuel("refuse")}
        />
      )}

      {boardOpen && learned && (
        <Board
          data={learned}
          onNext={() => void startMonth()}
          onGuardian={async () => {
            setBoardOpen(false);
            scripted.current = true;
            await walkMaya([{ x: GUARDIAN_KIOSK.x, y: GUARDIAN_KIOSK.y - 8 }]);
            scripted.current = false;
            setGuardianOpen(true);
          }}
        />
      )}

      {guardianOpen && (
        <div role="dialog" aria-modal="true" aria-label="Guardian" className="fixed inset-0 overflow-y-auto bg-ink px-4 py-8" style={{ zIndex: 60 }}>
          <div className="mx-auto max-w-4xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-hero text-4xl">Guardian</h2>
              <button className="btn btn-ghost" onClick={() => { setGuardianOpen(false); if (learned) setBoardOpen(true); }}><X size={16} /> Close</button>
            </div>
            <GuardianPanel player={player} />
          </div>
        </div>
      )}

      {tutorial && <Tutorial onDone={() => { setTutorial(false); tourResolve.current?.(); }} />}
    </div>
  );
}

function Tutorial({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState(20);
  useEffect(() => {
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0) onDone();
  }, [left, onDone]);
  return (
    <div role="dialog" aria-modal="true" aria-label="How to play" className="fixed inset-0 flex items-center justify-center bg-ink p-6" style={{ zIndex: 70 }}>
      <div className="card max-w-md space-y-4 p-7">
        <h2 className="font-hero text-4xl">How it works</h2>
        <ol className="space-y-3 font-sub text-paper/90">
          <li><b>1.</b> Watch Vesper read her board and pick a street corner.</li>
          <li><b>2.</b> When someone knocks, a duel starts. She plays cards.</li>
          <li><b>3.</b> Check her claims at the Tatum stations. You only get three checks.</li>
          <li><b>4.</b> Send or refuse before the fuse burns out.</li>
        </ol>
        <p className="font-sub text-sm text-muted">Walk with WASD or by clicking the street. Closing in {Math.max(0, left)}s.</p>
        <button className="btn btn-primary" onClick={onDone}>Got it</button>
      </div>
    </div>
  );
}
