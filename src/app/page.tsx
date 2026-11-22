import Link from "next/link";
import { ArrowRight, Search, ShieldCheck } from "lucide-react";
import { Mask, Reveal } from "@/components/landing/parts";
import Stages from "@/components/landing/Stages";
import HeroScene from "@/components/three/HeroScene";
import Gallery from "@/components/landing/Gallery";
import { BuiltOn, Footer, Join } from "@/components/landing/Closing";

/** An inline frame one line tall, sitting in the sentence where a word would be. */
function Slot({ children, tone = "bg-line" }: { children: React.ReactNode; tone?: string }) {
  return (
    <span
      data-ui
      className={`mx-[0.2em] inline-flex h-[1.05em] w-[2.4em] translate-y-[0.2em] items-center justify-center overflow-hidden rounded-[0.18em] align-baseline ${tone}`}
    >
      {children}
    </span>
  );
}

export default function Landing() {
  return (
    <>
      <main className="relative flex min-h-svh flex-col justify-center overflow-hidden pb-28 pt-28">
        <HeroScene className="pointer-events-none absolute right-0 top-20 h-[42svh] w-full opacity-60 md:inset-y-0 md:top-0 md:h-auto md:w-[52%] md:opacity-100" />
        <h1 className="wrap relative z-10 font-hero text-[clamp(4.2rem,12.5vw,12rem)] leading-[0.92] tracking-[-0.035em]">
          <span className="block">She remembers</span>
          <span className="flex items-baseline gap-[0.12em]">
            <span className="shutter inline-flex h-[0.74em] w-[1.5em] shrink-0 items-center justify-center rounded-[0.12em] bg-signal">
              <Mask className="h-[78%] w-auto" />
            </span>
            you.
          </span>
        </h1>
        <div className="wrap absolute inset-x-0 bottom-8 flex flex-col items-start gap-5 md:flex-row md:items-end md:justify-between md:gap-6">
          <p className="max-w-md font-sub text-lg text-paper md:ml-[42%]">A scam simulator on Sui. Beat her by checking the chain.</p>
          <Link href="/play" className="btn btn-primary shrink-0">
            Play a month <ArrowRight size={18} />
          </Link>
        </div>
      </main>

      <section aria-labelledby="what" className="wrap py-32">
        <Reveal>
          <h2 id="what" className="mb-10 font-hero text-[clamp(2.2rem,4.5vw,4rem)] leading-none">Remember. Check. Counter.</h2>
          <p className="max-w-5xl font-hero text-[clamp(1.5rem,2.4vw,2.25rem)] leading-[1.25]">
            Vesper keeps a dossier
            <Slot>
              <span className="flex h-[60%] items-end gap-[0.14em]">
                {[80, 100, 40, 28].map((h) => (
                  <span key={h} className="w-[0.2em] rounded-[0.05em] bg-signal" style={{ height: `${h}%` }} />
                ))}
              </span>
            </Slot>
            of how she fooled you. You Trace her proof
            <Slot>
              <Search className="h-[58%] w-auto text-paper" strokeWidth={2.4} />
            </Slot>
            on Sui. Your Guardian
            <Slot tone="bg-guard">
              <ShieldCheck className="h-[62%] w-auto text-ink" strokeWidth={2.4} />
            </Slot>
            counters each loss.
          </p>
        </Reveal>
        <Reveal delay={120}>
          <p className="mt-12 font-sub text-lg text-muted md:ml-[50%]">Everything she learns is written to Walrus Memory, and every check runs through Tatum.</p>
          <Link href="/guardian" className="btn btn-ghost mt-6 md:ml-[50%]">Try the Guardian</Link>
        </Reveal>
      </section>

      <Gallery />
      <Stages />
      <BuiltOn />
      <Join />
      <Footer />
    </>
  );
}
