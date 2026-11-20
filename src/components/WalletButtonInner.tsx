"use client";

import { ConnectButton } from "@mysten/dapp-kit-react/ui";
import { dAppKit } from "@/lib/dapp-kit";

export default function WalletButtonInner() {
  return <ConnectButton instance={dAppKit} />;
}
