"use client";

import { NeedName, Page, usePlayer } from "@/components/bits";
import Game from "@/components/game/Game";

export default function Play() {
  const { player, setPlayer, ready } = usePlayer();
  if (!ready) return null;
  if (!player) return <Page title="Play"><NeedName onSet={setPlayer} /></Page>;
  return (
    <main className="wrap pb-8 pt-24">
      <h1 className="sr-only">Maya&apos;s block</h1>
      <Game player={player} />
    </main>
  );
}
