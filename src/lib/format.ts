/** Client-safe helpers (config.ts reads server env, so keep this file free of it). */
const NETWORK = process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? "mainnet" : "testnet";

export const explorerTx = (digest: string) => `https://suiscan.xyz/${NETWORK}/tx/${digest}`;

export function mistToSui(mist: string | number | bigint): string {
  const n = Number(mist) / 1e9;
  return (n > 0 ? "+" : "") + n.toLocaleString(undefined, { maximumFractionDigits: 6 });
}
