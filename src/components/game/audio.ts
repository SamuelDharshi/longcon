/**
 * Small sound effects, synthesised with WebAudio so there are no files and no licences to track.
 * Muted state is remembered. Nothing plays before the first click, as browsers require.
 */
let ctx: AudioContext | null = null;
let muted = typeof window !== "undefined" && localStorage.getItem("longcon:muted") === "1";

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  localStorage.setItem("longcon:muted", v ? "1" : "0");
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.06) {
  if (muted) return;
  ctx ??= new AudioContext();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.05);
}

export const sfx = {
  card: () => tone(520, 0, 0.09, "triangle"),
  click: () => tone(380, 0, 0.05, "square", 0.03),
  knock: () => (tone(160, 0, 0.08, "square", 0.08), tone(160, 0.14, 0.08, "square", 0.08)),
  check: () => (tone(660, 0, 0.1), tone(880, 0.1, 0.14)),
  caught: () => (tone(523, 0, 0.12), tone(659, 0.12, 0.12), tone(784, 0.24, 0.22)),
  fooled: () => (tone(300, 0, 0.18, "sawtooth", 0.05), tone(220, 0.18, 0.3, "sawtooth", 0.05)),
  coin: () => (tone(988, 0, 0.07, "square", 0.04), tone(1318, 0.07, 0.18, "square", 0.04)),
  laugh: () => [0, 0.12, 0.24].forEach((t, i) => tone(300 - i * 30, t, 0.09, "sawtooth", 0.04)),
};
