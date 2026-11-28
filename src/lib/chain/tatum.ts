import { ChannelCredentials } from "@grpc/grpc-js";
import { GrpcTransport } from "@protobuf-ts/grpc-transport";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { config } from "../config";
import { run } from "../db";

let grpc: SuiGrpcClient | undefined;

function client(): SuiGrpcClient {
  if (grpc) return grpc;
  const c = config();
  // Tatum's gateway speaks native gRPC (HTTP/2), not grpc-web.
  const transport = new GrpcTransport({
    host: new URL(c.TATUM_SUI_GRPC_URL).host + (new URL(c.TATUM_SUI_GRPC_URL).port ? "" : ":443"),
    channelCredentials: ChannelCredentials.createSsl(),
    meta: { "x-api-key": c.TATUM_API_KEY },
  });
  grpc = new SuiGrpcClient({ network: c.NETWORK, transport });
  return grpc;
}

export interface TraceResult {
  exists: boolean;
  digest: string;
  sender?: string;
  status?: "success" | "failure";
  timestamp?: string;
  checkpoint?: string;
  balanceChanges: { address: string; coinType: string; amount: string }[];
}

export interface WhoisResult {
  name?: string;
  address?: string;
  resolved: boolean;
  reverseNames?: string[];
}

export type ScreenResult = {
  address: string;
  chain: string;
  status: "valid" | "invalid" | "unknown";
  detail: string;
  raw: unknown;
};

const NOT_FOUND = /not.?found|NOT_FOUND|does not exist|no such/i;

/** gRPC reports "no such name / digest" as status NOT_FOUND, often with an empty message. */
function isNotFound(e: unknown): boolean {
  const err = e as { code?: string; message?: string };
  return err?.code === "NOT_FOUND" || NOT_FOUND.test(String(err?.message ?? e));
}

async function record(tool: string, player: string | null, request: string, ok: boolean, summary: string, started: number) {
  await run("INSERT INTO tatum_log (player, tool, request, ok, summary, ms, at) VALUES (?,?,?,?,?,?,?)", [
    player, tool, request, ok ? 1 : 0, summary, Date.now() - started, Date.now(),
  ]);
}

async function withBackoff<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const msg = String((e as Error)?.message ?? e);
      if (isNotFound(e) || /invalid/i.test(msg)) throw e;
      await new Promise((r) => setTimeout(r, 400 * 2 ** i));
    }
  }
  throw last;
}

/** Tool 1: sui.rpc.v2.LedgerService/GetTransaction through Tatum. */
export async function trace(digest: string, player: string | null = null): Promise<TraceResult> {
  const started = Date.now();
  try {
    const res = await withBackoff(
      () =>
        client().ledgerService.getTransaction({
          digest,
          readMask: { paths: ["digest", "transaction.sender", "effects.status", "checkpoint", "timestamp", "balance_changes"] },
        }).response,
    );
    const tx = res.transaction;
    if (!tx) throw new Error("NOT_FOUND");
    const out: TraceResult = {
      exists: true,
      digest,
      sender: tx.transaction?.sender,
      status: tx.effects?.status?.success ? "success" : "failure",
      checkpoint: tx.checkpoint?.toString(),
      timestamp: tx.timestamp ? new Date(Number(tx.timestamp.seconds) * 1000).toISOString() : undefined,
      balanceChanges: (tx.balanceChanges ?? []).map((b) => ({
        address: b.address ?? "",
        coinType: b.coinType ?? "",
        amount: b.amount ?? "0",
      })),
    };
    await record("trace", player, digest, true, `found · sender ${out.sender} · ${out.balanceChanges.length} balance changes`, started);
    return out;
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (isNotFound(e)) {
      await record("trace", player, digest, true, "digest does not exist", started);
      return { exists: false, digest, balanceChanges: [] };
    }
    await record("trace", player, digest, false, msg, started);
    throw e;
  }
}

/** Tool 2: NameService/LookupName, or ReverseLookupName when given an address. */
export async function whois(input: string, player: string | null = null): Promise<WhoisResult> {
  const started = Date.now();
  const isAddress = /^0x[0-9a-fA-F]{64}$/.test(input);
  try {
    if (isAddress) {
      const rev = await withBackoff(() => client().nameService.reverseLookupName({ address: input }).response);
      const name = rev.record?.name;
      await record("whois", player, input, true, name ? `reverse → ${name}` : "no SuiNS name", started);
      return { address: input, resolved: !!name, reverseNames: name ? [name] : [] };
    }
    const name = input.toLowerCase().endsWith(".sui") ? input.toLowerCase() : `${input.toLowerCase()}.sui`;
    const res = await withBackoff(() => client().nameService.lookupName({ name }).response);
    const address = res.record?.targetAddress;
    if (!address) {
      await record("whois", player, name, true, "name not registered", started);
      return { name, resolved: false };
    }
    await record("whois", player, name, true, `→ ${address}`, started);
    return { name, address, resolved: true };
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (isNotFound(e)) {
      await record("whois", player, input, true, "name not registered", started);
      return { name: input, resolved: false };
    }
    await record("whois", player, input, false, msg, started);
    throw e;
  }
}

/** Tool 3: Tatum REST GET /v3/security/address/{address}. */
export async function screen(address: string, chain: string, player: string | null = null): Promise<ScreenResult> {
  const started = Date.now();
  const c = config();
  try {
    const res = await withBackoff(async () => {
      const r = await fetch(`${c.TATUM_REST_URL}/v3/security/address/${encodeURIComponent(address)}`, {
        headers: { "x-api-key": c.TATUM_API_KEY, accept: "application/json" },
      });
      if (!r.ok) throw new Error(`Tatum security API ${r.status}: ${await r.text()}`);
      return r.json();
    });
    const status: ScreenResult["status"] = res?.status === "valid" ? "valid" : res?.status === "invalid" ? "invalid" : "unknown";
    const detail =
      status === "invalid"
        ? `invalid · ${res?.reason ?? res?.source ?? "flagged by Tatum"}`
        : status === "valid"
          ? "no malicious flag found"
          : "no verdict";
    await record("screen", player, `${chain}:${address}`, true, detail, started);
    return { address, chain, status, detail, raw: res };
  } catch (e) {
    await record("screen", player, `${chain}:${address}`, false, String((e as Error).message), started);
    throw e;
  }
}

export interface BalanceResult {
  address: string;
  /** SUI held, in SUI */
  sui: number;
  coinTypes: { coinType: string; balance: string }[];
}

/** Tool 4: Sui gRPC StateService/ListBalances through Tatum, so a "mentor's $2M wallet" can be checked. */
export async function balance(address: string, player: string | null = null): Promise<BalanceResult> {
  const started = Date.now();
  try {
    const res = await withBackoff(() => client().stateService.listBalances({ owner: address }).response);
    const coinTypes = (res.balances ?? []).map((b) => ({ coinType: b.coinType ?? "", balance: String(b.balance ?? "0") }));
    const sui = Number(coinTypes.find((c) => c.coinType.endsWith("::sui::SUI"))?.balance ?? 0) / 1e9;
    await record("balance", player, address, true, `${sui} SUI across ${coinTypes.length} coin types`, started);
    return { address, sui, coinTypes };
  } catch (e) {
    if (isNotFound(e)) {
      await record("balance", player, address, true, "no balances", started);
      return { address, sui: 0, coinTypes: [] };
    }
    await record("balance", player, address, false, String((e as Error).message), started);
    throw e;
  }
}
