/**
 * Surprise reading: did the reader stop where the text is punctuated?
 *
 * The audio is cut at its real silences (splitAtSilences) and each piece is
 * transcribed on its own, so we know between which words each silence fell
 * (judgeStops). The punctuation of the transcript is never used — the
 * recogniser makes it up. When in doubt, the stop counts as made.
 *
 * No imports: the browser, the server and the test script all use it.
 */

/** A silence this long between two words is a stop. */
const MIN_SILENCE_SECONDS = 0.15;
/** Sound shorter than this inside a silence (a click) doesn't break it. */
const MAX_BLIP_SECONDS = 0.05;
/** A piece with less sound than this holds no word: not transcribed. */
const MIN_PIECE_SPEECH_SECONDS = 0.12;
const FRAME_SECONDS = 0.01;
/** Voice below this level (RMS, 0–1) is too quiet to tell from silence. */
const MIN_VOICE_RMS = 0.008;
/** The voice has to be this many times louder than the background. */
const MIN_VOICE_TO_NOISE = 8;
/* The long pauses are where to hear whether something else is filling the
 * silences (another voice, a TV, an echo): short ones would then be missed
 * and boxed as skipped. All levels are relative to the voice. */
const LONG_PAUSE_SECONDS = 0.26;
const LONG_PAUSE_LEVEL = 0.3;
/** Another voice: this share of those pauses has sound at this level… */
const BACKGROUND_LEVEL = 0.09;
const MAX_BACKGROUND_SHARE = 0.12;
/** …and echo: the voice takes longer than this to die away to this one. */
const ECHO_LEVEL = 0.03;
const MAX_ECHO_SECONDS = 0.09;

export interface SilencePiece {
  /** Sample range in the audio given. */
  from: number;
  to: number;
  speechSeconds: number;
  /** The speaker pressed pause just before it. */
  afterBreak: boolean;
  /** Seconds of silence just before it. */
  silence: number;
}

/** One transcribed piece, as sent to /api/analyze. */
export interface StopPiece {
  text: string;
  afterBreak?: boolean;
  /** Seconds of silence just before it; only in the talks. */
  silence?: number;
}

export interface ReadingStops {
  /** False: the silences couldn't be measured (noise, no audio…). */
  measured: boolean;
  /** Punctuation marks that could be judged. */
  expected: number;
  /** The ones read straight through: indices into the text's words. */
  skipped: number[];
  /** All the marks between words, judged or not, and how many marks (the
   *  final one too) were left because a word beside them wasn't read. */
  marks?: number;
  unread?: number;
}

/** Whether the long pauses are not quiet enough to trust the short ones. */
function pausesAreFilled(rms: Float64Array, voice: number, noise: number): boolean {
  const background = Math.max(noise * 3, voice * BACKGROUND_LEVEL);
  const faded = Math.max(noise * 2, voice * ECHO_LEVEL);
  const long = Math.round(LONG_PAUSE_SECONDS / FRAME_SECONDS);
  let heard = 0;
  let total = 0;
  const fades: number[] = [];
  for (let f = 0; f < rms.length; f++) {
    if (rms[f] >= voice * LONG_PAUSE_LEVEL) continue;
    let end = f + 1;
    while (end < rms.length && rms[end] < voice * LONG_PAUSE_LEVEL) end++;
    if (f > 0 && end < rms.length && end - f >= long) {
      // Without its edges, where the words die away and start.
      for (let k = f + 3; k < end - 2; k++, total++) if (rms[k] >= background) heard++;
      let k = f;
      while (k < end && rms[k] >= faded) k++;
      fades.push(k - f);
    }
    f = end;
  }
  if (!total) return false;
  fades.sort((a, b) => a - b);
  const fade = fades[Math.floor(fades.length / 2)] * FRAME_SECONDS;
  return heard / total > MAX_BACKGROUND_SHARE || fade > MAX_ECHO_SECONDS + 1e-9;
}

/**
 * Cuts a take at the middle of each silence (and where pause was pressed).
 * Null when silences can't be told apart from the rest: too much noise,
 * another voice or echo behind, or too quiet. `breaks` are sample positions where the recording was paused.
 * Silences shorter than `minSilence` seconds are left inside their piece.
 */
export function splitAtSilences(samples: Int16Array, rate: number, breaks: number[] = [], minSilence = MIN_SILENCE_SECONDS): SilencePiece[] | null {
  const size = Math.round(rate * FRAME_SECONDS);
  const count = Math.floor(samples.length / size);
  if (count < 100) return null;
  const rms = new Float64Array(count);
  for (let f = 0; f < count; f++) {
    let sum = 0;
    for (let i = f * size; i < (f + 1) * size; i++) sum += (samples[i] / 32768) ** 2;
    rms[f] = Math.sqrt(sum / size);
  }
  // The background is what the quietest moments sound like (even reading
  // without stopping, "p", "t" and "k" leave tiny gaps), the voice what the
  // loudest do.
  const sorted = Float64Array.from(rms).sort();
  const noise = Math.max(sorted[Math.floor(count * 0.05)], 0.0001);
  const voice = sorted[Math.floor(count * 0.9)];
  if (voice < MIN_VOICE_RMS || voice / noise < MIN_VOICE_TO_NOISE) return null;
  if (pausesAreFilled(rms, voice, noise)) return null;
  const threshold = Math.min(voice * 0.25, Math.max(noise * 3, voice * 0.06));

  // Runs of quiet frames, joined across clicks.
  const quiet: [number, number][] = [];
  const blip = Math.round(MAX_BLIP_SECONDS / FRAME_SECONDS);
  for (let f = 0; f < count; f++) {
    if (rms[f] >= threshold) continue;
    let end = f + 1;
    while (end < count && rms[end] < threshold) end++;
    const last = quiet[quiet.length - 1];
    if (last && f - last[1] <= blip) last[1] = end;
    else quiet.push([f, end]);
    f = end;
  }

  const cuts = [
    ...quiet
      // Silence before the first word or after the last is not a stop.
      .filter(([a, b]) => a > 0 && b < count && (b - a) * FRAME_SECONDS >= minSilence - 1e-9)
      .map(([a, b]) => ({ at: Math.round((a + b) / 2) * size, pressed: false, silence: (b - a) * FRAME_SECONDS })),
    ...breaks.filter((at) => at > 0 && at < samples.length).map((at) => ({ at, pressed: true, silence: 0 })),
  ].sort((a, b) => a.at - b.at);

  const pieces: SilencePiece[] = [];
  let from = 0;
  let afterBreak = false;
  let silence = 0;
  for (const cut of [...cuts, { at: samples.length, pressed: false, silence: 0 }]) {
    let sound = 0;
    for (let f = Math.floor(from / size); f < Math.min(count, Math.floor(cut.at / size)); f++) {
      if (rms[f] >= threshold) sound++;
    }
    const speechSeconds = Math.round(sound * FRAME_SECONDS * 100) / 100;
    if (speechSeconds >= MIN_PIECE_SPEECH_SECONDS) {
      pieces.push({ from, to: cut.at, speechSeconds, afterBreak, silence: Math.round(silence * 100) / 100 });
      afterBreak = false;
      silence = 0;
    }
    afterBreak ||= cut.pressed;
    silence += cut.silence;
    from = cut.at;
  }
  return pieces;
}

/**
 * The highest total a reading can get for its stops. Running through it all
 * is 60 at most: 80 % or more of the marks skipped, and also when only 3 or
 * fewer were made (breathing now and then; never more than half the marks).
 * From there it rises evenly to 100 with every mark respected.
 */
export function stopsCap({ measured, expected, skipped }: ReadingStops): number {
  if (!measured || skipped.length === 0) return 100;
  const runOn = Math.min(Math.max(3, expected * 0.2), expected / 2);
  const made = expected - skipped.length;
  return 60 + (40 * Math.max(0, made - runOn)) / (expected - runOn);
}

/** Text as comparable words: lower case, no accents, no punctuation. */
export function plainWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);
}

/** Word-level LCS: for each source word, the spoken word it matches. */
export function matchWords(source: string[], spoken: string[]): (number | undefined)[] {
  const n = source.length;
  const m = spoken.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        source[i] && source[i] === spoken[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const at = new Array<number | undefined>(n).fill(undefined);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (source[i] && source[i] === spoken[j]) at[i++] = j++;
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return at;
}

/** The figures in the reading texts, which a transcript may write in digits
 *  ("10.000", "30 %", "6 h"). The text has one of these ways to say each. */
const FIGURES: Record<string, string[]> = {
  "2": ["dos", "two", "deux"],
  "3": ["tres", "three", "trois"],
  "6": ["seis", "six"],
  "7": ["siete", "seven", "sept"],
  "9": ["nueve", "nine", "neuf"],
  "10": ["diez", "ten", "dix"],
  "20": ["veinte", "twenty", "vingt"],
  "30": ["treinta", "thirty", "trente"],
  "40": ["cuarenta", "forty", "quarante"],
  "1000": ["mil", "thousand", "mille"],
  "10000": ["diez mil", "ten thousand", "dix mille"],
  "%": ["por ciento", "percent", "pour cent"],
  "€": ["euros"],
  h: ["horas", "hours", "heures"],
};

/** Words of a reading: plainWords, with one kind of apostrophe. */
const readingWords = (text: string) => plainWords(text.replace(/’/g, "'"));

/** A transcript's words, its figures written as the text (`known`) does. */
function spokenWords(text: string, known: Set<string>): string[] {
  const say = (figure: string) =>
    known.has(figure)
      ? figure
      : (FIGURES[figure]?.find((words) => words.split(" ").every((word) => known.has(word))) ?? figure);
  return readingWords(
    text
      .replace(/(\d)[.,\s](?=\d{3}(?!\d))/g, "$1")
      .replace(/(\d):00(?!\d)/g, "$1")
      .replace(/€\s*(\d+)/g, "$1 €")
      .replace(/(\d+)(\s*h(?:00)?(?![\p{L}\p{N}]))?|[%€]/giu, (all: string, digits?: string, hours?: string) =>
        digits ? ` ${say(digits)} ${hours ? say("h") : ""} ` : ` ${say(all)} `,
      ),
  );
}

/**
 * Matches the text's tokens with what was said, in one or more stretches.
 * A token with a hyphen ("last-minute") is several words: it was read when
 * all of them were, however the transcript writes it.
 */
export function matchTokens(tokens: string[], texts: string[]) {
  const parts = tokens.map(readingWords);
  const known = new Set(parts.flat());
  const compounds = new Map(parts.filter((words) => words.length > 1).map((words) => [words.join(""), words]));
  const spoken = texts.flatMap((text, from) =>
    spokenWords(text, known)
      .flatMap((word) => (known.has(word) ? [word] : (compounds.get(word) ?? [word])))
      .map((word) => ({ word, from })),
  );
  const at = matchWords(
    parts.flat(),
    spoken.map(({ word }) => word),
  );
  let next = 0;
  return {
    spoken,
    /** Spoken words that match one of the text's. */
    used: new Set(at),
    /** Per token: whether it is a word at all, and where it was said. */
    tokens: parts.map((words) => {
      const found = at.slice(next, (next += words.length));
      const first = found[0];
      const last = found[found.length - 1];
      return {
        isWord: words.length > 0,
        said: first !== undefined && last !== undefined && !found.includes(undefined) ? { first, last } : undefined,
      };
    }),
  };
}

/** A word ending in . , ; : ? ! (closing quotes may follow). */
const STOP_MARK = /[.,;:?!…]["'»”’)\]\s]*$/;

/** A word with such a mark → what goes before it, the sign, what closes it. */
export function splitStopMark(token: string): { before: string; mark: string; after: string } {
  const [, before = token, mark = "", after = ""] = token.match(/^(.*?)([.,;:?!…])(["'»”’)\]]*)$/) ?? [];
  return { before, mark, after };
}

/**
 * Which punctuation marks were read straight through. `tokens` is the text
 * split on spaces and `read` says which of them were detected at all. A mark
 * is only judged when the words on both sides of it were detected; never
 * after the last word, nor where pause was pressed.
 */
export function judgeStops(tokens: string[], read: boolean[], pieces: StopPiece[] | undefined): ReadingStops {
  const unmeasured: ReadingStops = { measured: false, expected: 0, skipped: [] };
  if (!pieces) return unmeasured;
  const match = matchTokens(
    tokens,
    pieces.map((piece) => piece.text),
  );
  // The tokens that are words (French writes " :" and " ?" on their own).
  const wordAt = match.tokens.flatMap(({ isWord }, i) => (isWord ? [i] : []));

  let expected = 0;
  let marks = 0;
  let unread = 0;
  const skipped: number[] = [];
  for (let k = 0; k + 1 < wordAt.length; k++) {
    const before = wordAt[k];
    const after = wordAt[k + 1];
    let mark = -1;
    for (let i = before; i < after; i++) if (STOP_MARK.test(tokens[i])) mark = i;
    if (mark < 0) continue;
    marks++;
    if (!read[before] || !read[after]) {
      unread++;
      continue;
    }
    const a = match.tokens[before].said;
    const b = match.tokens[after].said;
    if (!a || !b) continue;
    const from = match.spoken[a.last].from;
    const to = match.spoken[b.first].from;
    if (pieces.slice(from + 1, to + 1).some((piece) => piece.afterBreak)) continue;
    expected++;
    if (from === to) skipped.push(mark);
  }
  // The last mark is never judged, but it may have been left unread.
  const end = wordAt[wordAt.length - 1];
  if (end !== undefined && !read[end] && tokens.slice(end).some((token) => STOP_MARK.test(token))) unread++;
  return expected ? { measured: true, expected, skipped, marks, unread } : unmeasured;
}
