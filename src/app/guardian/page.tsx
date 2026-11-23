"use client";

import { NeedName, Page, usePlayer } from "@/components/bits";
import GuardianPanel from "@/components/game/GuardianPanel";

export default function Guardian() {
  const { player, setPlayer, ready } = usePlayer();
  if (!ready) return null;
  if (!player) return <Page title="Guardian"><NeedName onSet={setPlayer} /></Page>;
  return (
    <Page title="Guardian" sub="Paste an address, SuiNS name or transaction digest.">
      <GuardianPanel player={player} autorun />
    </Page>
  );
}
