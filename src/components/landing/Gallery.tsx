import Image from "next/image";
import { Reveal } from "./parts";
import Tilt from "../Tilt";

/** Pictures of this app running on real testnet data. Each one is a screenshot of a page that exists. */
const beats = [
  {
    title: "Everything she learns goes to Walrus.",
    tag: "17 memories stored",
    src: "/shots/dossier.png",
    alt: "The Dossier page: Vesper's strategy weights for the player maya after three months",
    w: 1440,
    h: 760,
    ratio: "aspect-[1440/320] object-[50%_72%]",
    rot: "-rotate-[1.6deg]",
    block: "bg-signal",
  },
  {
    title: "Your Guardian reads the same memory.",
    tag: "Tatum screen",
    src: "/shots/guardian.png",
    alt: "The Guardian page flagging a TRON address as malicious and showing the player's own lesson",
    w: 1440,
    h: 700,
    ratio: "aspect-[1440/300] object-[50%_85%]",
    rot: "rotate-[1.4deg]",
    block: "bg-guard",
  },
  {
    title: "Every write has a blob. Every check has a call.",
    tag: "Verifiable",
    src: "/shots/proof.png",
    alt: "The Proof page listing Walrus blobs, recall calls and Tatum calls",
    w: 1440,
    h: 900,
    ratio: "aspect-[1440/620] object-[50%_100%]",
    rot: "-rotate-[1deg]",
    block: "bg-paper",
  },
];

export default function Gallery() {
  return (
    <section aria-labelledby="board" className="wrap pb-32">
      <Reveal>
        <h2 id="board" className="mb-16 font-hero text-[clamp(2.2rem,4.5vw,4rem)] leading-none">Real months, real data.</h2>
      </Reveal>
      <div className="space-y-28">
        {beats.map((b, i) => (
          <div key={b.src} className="grid items-center gap-8 md:grid-cols-12 md:gap-12">
            <Reveal className={`md:col-span-5 ${i % 2 ? "md:order-2" : ""}`}>
              <p className="font-hero text-[clamp(1.9rem,3.4vw,3.2rem)] leading-[1.08]">{b.title}</p>
              <span className="mt-6 inline-block -rotate-2 rounded-md bg-signal px-3 py-1 font-pixel text-sm text-ink">{b.tag}</span>
            </Reveal>
            <Reveal delay={120} className={`md:col-span-7 ${i % 2 ? "md:order-1" : ""}`}>
              <Tilt max={5}>
                <div className={`relative ${b.rot}`}>
                  <span aria-hidden="true" className={`absolute inset-0 translate-x-3 translate-y-3 rounded-2xl ${b.block}`} />
                  <Image
                    src={b.src}
                    alt={b.alt}
                    width={b.w}
                    height={b.h}
                    className={`relative w-full rounded-2xl object-cover ${b.ratio}`}
                    sizes="(min-width: 768px) 58vw, 100vw"
                  />
                </div>
              </Tilt>
            </Reveal>
          </div>
        ))}
      </div>
    </section>
  );
}
