"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const built = [
  { name: "Tatum", src: "/sponsors/tatum.png", w: 28, h: 28 },
  { name: "Walrus Memory", src: "/sponsors/walrus.png", w: 28, h: 28 },
  { name: "Sui", src: "/sponsors/sui.svg", w: 20, h: 26 },
];

/** The sponsors as one sentence; one name is lit at a time. */
export function BuiltOn() {
  const [lit, setLit] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setLit((l) => (l + 1) % built.length), 2000);
    return () => clearInterval(t);
  }, []);
  return (
    <section aria-labelledby="built" className="wrap py-32">
      <h2 id="built" className="font-hero text-[clamp(1.5rem,6vw,5.5rem)] font-normal leading-[1.05]">
        <span>Built on </span>
        {built.map((b, k) => (
          <span key={b.name} className={`transition-colors duration-500 ${lit === k ? "text-paper" : "text-paper/35"}`}>
            <Image src={b.src} alt="" width={b.w} height={b.h} className="mx-[0.14em] inline-block h-[0.72em] w-auto rounded-[0.12em] bg-paper p-[0.07em] align-[-0.04em]" />
            {b.name}
            {k < built.length - 2 ? ", " : k === built.length - 2 ? " and " : "."}
          </span>
        ))}
      </h2>
    </section>
  );
}

/** The closing sentence has a blank, and the blank is the player's name. */
export function Join() {
  const router = useRouter();
  const [name, setName] = useState("");
  const ok = /^[A-Za-z0-9_-]{1,40}$/.test(name);
  return (
    <section aria-labelledby="join" className="wrap pb-32">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          localStorage.setItem("longcon:player", name);
          router.push("/play");
        }}
      >
        <h2 id="join" className="font-hero text-[clamp(1.5rem,6vw,5.5rem)] leading-[1.15]">
          My name is{" "}
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="maya"
            aria-label="Your player name"
            className="inline-block h-[1.05em] w-[5.5em] max-w-full rounded-[0.2em] bg-panel px-[0.3em] align-baseline font-hero text-paper outline-none placeholder:text-muted focus:bg-line"
          />{" "}
          <button disabled={!ok} className="inline-block h-[1.05em] rounded-[0.2em] bg-signal px-[0.4em] align-baseline font-hero text-ink transition-transform enabled:hover:scale-[1.03] enabled:active:scale-95 disabled:opacity-40">
            Play
          </button>
        </h2>
        <p className="mt-5 font-sub text-base text-muted">Letters and numbers only. Your name keys your dossier.</p>
      </form>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="relative flex flex-col gap-24 overflow-hidden bg-paper pt-20 text-ink">
      <div className="wrap flex flex-wrap items-start justify-between gap-10">
        <div>
          <p className="font-hero text-[clamp(2.4rem,5vw,4.5rem)] leading-none">Take a seat.</p>
          <Link href="/play" className="btn mt-6 bg-ink text-paper hover:bg-ink/85">Play a month</Link>
        </div>
        <ul className="space-y-2 font-sub text-base">
          <li><Link href="/dossier" className="hover:underline">Dossier</Link></li>
          <li><Link href="/guardian" className="hover:underline">Guardian</Link></li>
          <li><Link href="/proof" className="hover:underline">Proof</Link></li>
        </ul>
      </div>
      <div>
        <p className="wrap mb-2 flex justify-between font-sub text-base text-ink/70">
          <span>Testnet build. No real money moves.</span>
          <span>Tatum × Walrus Memory</span>
        </p>
        <p aria-hidden="true" className="wrap translate-y-[18%] select-none whitespace-nowrap font-pixel text-[clamp(4rem,15.5vw,22rem)] leading-[0.8] text-ink/15">
          LONG CON
        </p>
      </div>
    </footer>
  );
}

/** Small footer for every page except the landing page, which closes with the big one. */
export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="wrap flex flex-wrap items-center justify-between gap-4 py-8 font-sub text-base text-muted">
        <span className="font-title font-semibold text-paper">The Long Con</span>
        <span>Testnet build. No real money moves.</span>
        <span className="flex gap-5">
          <Link href="/play" className="hover:text-paper">Play</Link>
          <Link href="/dossier" className="hover:text-paper">Dossier</Link>
          <Link href="/guardian" className="hover:text-paper">Guardian</Link>
          <Link href="/proof" className="hover:text-paper">Proof</Link>
        </span>
      </div>
    </footer>
  );
}
