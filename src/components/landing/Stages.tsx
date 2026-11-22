"use client";

import { useState } from "react";
import { Check, Loader2, Send, ShieldCheck } from "lucide-react";

const stages = [
  { name: "Con", clause: "Vesper tries you first." },
  { name: "Write", clause: "Walrus keeps what worked." },
  { name: "Recall", clause: "She comes back sharper." },
  { name: "Counter", clause: "Your Guardian answers." },
];

/** Product fragments, built from the real app's own controls. The weights are an example month. */
function Fragment({ i }: { i: number }) {
  if (i === 0)
    return (
      <div data-ui className="w-full max-w-sm space-y-4 rounded-2xl bg-panel p-5">
        <p className="font-title font-semibold">CoinVault Support</p>
        <p className="font-sub text-sm text-muted">Your account is frozen. Move your balance to our safe wallet within 20 minutes.</p>
        <div className="grid grid-cols-2 gap-2">
          <span className="btn btn-ghost">Refuse</span>
          <span className="btn btn-danger"><Send size={15} /> Send £420</span>
        </div>
      </div>
    );
  if (i === 1)
    return (
      <div data-ui className="w-full max-w-sm space-y-3 rounded-2xl bg-panel p-5 font-sub text-sm">
        <p className="font-title font-semibold">vesper:dossier</p>
        {[["queued", true], ["accepted", true], ["stored on Walrus", false]].map(([l, done], k) => (
          <p key={k} className="flex items-center gap-2 text-paper">
            {done ? <Check size={16} className="text-guard" /> : <Loader2 size={16} className="animate-spin text-signal" />} {l as string}
          </p>
        ))}
      </div>
    );
  if (i === 2)
    return (
      <div data-ui className="w-full max-w-sm space-y-3 rounded-2xl bg-panel p-5 font-sub text-sm">
        <p className="font-title font-semibold">Vesper&apos;s strategy</p>
        {[["Urgency", 82], ["Authority", 74], ["Social proof", 31], ["Sunk cost", 22]].map(([l, v]) => (
          <div key={l as string} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3">
            <span className="text-muted">{l}</span>
            <span className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-signal" style={{ width: `${v}%` }} /></span>
            <span className="num text-right">{((v as number) / 100).toFixed(2)}</span>
          </div>
        ))}
      </div>
    );
  return (
    <div data-ui className="w-full max-w-sm space-y-3 rounded-2xl bg-panel p-5 font-sub text-sm">
      <p className="num break-all text-muted">T9zs7iRBoPzUFEjiDVwyghsoEnnzqbtrq2</p>
      <p className="flex items-center gap-2 font-title font-semibold text-signal"><ShieldCheck size={18} /> invalid · CryptoScamDB</p>
      <p className="rounded-xl bg-ink p-3 text-guard">Whois before paying any support address.</p>
    </div>
  );
}

export default function Stages() {
  const [i, setI] = useState(0);
  return (
    <section aria-labelledby="how" className="grid min-h-[88svh] md:grid-cols-2">
      <div className="flex flex-col justify-between bg-panel px-6 py-12 md:px-12">
        <h2 id="how" key={i} className="rise font-hero text-[clamp(2.6rem,5vw,4.8rem)] leading-[1.02]">
          {stages[i].clause}
        </h2>
        <p className="font-sub text-sm text-muted">Example month</p>
      </div>
      <div className="flex items-center justify-center bg-ink px-6 py-12">
        <div key={i} className="rise flex w-full justify-center"><Fragment i={i} /></div>
      </div>
      <div className="col-span-full bg-ink px-6 pb-12 pt-6 md:px-12">
        <input
          type="range"
          min={0}
          max={stages.length - 1}
          step={1}
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          aria-label="Stage"
          className="stage-range w-full"
        />
        <div className="mt-4 flex justify-between font-sub text-base">
          {stages.map((s, k) => (
            <button key={s.name} onClick={() => setI(k)} className={k === i ? "text-paper" : "text-muted hover:text-paper"}>
              {s.name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
