/**
 * Improvised talks: between which words the speaker paused. The audio is cut
 * at its long silences and each piece transcribed on its own, as in the
 * readings; here the pieces are matched with the transcript of the take.
 */

import { matchWords, type StopPiece } from "@/lib/reading-stops";
import { placedWords } from "@/lib/said-quotes";

/** A silence this long is a pause; shorter ones are only breathing. */
export const PAUSE_SECONDS = 0.7;
/** Words the two transcriptions may disagree on around a pause. */
const MAX_UNCERTAIN = 1;

/** Whether the speaker stopped at all, wherever it was. */
export const stoppedAtAll = (pieces: StopPiece[], blanks: { durationSeconds: number }[] = []): boolean =>
  blanks.length > 0 || pieces.some((piece) => piece.afterBreak || (piece.silence ?? 0) >= PAUSE_SECONDS);

export interface SpokenPause {
  /** The word after it, among those of placedWords. */
  next: number;
  seconds: number;
}

/** Undefined when they couldn't be measured. A pause whose place isn't sure
 *  is left out. */
export function pausesInText(transcript: string, pieces: StopPiece[] | undefined): SpokenPause[] | undefined {
  if (!pieces) return undefined;
  const words = placedWords(transcript).map(({ word }) => word);
  const spoken = pieces.flatMap((piece, from) => placedWords(piece.text).map(({ word }) => ({ word, from })));
  const at = matchWords(
    words,
    spoken.map(({ word }) => word),
  );
  const found: SpokenPause[] = [];
  let last = -1;
  words.forEach((_, i) => {
    const match = at[i];
    if (match === undefined) return;
    const before = last < 0 ? undefined : spoken[at[last]!].from;
    const now = spoken[match].from;
    if (before !== undefined && now === before + 1 && i - last - 1 <= MAX_UNCERTAIN) {
      const { silence, afterBreak } = pieces[now];
      if (!afterBreak && silence && silence >= PAUSE_SECONDS) found.push({ next: i, seconds: silence });
    }
    last = i;
  });
  return found;
}
