import type { Channel, Outfit } from "@/lib/engine/presentation";

/** The street is drawn in a 1000 x 600 box and scaled to fit. Every position below is in that box. */
export const W = 1000;
export const H = 600;
export const ROAD_Y = 335;

export type Pt = { x: number; y: number };

export const SPOTS: Record<Channel, Pt & { label: string; sub: string }> = {
  mailbox: { x: 300, y: 300, label: "Mailbox", sub: "email" },
  phone: { x: 420, y: 300, label: "Phone booth", sub: "calls and texts" },
  cafe: { x: 540, y: 300, label: "Laptop café", sub: "DMs" },
  atm: { x: 660, y: 300, label: "Crypto ATM", sub: "exchange" },
};

export type StationId = "trace" | "whois" | "screen" | "balance";

export const STATIONS: Record<StationId, Pt & { label: string; tatum: string }> = {
  trace: { x: 150, y: 515, label: "Chain terminal", tatum: "Trace" },
  whois: { x: 330, y: 515, label: "Name registry", tatum: "Whois" },
  screen: { x: 510, y: 515, label: "Scanner kiosk", tatum: "Screen" },
  balance: { x: 690, y: 515, label: "Ledger scale", tatum: "Balance" },
};

export const GUARDIAN_KIOSK: Pt = { x: 880, y: 515 };
export const DOOR: Pt = { x: 850, y: ROAD_Y };
export const MAYA_HOME: Pt = { x: 890, y: 380 };
export const BOARD: Pt = { x: 120, y: 300 };
export const VESPER_START: Pt = { x: 160, y: 250 };
export const ROOFTOP: Pt = { x: 130, y: 120 };

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Walking is slow enough to read, quick enough to stay fun. */
export const SPEED = 230; // box units per second
/** Every 70 units of walking costs one in-game minute. */
export const minutesFor = (units: number) => Math.max(1, Math.round(units / 70));

/** Path from a spot to Maya's door along the road. */
export const roadTo = (from: Pt, to: Pt): Pt[] => [{ x: from.x, y: ROAD_Y }, { x: to.x, y: ROAD_Y }, to];

export const OUTFIT_NAME: Record<Outfit, string> = { headset: "support agent", suit: "investment mentor", hat: "recovery agent", cap: "clerk" };

export const START_MINUTE = 9 * 60;
export const clockText = (minute: number) => {
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri"][Math.min(4, Math.floor((minute - START_MINUTE) / 600))];
  const m = START_MINUTE + ((minute - START_MINUTE) % 600);
  const h = Math.floor(m / 60) % 24;
  return `${day} ${String(h).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
