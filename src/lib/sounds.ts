"use client";

/**
 * The two sounds of the first questions, made on the spot (there are no files):
 * the paper of the letter and the chord of Eloq, when the pact is signed. They
 * respect the phone's silent switch and don't stop the music of other apps
 * where the phone lets the page say so (Safari 16.4 on).
 */

const CHORD = [261.63, 392, 523.25, 659.25, 783.99, 1046.5];

/** They can be turned off in the app's settings (on by default). */
const SOUNDS_KEY = "eloq-sounds";

export function soundsEnabled(): boolean {
  try {
    return window.localStorage.getItem(SOUNDS_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundsEnabled(enabled: boolean): void {
  try {
    if (enabled) window.localStorage.removeItem(SOUNDS_KEY);
    else window.localStorage.setItem(SOUNDS_KEY, "off");
  } catch {
    // Storage unavailable: they simply stay on.
  }
}

interface Desk {
  context: AudioContext;
  out: AudioNode;
  noise: AudioBuffer;
}
let desk: Desk | null = null;

/** From a tap: until then, phones don't let a page make a sound. */
export function wakeSounds(): void {
  try {
    if (!desk) {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      const context = new AudioContext();
      const volume = context.createGain();
      volume.gain.value = 0.5;
      const limit = context.createDynamicsCompressor();
      volume.connect(limit).connect(context.destination);
      // A little room around everything.
      const noise = context.createBuffer(1, context.sampleRate * 1.2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const tail = context.createBuffer(1, noise.length, context.sampleRate);
      const ringing = tail.getChannelData(0);
      for (let i = 0; i < ringing.length; i++) ringing[i] = samples[i] * (1 - i / ringing.length) ** 3.5;
      const room = context.createConvolver();
      room.buffer = tail;
      const wet = context.createGain();
      wet.gain.value = 0.22;
      const out = context.createGain();
      out.connect(volume);
      out.connect(room).connect(wet).connect(volume);
      desk = { context, out, noise };
      // Phones put it to sleep on their own (a call, another app): any tap
      // wakes it up again.
      for (const tap of ["touchend", "click"]) window.addEventListener(tap, wakeSounds, { passive: true });
    }
    if (desk.context.state === "running") return;
    // iPhones start for real with something played inside the tap.
    const hush = desk.context.createBufferSource();
    hush.buffer = desk.context.createBuffer(1, 1, desk.context.sampleRate);
    hush.connect(desk.context.destination);
    hush.start();
    void desk.context.resume().catch(() => {});
  } catch {
    // No sound on this phone: nothing depends on it.
  }
}

/** Nothing before they have tapped, nor late, all at once, once they do. */
function ready(): Desk | null {
  if (!soundsEnabled()) return null;
  return desk?.context.state === "running" ? desk : null;
}

/** A level that comes in at once and dies away. */
function fading({ context, out }: Desk, at: number, level: number, seconds: number, rise = 0.005): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + rise + seconds);
  gain.connect(out);
  return gain;
}

function tone(d: Desk, frequency: number, at: number, level: number, seconds: number, rise?: number) {
  const source = d.context.createOscillator();
  source.frequency.value = frequency;
  source.connect(fading(d, at, level, seconds, rise));
  source.start(at);
  source.stop(at + seconds + 0.2);
  return source;
}

/** Wood with something of a bell. */
function note(d: Desk, frequency: number, at = d.context.currentTime, level = 0.32, seconds = 0.9) {
  tone(d, frequency, at, level, seconds);
  tone(d, frequency * 2, at, level * 0.18, seconds * 0.5);
  tone(d, frequency * 4, at, level * 0.12, 0.09);
}

/** Paper that slides: air that gets sharper. */
function rustle(d: Desk, level: number, seconds: number, from: number, to: number) {
  const at = d.context.currentTime;
  const source = d.context.createBufferSource();
  source.buffer = d.noise;
  const band = d.context.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.7;
  band.frequency.setValueAtTime(from, at);
  band.frequency.exponentialRampToValueAtTime(to, at + seconds);
  source.connect(band).connect(fading(d, at, level, seconds * 0.6, seconds * 0.4));
  source.start(at);
  source.stop(at + seconds + 0.1);
}

/** The letter, out of its envelope. */
export function soundPaper(): void {
  const d = ready();
  if (d) rustle(d, 0.5, 0.55, 1400, 4200);
}

function chord(d: Desk, level: number) {
  const at = d.context.currentTime;
  CHORD.forEach((frequency, i) => note(d, frequency, at + i * 0.035, level * (i < 2 ? 1 : 0.8), 2));
}

export function soundChord(): void {
  const d = ready();
  if (d) chord(d, 0.2);
}
