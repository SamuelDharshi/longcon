"use client";

import Image from "next/image";
import { dAppKit } from "@/lib/dapp-kit";
import Link from "next/link";
import WalletButton from "@/components/WalletButton";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { href: "/play", label: "Play" },
  { href: "/dossier", label: "Dossier" },
  { href: "/guardian", label: "Guardian" },
  { href: "/proof", label: "Proof" },
];

/** Plain links over the landing hero; a sticky, detached, rounded bar once you scroll or leave the landing page. */
export default function Nav() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 80);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const boxed = scrolled || path !== "/";

  return (
    <header className="fixed inset-x-0 top-0 z-50 pt-4">
      <nav
        className={`wrap flex flex-wrap items-center justify-between gap-y-1 py-2.5 transition-all duration-300 ${
          boxed ? "rounded-2xl border border-line bg-ink/70 backdrop-blur-xl" : "rounded-2xl border border-transparent"
        }`}
        style={boxed ? { width: "calc(100% - 4rem)", maxWidth: "calc(88rem - 2rem)", paddingInline: "1rem" } : undefined}
      >
        <Link href="/" className="flex items-center gap-2.5 font-title text-lg font-semibold">
          <Image src="/brand/logo.svg" alt="The Long Con" width={28} height={28} priority />
          <span className="hidden whitespace-nowrap sm:inline">The Long Con</span>
        </Link>
        <ul className="order-last flex w-full items-center justify-around gap-1 font-sub text-sm sm:order-none sm:w-auto sm:justify-start">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className={`rounded-lg px-2.5 py-1.5 transition-colors sm:px-3 ${path.startsWith(l.href) ? "bg-line text-paper" : "text-muted hover:text-paper"}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <WalletButton />
      </nav>
    </header>
  );
}
