import { createDAppKit } from "@mysten/dapp-kit-react";
import { SuiGrpcClient } from "@mysten/sui/grpc";

const network = process.env.NEXT_PUBLIC_NETWORK === "mainnet" ? "mainnet" : "testnet";

const URLS = {
  testnet: "https://fullnode.testnet.sui.io:443",
  mainnet: "https://fullnode.mainnet.sui.io:443",
} as const;

export const dAppKit = createDAppKit({
  networks: [network],
  defaultNetwork: network,
  createClient: (n) => new SuiGrpcClient({ network: n, baseUrl: URLS[n as keyof typeof URLS] }),
  autoConnect: true,
});

declare module "@mysten/dapp-kit-react" {
  interface Register {
    dAppKit: typeof dAppKit;
  }
}

/** A wallet becomes a player id: letters and digits only, so it is safe in Walrus namespaces. */
export const walletPlayer = (address: string, generation = 0) =>
  `w${address.replace(/^0x/, "").slice(0, 12)}${generation > 0 ? `-${generation}` : ""}`;
