"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { api, ExtLink, Page, short, usePlayer } from "@/components/bits";

/* eslint-disable @typescript-eslint/no-explicit-any */
const tabs = ["Walrus", "Recall", "Tatum", "Sui pool"] as const;

export default function Proof() {
  const [d, setD] = useState<any>(null);
  const [tab, setTab] = useState<(typeof tabs)[number]>("Walrus");
  const [error, setError] = useState("");
  const { player } = usePlayer();
  const [restoring, setRestoring] = useState(false);
  const [restored, setRestored] = useState<any>(null);
  async function restore() {
    setRestoring(true);
    try {
      setRestored(await api("/api/restore", { player }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRestoring(false);
    }
  }
  useEffect(() => {
    api<any>("/api/proof").then(setD).catch((e) => setError(e.message));
  }, []);

  return (
    <Page title="Proof" sub={d ? `${d.network} · ${d.relayer}` : undefined}>
      {error && <p className="text-sm text-signal">{error}</p>}
      {d && (
        <>
          <div className="mb-6 grid grid-cols-3 gap-4">
            <Count k="Stored" v={d.stored} />
            <Count k="Recalls" v={d.recalls.length} />
            <Count k="Tatum calls" v={d.tatum.length} />
          </div>
          <div className="card mb-6 divide-y divide-line">
            {d.status.map((x: any) => (
              <div key={x.name} className="flex items-center justify-between gap-4 px-5 py-3 font-sub text-sm">
                <span className="flex items-center gap-2">
                  {x.ok ? <Check size={16} className="text-guard" /> : <X size={16} className="text-signal" />} {x.name}
                </span>
                <span className="num truncate text-muted">{x.detail}</span>
              </div>
            ))}
          </div>
          {player && (
            <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
              <p className="font-sub text-sm text-muted">Clear the local cache for {player} and rebuild both namespaces from Walrus.</p>
              <div className="flex items-center gap-4">
                {restored && <span className="num text-sm text-guard">restored {restored.dossier.restored + restored.lessons.restored}</span>}
                <button className="btn btn-ghost" onClick={restore} disabled={restoring}>
                  {restoring ? <Loader2 className="animate-spin" size={16} /> : <RotateCcw size={16} />} restore()
                </button>
              </div>
            </div>
          )}
          <div className="mb-6 flex gap-1 font-sub text-sm">
            {tabs.map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 ${tab === t ? "bg-line" : "text-muted hover:text-paper"}`}>{t}</button>
            ))}
          </div>
          <div className="card divide-y divide-line">
            {tab === "Walrus" && d.outbox.map((o: any) => (
              <Row key={o.id} a={o.namespace} b={o.blobUrl ? <ExtLink href={o.blobUrl}>{short(o.blob_id, 8)}</ExtLink> : <span className="num text-muted">{o.status}{o.error ? ` · ${o.error.slice(0, 40)}` : ""}</span>} />
            ))}
            {tab === "Recall" && d.recalls.map((r: any) => (
              <Row key={r.id} a={r.namespace} b={<span className="num text-sm">{r.returned} memories · {r.ms} ms</span>} />
            ))}
            {tab === "Tatum" && d.tatum.map((t: any) => (
              <Row key={t.id} a={`${t.tool} ${short(t.request, 8)}`} b={<span className={`num text-sm ${t.ok ? "" : "text-signal"}`}>{t.summary.slice(0, 60)} · {t.ms} ms</span>} />
            ))}
            {tab === "Sui pool" && d.pool.map((p: any) => (
              <Row key={p.digest} a={p.kind} b={p.url ? <ExtLink href={p.url}>{short(p.digest, 8)}</ExtLink> : <span className="num text-sm text-muted">{short(p.digest, 8)} (does not exist)</span>} />
            ))}
          </div>
        </>
      )}
    </Page>
  );
}

function Count({ k, v }: { k: string; v: number }) {
  return (
    <div className="card p-5">
      <p className="font-sub text-sm text-muted">{k}</p>
      <p className="num mt-1 text-3xl">{v}</p>
    </div>
  );
}

function Row({ a, b }: { a: string; b: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3 font-sub text-sm">
      <span className="truncate text-muted">{a}</span>
      {b}
    </div>
  );
}
