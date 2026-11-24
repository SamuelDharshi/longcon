"use client";

import { BOARD, DOOR, GUARDIAN_KIOSK, H, ROAD_Y, SPOTS, STATIONS, W } from "./layout";

const INK = "#0e0d0c";
const PANEL = "#171513";
const LINE = "#2a2622";
const MUTED = "#8a847b";

function Label({ x, y, text, sub }: { x: number; y: number; text: string; sub?: string }) {
  return (
    <g textAnchor="middle" fontFamily="var(--font-space), sans-serif">
      <text x={x} y={y} fontSize="13" fill="#e8e9ea" fontWeight="600">{text}</text>
      {sub && <text x={x} y={y + 15} fontSize="11" fill={MUTED}>{sub}</text>}
    </g>
  );
}

/** Maya's block, drawn once. Characters move over it. */
export default function Street({ onStation, onKiosk }: { onStation: (id: keyof typeof STATIONS) => void; onKiosk: () => void }) {
  return (
    <g>
      <rect width={W} height={H} fill={INK} />
      {/* road */}
      <rect x="0" y={ROAD_Y - 48} width={W} height="104" fill="#181613" />
      {Array.from({ length: 14 }).map((_, i) => (
        <rect key={i} x={20 + i * 72} y={ROAD_Y + 4} width="36" height="4" rx="2" fill={LINE} />
      ))}

      {/* Vesper's hideout */}
      <rect x="30" y="36" width="230" height="200" rx="10" fill={PANEL} />
      <rect x="30" y="36" width="230" height="22" rx="10" fill="#241f22" />
      <rect x="150" y="150" width="40" height="86" rx="4" fill={INK} />
      {[60, 110, 200].map((x) => (
        <rect key={x} x={x} y="82" width="30" height="34" rx="3" fill="#2b2230" />
      ))}
      <Label x={145} y={26} text="Vesper's hideout" />

      {/* dossier board */}
      <g>
        <rect x={BOARD.x - 62} y={BOARD.y - 60} width="124" height="62" rx="4" fill="#3a2d22" />
        <rect x={BOARD.x - 56} y={BOARD.y - 54} width="112" height="50" rx="2" fill="#5a4636" />
        {[[-44, -46, "#e8e9ea"], [-10, -48, "#e8e9ea"], [24, -46, "#ff5b3a"], [-30, -24, "#e8e9ea"], [10, -24, "#7cf0b8"]].map(([dx, dy, c], i) => (
          <rect key={i} x={BOARD.x + (dx as number)} y={BOARD.y + (dy as number)} width="28" height="18" rx="1.5" fill={c as string} />
        ))}
        <rect x={BOARD.x - 3} y={BOARD.y + 2} width="6" height="24" fill="#3a2d22" />
        <Label x={BOARD.x} y={BOARD.y + 46} text="Dossier board" />
      </g>

      {/* Maya's apartment */}
      <rect x="740" y="30" width="230" height="250" rx="10" fill={PANEL} />
      <rect x="740" y="30" width="230" height="22" rx="10" fill="#1f2a26" />
      {[770, 830, 900].map((x) => (
        <rect key={x} x={x} y="80" width="34" height="40" rx="3" fill="#1f2a26" />
      ))}
      <rect x={DOOR.x - 22} y={DOOR.y - 78} width="44" height="78" rx="4" fill={INK} stroke="#3aa57a" strokeWidth="2" />
      <circle cx={DOOR.x + 12} cy={DOOR.y - 36} r="2.5" fill="#e8c25a" />
      <Label x={855} y={22} text="Maya's flat" />

      {/* channels */}
      {(Object.keys(SPOTS) as (keyof typeof SPOTS)[]).map((k) => {
        const p = SPOTS[k];
        return (
          <g key={k}>
            {k === "mailbox" && (
              <g>
                <rect x={p.x - 5} y={p.y - 40} width="10" height="40" fill="#3a3733" />
                <rect x={p.x - 18} y={p.y - 62} width="36" height="26" rx="5" fill="#2f7d5a" />
                <rect x={p.x - 10} y={p.y - 52} width="20" height="3" fill={INK} />
              </g>
            )}
            {k === "phone" && (
              <g>
                <rect x={p.x - 16} y={p.y - 74} width="32" height="74" rx="4" fill="#c0392b" />
                <rect x={p.x - 11} y={p.y - 66} width="22" height="34" rx="2" fill={INK} />
                <rect x={p.x - 8} y={p.y - 26} width="16" height="6" rx="2" fill="#e8e9ea" />
              </g>
            )}
            {k === "cafe" && (
              <g>
                <rect x={p.x - 28} y={p.y - 26} width="56" height="5" rx="2" fill="#7a5230" />
                <rect x={p.x - 2} y={p.y - 21} width="4" height="21" fill="#7a5230" />
                <rect x={p.x - 14} y={p.y - 44} width="28" height="18" rx="2" fill="#3a3733" />
                <rect x={p.x - 11} y={p.y - 42} width="22" height="13" rx="1" fill="#243b6b" />
              </g>
            )}
            {k === "atm" && (
              <g>
                <rect x={p.x - 20} y={p.y - 66} width="40" height="66" rx="5" fill="#243b6b" />
                <rect x={p.x - 14} y={p.y - 58} width="28" height="22" rx="2" fill={INK} />
                <rect x={p.x - 10} y={p.y - 28} width="20" height="5" rx="2" fill="#e8e9ea" />
                <circle cx={p.x} cy={p.y - 47} r="4" fill="#e8c25a" />
              </g>
            )}
            <Label x={p.x} y={p.y + 22} text={p.label} sub={p.sub} />
          </g>
        );
      })}

      {/* tool stations: these are Tatum calls */}
      {(Object.keys(STATIONS) as (keyof typeof STATIONS)[]).map((k) => {
        const p = STATIONS[k];
        return (
          <g key={k} className="station" tabIndex={0} role="button" aria-label={`${p.label}: ${p.tatum}`} onClick={(e) => { e.stopPropagation(); onStation(k); }} onKeyDown={(e) => e.key === "Enter" && onStation(k)}>
            <rect x={p.x - 36} y={p.y - 56} width="72" height="86" fill="transparent" />
            <rect x={p.x - 24} y={p.y - 46} width="48" height="46" rx="6" fill={PANEL} stroke="#3aa57a" strokeWidth="1.5" />
            <rect x={p.x - 17} y={p.y - 39} width="34" height="22" rx="2" fill={INK} />
            <path d={`M${p.x - 12} ${p.y - 28} h24 M${p.x - 12} ${p.y - 23} h16`} stroke="#7cf0b8" strokeWidth="1.5" />
            <rect x={p.x - 6} y={p.y - 12} width="12" height="5" rx="2" fill="#3a3733" />
            <Label x={p.x} y={p.y + 22} text={p.label} sub={p.tatum} />
          </g>
        );
      })}

      {/* Guardian kiosk */}
      <g className="station" tabIndex={0} role="button" aria-label="Guardian kiosk" onClick={(e) => { e.stopPropagation(); onKiosk(); }} onKeyDown={(e) => e.key === "Enter" && onKiosk()}>
        <rect x={GUARDIAN_KIOSK.x - 36} y={GUARDIAN_KIOSK.y - 56} width="72" height="86" fill="transparent" />
        <rect x={GUARDIAN_KIOSK.x - 24} y={GUARDIAN_KIOSK.y - 46} width="48" height="46" rx="6" fill="#16372a" stroke="#7cf0b8" strokeWidth="1.5" />
        <path d={`M${GUARDIAN_KIOSK.x} ${GUARDIAN_KIOSK.y - 38} l12 5 v10 q0 10 -12 15 q-12 -5 -12 -15 v-10 z`} fill="#7cf0b8" />
        <Label x={GUARDIAN_KIOSK.x} y={GUARDIAN_KIOSK.y + 22} text="Guardian" sub="real-world checks" />
      </g>
    </g>
  );
}
