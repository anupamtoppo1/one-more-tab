/* Tiny synthesised sounds: no audio files, nothing to download. */

let ctx: AudioContext | null = null;
let enabled = false;

export function setSound(on: boolean): void {
  enabled = on;
}

export function isSoundOn(): boolean {
  return enabled;
}

function audio(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

function blip(freq: number, start: number, dur: number, type: OscillatorType, peak: number): void {
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** The little stamp on every open. */
export function click(): void {
  if (!enabled) return;
  blip(300, 0, 0.07, 'square', 0.05);
  blip(520, 0.03, 0.09, 'triangle', 0.035);
}

/** Rare and whale drops only. */
export function chime(): void {
  if (!enabled) return;
  blip(660, 0, 0.12, 'triangle', 0.06);
  blip(990, 0.09, 0.16, 'triangle', 0.055);
  blip(1320, 0.18, 0.22, 'sine', 0.04);
}
