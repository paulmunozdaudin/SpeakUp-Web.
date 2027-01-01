"use client";

/**
 * Records the microphone as raw samples through the Web Audio API and turns
 * them into WAV files we build ourselves — instead of relying on the
 * browser's MediaRecorder for the audio we transcribe.
 *
 * Why: MediaRecorder on iPhones is unreliable. iOS 26 shipped regressions
 * where the recorded file comes out truncated or corrupted (only the first
 * part of a take survives), and it can lose the last chunk when stopped
 * mid-timeslice. A WAV built from the samples has no codec or container
 * for anything to go wrong in: what the microphone heard is what is sent.
 *
 * The samples are kept at 16 kHz mono (what speech recognition uses), and
 * a long take is cut into segments of about a minute at quiet moments, so
 * every upload stays far under the server's request size limit.
 */

/** What speech recognition works at; anything above only adds bytes. */
export const PCM_RATE = 16_000;
/** A segment is closed somewhere between these two lengths, at the
 *  quietest moment — never in the middle of a word if it can help it. */
const SEGMENT_MIN_SECONDS = 40;
const SEGMENT_MAX_SECONDS = 58;
/** One analysis frame for voice activity: 30 ms. */
const FRAME = Math.round(PCM_RATE * 0.03);
/** RMS (0–1) above which a frame counts as someone speaking. */
const VOICE_RMS = 0.015;

export interface AudioSegment {
  blob: Blob;
  /** Length of this segment. */
  seconds: number;
  /** How much of it had someone speaking — the server uses it to tell a
   *  transcript that came back incomplete from a short answer. */
  speechSeconds: number;
  /** Where in it (seconds) the speaker had pressed pause. */
  breaks?: number[];
}

/** Runs in the audio thread: forwards each block of samples untouched. */
const WORKLET_SOURCE = `
class EloqCapture extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length) {
      // Mono: the first channel is the microphone.
      this.port.postMessage(input[0].slice(0));
    }
    return true;
  }
}
registerProcessor("eloq-capture", EloqCapture);
`;

/** Turns blocks at the context's rate into 16 kHz samples, averaging
 *  across each output step (which also filters what 16 kHz cannot hold). */
class Resampler {
  private readonly ratio: number;
  private carry: number[] = [];
  private position = 0;

  constructor(inputRate: number) {
    this.ratio = inputRate / PCM_RATE;
  }

  push(block: Float32Array): Float32Array {
    const input = this.carry.length ? Float32Array.from([...this.carry, ...block]) : block;
    const out: number[] = [];
    let pos = this.position;
    while (pos + this.ratio <= input.length) {
      const start = Math.floor(pos);
      const end = Math.min(input.length, Math.floor(pos + this.ratio));
      let sum = 0;
      for (let i = start; i < end; i++) sum += input[i];
      out.push(end > start ? sum / (end - start) : input[start]);
      pos += this.ratio;
    }
    const consumed = Math.floor(pos);
    this.carry = Array.from(input.subarray(consumed));
    this.position = pos - consumed;
    return Float32Array.from(out);
  }
}

function toPcm(samples: Float32Array): Int16Array {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return pcm;
}

export function encodeWav(samples: Int16Array): Blob {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  const bytes = samples.length * 2;
  write(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true); // PCM header size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, PCM_RATE, true);
  view.setUint32(28, PCM_RATE * 2, true); // bytes per second
  view.setUint16(32, 2, true); // bytes per sample frame
  view.setUint16(34, 16, true); // bits per sample
  write(36, "data");
  view.setUint32(40, bytes, true);
  return new Blob([header, samples.buffer as ArrayBuffer], { type: "audio/wav" });
}

export class PcmCapture {
  private readonly ctx: AudioContext;
  private readonly resampler: Resampler;
  private source: MediaStreamAudioSourceNode | null = null;
  private node: AudioNode | null = null;
  private mute: GainNode | null = null;
  /** 16 kHz samples, in blocks as they arrive. */
  private blocks: Float32Array[] = [];
  private total = 0;
  /** Where the last live chunk ended (in 16 kHz samples). */
  private chunkStart = 0;
  /** Where the recording was paused and resumed (in 16 kHz samples). */
  private breaks: number[] = [];
  private recording = false;
  /** The whole take in one WAV, silences included, once finished and if it
   *  was asked for (see finish). Null when there is no sound in it. */
  whole: Blob | null = null;
  /** Level of the latest block (0–1), for the on-screen meter. */
  level = 0;

  private constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.resampler = new Resampler(ctx.sampleRate);
  }

  /** Starts capturing `stream` into `ctx`. Returns null when this browser
   *  cannot capture samples at all (the caller then falls back to
   *  MediaRecorder). */
  static async start(ctx: AudioContext, stream: MediaStream): Promise<PcmCapture | null> {
    const capture = new PcmCapture(ctx);
    try {
      capture.source = ctx.createMediaStreamSource(stream);
      // Keeps the graph pulled by the speakers without making any sound.
      capture.mute = ctx.createGain();
      capture.mute.gain.value = 0;
      capture.mute.connect(ctx.destination);

      let node: AudioNode | null = null;
      if (ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
        try {
          const url = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: "application/javascript" }));
          await ctx.audioWorklet.addModule(url);
          URL.revokeObjectURL(url);
          const worklet = new AudioWorkletNode(ctx, "eloq-capture", {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            channelCount: 1,
            channelCountMode: "explicit",
          });
          worklet.port.onmessage = (event: MessageEvent<Float32Array>) => capture.append(event.data);
          node = worklet;
        } catch {
          node = null;
        }
      }
      if (!node) {
        // Older engines: the (deprecated, but universal) script processor.
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (event) => capture.append(event.inputBuffer.getChannelData(0).slice(0));
        node = processor;
      }
      capture.source.connect(node);
      node.connect(capture.mute);
      capture.node = node;
      capture.recording = true;
      return capture;
    } catch {
      capture.dispose();
      return null;
    }
  }

  private append(block: Float32Array) {
    if (!this.recording || block.length === 0) return;
    let sum = 0;
    for (let i = 0; i < block.length; i++) sum += block[i] * block[i];
    this.level = Math.sqrt(sum / block.length);
    const resampled = this.resampler.push(block);
    if (resampled.length) {
      this.blocks.push(resampled);
      this.total += resampled.length;
    }
  }

  /** Seconds captured so far. */
  get seconds(): number {
    return this.total / PCM_RATE;
  }

  pause() {
    this.recording = false;
    this.level = 0;
  }

  resume() {
    this.breaks.push(this.total);
    this.recording = true;
  }

  /** The audio since the previous call, as a WAV, while recording goes
   *  on — for live reactions. Null when it holds next to no speech. */
  takeChunk(): AudioSegment | null {
    const from = this.chunkStart;
    const to = this.total;
    if (to - from < PCM_RATE) return null;
    this.chunkStart = to;
    const chunk = new Float32Array(to - from);
    let offset = 0;
    let written = 0;
    for (const block of this.blocks) {
      const end = offset + block.length;
      if (end > from) {
        const start = Math.max(0, from - offset);
        const part = block.subarray(start);
        chunk.set(part, written);
        written += part.length;
      }
      offset = end;
    }
    const segment = splitIntoSegments(chunk.subarray(0, written))[0];
    return segment && segment.speechSeconds >= 0.6 ? segment : null;
  }

  /** Stops capturing and returns the take as WAV segments. Only takes up to
   *  `wholeUpTo` seconds also leave it in one piece, in `whole`. */
  finish(wholeUpTo = 0): AudioSegment[] {
    this.recording = false;
    this.dispose();
    const all = new Float32Array(this.total);
    let offset = 0;
    for (const block of this.blocks) {
      all.set(block, offset);
      offset += block.length;
    }
    this.blocks = [];
    const segments = splitIntoSegments(all, this.breaks);
    if (segments.length && this.seconds <= wholeUpTo) {
      try {
        this.whole = encodeWav(toPcm(all));
      } catch {
        // Not enough memory: nothing to listen to, but the text goes on.
      }
    }
    return segments;
  }

  dispose() {
    try {
      this.source?.disconnect();
      this.node?.disconnect();
      this.mute?.disconnect();
      if (this.node instanceof AudioWorkletNode) this.node.port.onmessage = null;
      if (this.node instanceof ScriptProcessorNode) this.node.onaudioprocess = null;
    } catch {
      // Already disconnected.
    }
    this.source = null;
    this.node = null;
    this.mute = null;
  }
}

/** Cuts the take at quiet moments into segments under SEGMENT_MAX_SECONDS,
 *  and drops segments with nobody speaking in them (sending silence only
 *  invites the recogniser to invent words). */
function splitIntoSegments(samples: Float32Array, breaks: number[] = []): AudioSegment[] {
  const frames = Math.floor(samples.length / FRAME);
  const rms = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = f * FRAME; i < (f + 1) * FRAME; i++) sum += samples[i] * samples[i];
    rms[f] = Math.sqrt(sum / FRAME);
  }
  // The level of the take's loudest stretches: quiet voices count as
  // speech relative to it, not only against a fixed threshold.
  const sorted = Array.from(rms).sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.95)] ?? 0;
  const voice = Math.min(VOICE_RMS, Math.max(0.004, loud * 0.12));
  // Digital silence (all but zero): the capture itself failed — send
  // nothing, so the caller falls back to the browser's recording.
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  if (peak < 0.0005) return [];
  // Real sound but nowhere loud enough to count as speech (a very quiet
  // microphone): keep everything rather than throw the take away.
  let anySpeech = false;
  for (let f = 0; f < frames && !anySpeech; f++) if (rms[f] >= voice) anySpeech = true;
  const keepAll = !anySpeech;

  const cuts: number[] = [0];
  const minFrames = Math.round(SEGMENT_MIN_SECONDS / 0.03);
  const maxFrames = Math.round(SEGMENT_MAX_SECONDS / 0.03);
  let start = 0;
  while (frames - start > maxFrames) {
    // The quietest 300 ms between the minimum and the maximum length.
    let best = start + maxFrames;
    let bestLevel = Infinity;
    for (let f = start + minFrames; f <= start + maxFrames - 10; f++) {
      let level = 0;
      for (let k = 0; k < 10; k++) level += rms[f + k];
      if (level < bestLevel) {
        bestLevel = level;
        best = f + 5;
      }
    }
    cuts.push(best);
    start = best;
  }
  cuts.push(frames);

  const segments: AudioSegment[] = [];
  for (let c = 0; c + 1 < cuts.length; c++) {
    const from = cuts[c] * FRAME;
    const to = c + 2 === cuts.length ? samples.length : cuts[c + 1] * FRAME;
    let speechFrames = 0;
    for (let f = cuts[c]; f < cuts[c + 1]; f++) if (rms[f] >= voice) speechFrames++;
    const speechSeconds = Math.round(speechFrames * 0.03 * 10) / 10;
    if (speechSeconds < 0.6 && !keepAll) continue;
    segments.push({
      blob: encodeWav(toPcm(samples.subarray(from, to))),
      seconds: Math.round(((to - from) / PCM_RATE) * 10) / 10,
      speechSeconds,
      breaks: breaks.filter((at) => at >= from && at < to).map((at) => (at - from) / PCM_RATE),
    });
  }
  return segments;
}
