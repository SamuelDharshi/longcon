"use client";

import dynamic from "next/dynamic";

/** The 3D scene loads after the page paints; the headline never waits for it. */
const Hero3D = dynamic(() => import("./Hero3D"), { ssr: false });

export default function HeroScene({ className = "" }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <Hero3D />
    </div>
  );
}
