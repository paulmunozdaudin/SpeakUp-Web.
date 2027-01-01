/**
 * Compresses a take to MP3 away from the screen's thread (see
 * src/lib/take-audio.ts). In: { pcm: ArrayBuffer of 16-bit mono samples,
 * rate }. Out: the MP3, or null when it couldn't.
 */
/* global importScripts, lamejs */
const KBPS = 24;
const BLOCK = 1152;

self.onmessage = (event) => {
  let mp3 = null;
  try {
    importScripts("/lame/lame.min.js");
    const samples = new Int16Array(event.data.pcm);
    const encoder = new lamejs.Mp3Encoder(1, event.data.rate, KBPS);
    const parts = [];
    for (let at = 0; at < samples.length; at += BLOCK) {
      parts.push(encoder.encodeBuffer(samples.subarray(at, at + BLOCK)));
    }
    parts.push(encoder.flush());
    const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let at = 0;
    for (const part of parts) {
      bytes.set(part, at);
      at += part.length;
    }
    mp3 = bytes.buffer;
  } catch {
    // Without the encoder there is no audio to listen to, nothing else.
  }
  self.postMessage(mp3, mp3 ? [mp3] : []);
};
