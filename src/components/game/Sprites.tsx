"use client";

import type { Outfit } from "@/lib/engine/presentation";

/**
 * Every character is a few vector shapes, drawn here. Feet sit at (0, 0) and the figure is about 70 units tall,
 * so a position is where the person stands. No external art, no real people, no real brands.
 */

const SKIN = "#e8c9a8";

const OUTFITS: Record<Outfit, { coat: string; trim: string }> = {
  headset: { coat: "#c0392b", trim: "#2a2622" },
  suit: { coat: "#243b6b", trim: "#e8e9ea" },
  hat: { coat: "#7a5230", trim: "#e8c25a" },
  cap: { coat: "#2f7d5a", trim: "#e8e9ea" },
};

function Accessory({ outfit }: { outfit: Outfit }) {
  if (outfit === "headset")
    return (
      <g>
        <path d="M-9 -58 a9 9 0 0 1 18 0" stroke="#2a2622" strokeWidth="2.4" fill="none" />
        <rect x="-11" y="-58" width="4" height="8" rx="2" fill="#2a2622" />
        <path d="M-9 -50 q-2 6 6 6" stroke="#2a2622" strokeWidth="1.6" fill="none" />
      </g>
    );
  if (outfit === "suit")
    return (
      <g>
        <rect x="-9" y="-58" width="18" height="5" rx="2" fill="#111" />
        <path d="M0 -42 l-3 14 l3 4 l3 -4 z" fill="#c0392b" />
      </g>
    );
  if (outfit === "hat")
    return (
      <g>
        <ellipse cx="0" cy="-65" rx="15" ry="3.5" fill="#4a3320" />
        <rect x="-8" y="-73" width="16" height="9" rx="3" fill="#4a3320" />
        <rect x="-5" y="-33" width="10" height="6" rx="1" fill="#e8c25a" />
      </g>
    );
  return (
    <g>
      <path d="M-9 -65 a9 8 0 0 1 18 0 z" fill="#1f5c42" />
      <rect x="2" y="-66" width="12" height="3" rx="1.5" fill="#1f5c42" />
      <rect x="12" y="-30" width="11" height="14" rx="1" fill="#e8e9ea" />
    </g>
  );
}

/** A passer-by, a courier, or Vesper wearing a disguise. They all stand and walk the same way. */
export function Person({ outfit, bob = false }: { outfit: Outfit; bob?: boolean }) {
  const c = OUTFITS[outfit];
  return (
    <g className={bob ? "walk-bob" : undefined}>
      <ellipse cx="0" cy="1" rx="13" ry="3.5" fill="#000" opacity="0.28" />
      <rect x="-9" y="-30" width="7" height="30" rx="3" fill="#2a2622" />
      <rect x="2" y="-30" width="7" height="30" rx="3" fill="#2a2622" />
      <rect x="-13" y="-52" width="26" height="30" rx="8" fill={c.coat} />
      <rect x="-13" y="-34" width="26" height="3" fill={c.trim} opacity="0.7" />
      <circle cx="0" cy="-60" r="9" fill={SKIN} />
      <circle cx="-3" cy="-61" r="1.1" fill="#222" />
      <circle cx="3" cy="-61" r="1.1" fill="#222" />
      {outfit === "suit" && <rect x="-8" y="-63" width="16" height="4" rx="2" fill="#0b0b0b" />}
      <Accessory outfit={outfit} />
    </g>
  );
}

/** Vesper out of disguise: the bone mask from the logo, a dark coat, and an orange scarf. */
export function Vesper({ bob = false }: { bob?: boolean }) {
  return (
    <g className={bob ? "walk-bob" : undefined}>
      <ellipse cx="0" cy="1" rx="13" ry="3.5" fill="#000" opacity="0.28" />
      <rect x="-9" y="-30" width="7" height="30" rx="3" fill="#1a1716" />
      <rect x="2" y="-30" width="7" height="30" rx="3" fill="#1a1716" />
      <rect x="-13" y="-52" width="26" height="30" rx="8" fill="#2b2230" />
      <path d="M-13 -48 q13 8 26 0 v6 q-13 8 -26 0 z" fill="#ff5b3a" />
      <path d="M-10 -66 c5 -6 15 -6 20 0 c-1 8 -4 14 -10 18 c-6 -4 -9 -10 -10 -18 z" fill="#e8e9ea" />
      <path d="M-4 -60 q4 3 8 0" stroke="#0e0d0c" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </g>
  );
}

export function Maya({ bob = false }: { bob?: boolean }) {
  return (
    <g className={bob ? "walk-bob" : undefined}>
      <ellipse cx="0" cy="1" rx="13" ry="3.5" fill="#000" opacity="0.28" />
      <rect x="-9" y="-30" width="7" height="30" rx="3" fill="#33445a" />
      <rect x="2" y="-30" width="7" height="30" rx="3" fill="#33445a" />
      <rect x="-13" y="-52" width="26" height="30" rx="8" fill="#7cf0b8" />
      <circle cx="0" cy="-60" r="9" fill={SKIN} />
      <path d="M-10 -62 c0 -9 20 -9 20 0 c-3 -4 -17 -4 -20 0 z" fill="#3b2a20" />
      <circle cx="-3" cy="-60" r="1.1" fill="#222" />
      <circle cx="3" cy="-60" r="1.1" fill="#222" />
      <path d="M-12 -45 q12 6 24 0 v4 q-12 6 -24 0 z" fill="#ff5b3a" />
    </g>
  );
}

export function Guardian() {
  return (
    <g>
      <ellipse cx="0" cy="1" rx="13" ry="3.5" fill="#000" opacity="0.28" />
      <rect x="-9" y="-30" width="7" height="30" rx="3" fill="#2a2622" />
      <rect x="2" y="-30" width="7" height="30" rx="3" fill="#2a2622" />
      <rect x="-13" y="-52" width="26" height="30" rx="8" fill="#3aa57a" />
      <path d="M0 -46 l7 3 v6 q0 6 -7 9 q-7 -3 -7 -9 v-6 z" fill="#e8e9ea" />
      <circle cx="0" cy="-60" r="9" fill={SKIN} />
      <circle cx="-3" cy="-60" r="1.1" fill="#222" />
      <circle cx="3" cy="-60" r="1.1" fill="#222" />
      <path d="M-3 -57 q3 2 6 0" stroke="#222" strokeWidth="1.2" fill="none" />
    </g>
  );
}

/** A puff of smoke: used when a disguise drops and when Vesper escapes. */
export function Smoke() {
  return (
    <g className="smoke">
      {[-14, 0, 14, -7, 7].map((x, i) => (
        <circle key={i} cx={x} cy={-30 - (i % 3) * 8} r={12 - (i % 2) * 3} fill="#cfcac2" opacity="0.85" />
      ))}
    </g>
  );
}

/** Larger bust used on the duel table. */
export function Bust({ who, outfit }: { who: "vesper" | "maya"; outfit?: Outfit | null }) {
  return (
    <svg viewBox="-34 -84 68 92" className="h-full w-full" aria-hidden="true">
      {who === "maya" ? <Maya /> : outfit ? <Person outfit={outfit} /> : <Vesper />}
    </svg>
  );
}
