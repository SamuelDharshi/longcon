"use client";

import dynamic from "next/dynamic";

/** The wallet web components need the browser, so they never render on the server. */
const Inner = dynamic(() => import("./WalletButtonInner"), {
  ssr: false,
  loading: () => <span className="inline-block h-10 w-36 rounded-xl bg-panel" aria-hidden="true" />,
});

export default function WalletButton() {
  return <Inner />;
}
