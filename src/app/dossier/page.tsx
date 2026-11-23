"use client";

import { useEffect, useState } from "react";
import { Loader2, RotateCcw, Trash2 } from "lucide-react";
import { api, ExtLink, NeedName, Page, short, StrategyBars, usePlayer } from "@/components/bits";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function Dossier() {
  const { player, setPlayer, ready, address } = usePlayer();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [restored, setRestored] = useState<any>(null);

  const load = () => {
    if (!player) return;
    setData(null);
    api<any>(`/api/dossier?player=${player}`).then(setData).catch((e) => setError(e.message));
  };
  useEffect(load, [player]);

  async function restore() {
    setRestoring(true);
    try {
      setRestored(await api("/api/restore", { player }));
      load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRestoring(false);
    }
  }

  async function startFresh() {
    if (!player || !window.confirm("Vesper will forget you and you start a new dossier. The old encrypted blobs stay on Walrus until they expire. Continue?")) return;
    await api("/api/wipe", { player });
    if (address) {
      // A wallet cannot be renamed, so a new generation points it at fresh Walrus namespaces.
      const key = `longcon:gen:${address}`;
      localStorage.setItem(key, String(Number(localStorage.getItem(key) ?? 0) + 1));
      window.location.reload();
      return;
    }
    const base = player.replace(/-\d+$/, "");
    const n = Number(player.match(/-(\d+)$/)?.[1] ?? 1) + 1;
    localStorage.setItem("longcon:player", `${base}-${n}`);
    window.location.reload();
  }

  if (!ready) return null;
  if (!player) return <Page title="Dossier"><NeedName onSet={setPlayer} /></Page>;

  return (
    <Page title="Dossier" sub={`What Vesper keeps on ${player}.`}>
      {error && <p className="mb-4 text-sm text-signal">{error}</p>}
      {!data && !error && <p className="flex items-center gap-2 font-sub text-muted"><Loader2 className="animate-spin" size={16} /> Recalling from Walrus…</p>}
      {data && (
        <div className="space-y-8">
          <div className="card p-6">
            <h2 className="font-title text-lg font-semibold">Strategy</h2>
            <div className="mt-5"><StrategyBars after={data.strategy.weights} /></div>
            <p className="num mt-5 text-sm text-muted">source: {data.records.length} memories</p>
          </div>

          <div>
            <h2 className="font-title text-lg font-semibold">Memories</h2>
            {data.records.length === 0 && <p className="mt-3 font-sub text-muted">Nothing yet. Play a month first.</p>}
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {data.records.map((r: any) => (
                <li key={r.blob_id} className="card rise p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-title font-semibold">{String(r.lure).replace("_", " ")}</span>
                    <span className={`num text-xs ${r.outcome === "SENT" ? "text-signal" : "text-guard"}`}>{r.outcome}</span>
                  </div>
                  <p className="mt-1 font-sub text-sm text-muted">
                    {r.pressure.join(" + ").replaceAll("_", " ") || "no pressure"} · session {r.session}
                  </p>
                  <p className="num mt-2 text-xs text-muted">
                    {r.seconds_to_decide}s · skipped: {r.tools_skipped.join(", ") || "none"}
                  </p>
                  <div className="mt-3"><ExtLink href={`https://walruscan.com/${process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? "mainnet" : "testnet"}/blob/${r.blob_id}`}>{short(r.blob_id, 6)}</ExtLink></div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <h2 className="font-title text-lg font-semibold">Rebuild from Walrus</h2>
              <p className="font-sub text-sm text-muted">Clears the local cache for {player}, then restores both namespaces.</p>
              {restored && <p className="num mt-2 text-sm text-guard">restored {restored.dossier.restored + restored.lessons.restored} · skipped {restored.dossier.skipped + restored.lessons.skipped}</p>}
            </div>
            <button className="btn btn-ghost" onClick={restore} disabled={restoring}>
              {restoring ? <Loader2 className="animate-spin" size={16} /> : <RotateCcw size={16} />} Restore
            </button>
          </div>

          <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
            <div>
              <h2 className="font-title text-lg font-semibold">Start a fresh dossier</h2>
              <p className="font-sub text-sm text-muted">Vesper forgets you. Old blobs stay encrypted on Walrus until they expire.</p>
            </div>
            <button className="btn btn-ghost" onClick={startFresh}><Trash2 size={16} /> Wipe my dossier</button>
          </div>
        </div>
      )}
    </Page>
  );
}
