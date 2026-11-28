"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { useCurrentAccount } from "@mysten/dapp-kit-react";
import { dAppKit } from "@/lib/dapp-kit";
import WalletButton from "@/components/WalletButton";
import { PRESSURES } from "@/lib/engine/types";
import { walletPlayer } from "@/lib/dapp-kit";

/** The connected wallet is the player. Without one, a typed name works as a guest. */
export function usePlayer() {
  const account = useCurrentAccount({ dAppKit });
  const [guest, setGuest] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("p");
    if (fromUrl && /^[A-Za-z0-9_-]{1,40}$/.test(fromUrl)) localStorage.setItem("longcon:player", fromUrl);
    setGuest(localStorage.getItem("longcon:player"));
    setReady(true);
  }, []);
  const setPlayer = (p: string) => {
    localStorage.setItem("longcon:player", p);
    setGuest(p);
  };
  const generation = account && typeof window !== "undefined" ? Number(localStorage.getItem(`longcon:gen:${account.address}`) ?? 0) : 0;
  const player = account ? walletPlayer(account.address, generation) : guest;
  return { player, setPlayer, ready, address: account?.address ?? null };
}

/** The open month as the server last sealed it. It travels with each move because servers do not share a disk. */
const months = new Map<string, { state: string; rev: number }>();

export async function api<T>(url: string, body?: unknown): Promise<T> {
  const sent = body as { sessionId?: string } | undefined;
  const month = sent?.sessionId ? months.get(sent.sessionId) : undefined;
  const res = await fetch(url, body === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(month ? { ...sent, state: month.state } : body) });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Request failed");
  if (json.state && json.sessionId && json.rev >= (months.get(json.sessionId)?.rev ?? 0)) months.set(json.sessionId, { state: json.state, rev: json.rev });
  return json as T;
}

export const short = (s: string, n = 6) => (s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);

export function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="num inline-flex items-center gap-1 text-guard underline-offset-4 hover:underline">
      {children}
      <ExternalLink size={12} />
    </a>
  );
}

const LABEL: Record<string, string> = { urgency: "Urgency", authority: "Authority", social_proof: "Social proof", sunk_cost: "Sunk cost" };

export function StrategyBars({ before, after }: { before?: Record<string, number>; after: Record<string, number> }) {
  const [shown, setShown] = useState<Record<string, number>>(before ?? after);
  useEffect(() => {
    const t = setTimeout(() => setShown(after), 350);
    return () => clearTimeout(t);
  }, [after]);
  return (
    <div className="space-y-3">
      {PRESSURES.map((p) => (
        <div key={p} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 font-sub text-sm">
          <span className="text-muted">{LABEL[p]}</span>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="bar h-full rounded-full bg-signal" style={{ width: `${Math.round((shown[p] ?? 0) * 100)}%` }} />
          </div>
          <span className="num text-right">{(shown[p] ?? 0).toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

export function Page({ title, sub, children, compact = false }: { title: string; sub?: string; children: React.ReactNode; compact?: boolean }) {
  const { player, address } = usePlayer();
  const net = process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? "Mainnet" : "Testnet";
  return (
    <main className={`wrap min-h-[70svh] pb-8 ${compact ? "pt-28" : "pt-32"}`}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className={`rise font-hero leading-[0.95] tracking-[-0.03em] ${compact ? "text-[clamp(2.2rem,5vw,4rem)]" : "text-[clamp(3.2rem,9vw,8rem)]"}`}>{title}</h1>
          {sub && <p className="rise mt-4 max-w-xl font-sub text-lg text-paper/80">{sub}</p>}
        </div>
        <div className="flex items-center gap-2 font-sub text-sm">
          <span className="rounded-lg bg-signal/15 px-3 py-1.5 text-signal">{net}</span>
          {address && (
            <a
              href={`https://suiscan.xyz/${process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? "mainnet" : "testnet"}/account/${address}`}
              target="_blank"
              rel="noreferrer"
              className="num rounded-lg bg-panel px-3 py-1.5 text-guard hover:bg-line"
            >
              {address.slice(0, 6)}…{address.slice(-4)}
            </a>
          )}
          {player && !address && (
            <button
              onClick={() => {
                localStorage.removeItem("longcon:player");
                window.location.reload();
              }}
              title="Switch player"
              className="rounded-lg bg-panel px-3 py-1.5 text-paper hover:bg-line"
            >
              {player} <span className="text-muted">· switch</span>
            </button>
          )}
        </div>
      </div>
      <div className={compact ? "mt-8" : "mt-12"}>{children}</div>
    </main>
  );
}

export function NeedName({ onSet }: { onSet: (p: string) => void }) {
  const [v, setV] = useState("");
  const ok = /^[A-Za-z0-9_-]{1,40}$/.test(v);
  return (
    <div className="rise space-y-10">
      <div>
        <p className="font-hero text-[clamp(1.8rem,4vw,3.2rem)] leading-[1.1]">Connect your wallet.</p>
        <p className="mb-5 mt-3 max-w-md font-sub text-muted">Your Sui wallet is your player. Vesper keeps your dossier under it.</p>
        <WalletButton />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onSet(v);
        }}
      >
        <p className="font-sub text-sm text-muted">No wallet? Play as a guest.</p>
        <div className="mt-3 flex gap-2">
          <input
            value={v}
            onChange={(e) => setV(e.target.value)}
            placeholder="guest name"
            aria-label="Guest name"
            className="rounded-xl bg-panel px-4 py-3 outline-none focus:bg-line"
          />
          <button disabled={!ok} className="btn btn-ghost">Continue as guest</button>
        </div>
      </form>
    </div>
  );
}
