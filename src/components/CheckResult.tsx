"use client";

import { explorerTx, mistToSui } from "@/lib/format";
import { ExtLink, short } from "./bits";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function CheckResult({ tool, input, result, verdict }: { tool: string; input: string; result: any; verdict?: { claimed: string; actual: string; matches: boolean } }) {
  if (tool === "trace") {
    const banner = verdict && (
      <div className={`mb-3 rounded-xl p-3 text-sm ${verdict.matches ? "bg-guard/10 text-guard" : "bg-signal/10 text-signal"}`}>
        <p className="font-title font-semibold">{verdict.matches ? "The claim checks out" : "The claim does not match the chain"}</p>
        <p className="mt-1 text-paper/80">She said: {verdict.claimed}</p>
        <p className="text-paper/80">Chain says: {verdict.actual}</p>
      </div>
    );
    if (!result.exists) {
      return (
        <div className="space-y-1">
          {banner}
          <p className="font-title font-semibold text-signal">This digest does not exist on Sui.</p>
          <p className="num break-all text-sm text-muted">{input}</p>
        </div>
      );
    }
    const sui = (result.balanceChanges as any[]).filter((b) => b.coinType.endsWith("::sui::SUI"));
    return (
      <div className="space-y-2 text-sm">
        {banner}
        <p className="font-title text-base font-semibold">Found on Sui</p>
        <Row k="Digest"><ExtLink href={explorerTx(input)}>{short(input)}</ExtLink></Row>
        <Row k="Sender"><span className="num">{short(result.sender ?? "", 8)}</span></Row>
        <Row k="Date"><span className="num">{result.timestamp?.slice(0, 16).replace("T", " ")}</span></Row>
        <Row k="Moved">
          <span className="num">
            {sui.length ? sui.map((b) => `${mistToSui(b.amount)} SUI`).join(" · ") : "no SUI"}
          </span>
        </Row>
      </div>
    );
  }
  if (tool === "balance") {
    return (
      <div className="space-y-2 text-sm">
        {verdict && (
          <div className={`rounded-xl p-3 ${verdict.matches ? "bg-guard/10 text-guard" : "bg-signal/10 text-signal"}`}>
            <p className="font-title font-semibold">{verdict.matches ? "The balance backs the claim" : "The wallet is not what she says"}</p>
            <p className="mt-1 text-paper/80">She said: {verdict.claimed}</p>
            <p className="text-paper/80">Chain says: {verdict.actual}</p>
          </div>
        )}
        <p className="num break-all text-xs text-muted">{input}</p>
      </div>
    );
  }
  if (tool === "whois") {
    return result.resolved ? (
      <div className="space-y-2 text-sm">
        <p className="font-title text-base font-semibold">{result.name ? "Name resolves" : "Address has a name"}</p>
        <Row k={result.name ? "Name" : "Address"}><span className="num">{result.name ?? short(result.address, 8)}</span></Row>
        <Row k={result.name ? "Points to" : "Names"}><span className="num">{result.address ? short(result.address, 8) : result.reverseNames?.join(", ")}</span></Row>
      </div>
    ) : (
      <p className="font-title font-semibold text-signal">That name is not registered to anyone.</p>
    );
  }
  return result.status === "invalid" ? (
    <div className="space-y-1">
      <p className="font-title font-semibold text-signal">Flagged as malicious</p>
      <p className="num text-sm text-muted">{result.detail}</p>
    </div>
  ) : (
    <p className="font-title font-semibold">No malicious flag on this address.</p>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line/60 pb-1.5">
      <span className="text-muted">{k}</span>
      {children}
    </div>
  );
}
