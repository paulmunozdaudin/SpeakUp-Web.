/**
 * Runs a transcribed clip through Eloq's own analysis engine (the one in
 * src/services — the same code the app scores a practice with when no AI
 * key is set) and writes the props the "Analiza" video needs.
 *
 *   npx tsx video/scripts/analyze.ts <transcript.json> <props.json> \
 *     --clip analiza/<file>.mp4 --speaker "Nombre" [--title "…"] \
 *     [--clip-height 700 --clip-position "50% 15%"]   (square or vertical clips)
 *     [--piece interview]   (says "la entrevista de…" instead of "el discurso de…")
 *     [--ui es]   (labels in Spanish for a clip in another language)
 *
 * Run it from the repository root (it imports the app's code through "@/").
 * Nothing here is made up: every figure is measured from the transcript
 * and the audio of the clip.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HeuristicAnalysisProvider } from "@/services/ai/heuristic-provider";
import { FILLERS, HESITATION_ONLY, NOT_AFTER } from "@/services/analysis/engine";
import { es, fr, en } from "@/lib/i18n/translations";
import { scoreLabelKey } from "@/utils/score";
import type { MetricKey, SpeechLanguage } from "@/types";

interface Word { w: string; from: number; to: number }
interface Transcript {
  language: SpeechLanguage;
  duration: number;
  transcript: string;
  words: Word[];
  pauses: { at: number; seconds: number }[];
}

/** Same threshold as the app's microphone monitor (use-speech-recorder). */
const LONG_PAUSE_SECONDS = 2.2;
/** The skills the app shows as bars. */
const SKILLS: MetricKey[] = ["clarity", "structure", "pace", "fluency", "confidence", "fillerUsage"];
const DICTS = { es, fr, en };

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

/** How loud the clip's voice is over time: 0–1, twenty values a second,
 *  measured from its audio with ffmpeg. The video draws it as bars. */
function voiceLevels(clip: string): number[] | undefined {
  const file = join(dirname(fileURLToPath(import.meta.url)), "..", "public", clip);
  if (!clip || !existsSync(file)) return undefined;
  const RATE = 8000;
  const WINDOW = RATE / 20;
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"], { maxBuffer: 1 << 28 });
  const decibels: number[] = [];
  for (let start = 0; start + WINDOW * 2 <= pcm.length; start += WINDOW * 2) {
    let sum = 0;
    for (let i = 0; i < WINDOW; i++) sum += (pcm.readInt16LE(start + i * 2) / 32768) ** 2;
    decibels.push(10 * Math.log10(sum / WINDOW + 1e-10));
  }
  // From the clip's quietest moments up to its loudest, so the bars move
  // even when there is a crowd or music under the voice.
  const sorted = [...decibels].sort((a, b) => a - b);
  const floor = Math.max(sorted[Math.floor(sorted.length * 0.05)], sorted[sorted.length - 1] - 40);
  const range = Math.max(6, sorted[sorted.length - 1] - floor);
  return decibels.map((value) => Math.round(Math.min(1, Math.max(0, (value - floor) / range)) * 100) / 100);
}

const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\s]/gu, "");

/** Marks which words of the clip are filler words, with the engine's list. */
function markFillers(words: Word[], language: SpeechLanguage): boolean[] {
  const flat = words.map((word) => bare(word.w));
  const marked = words.map(() => false);
  // Longest phrases first, so "o sea" wins over a lone "o".
  const phrases = [...FILLERS[language]].sort((a, b) => b.split(" ").length - a.split(" ").length);
  for (const phrase of phrases) {
    const parts = phrase.split(" ");
    for (let i = 0; i + parts.length <= flat.length; i++) {
      if (marked.slice(i, i + parts.length).some(Boolean)) continue;
      // "well" is not a filler in "as well", as in the engine.
      if (i > 0 && NOT_AFTER[language][phrase]?.includes(flat[i - 1])) continue;
      // "este" is a filler only when hesitated on ("este…"), as in the engine.
      if (HESITATION_ONLY[language].includes(phrase) && !/[,.;:!?…]$/.test(words[i].w) && i + 1 < words.length) continue;
      if (parts.every((part, offset) => flat[i + offset] === part)) {
        for (let offset = 0; offset < parts.length; offset++) marked[i + offset] = true;
      }
    }
  }
  return marked;
}

async function main() {
  const [source, dest] = process.argv.slice(2);
  const input = JSON.parse(readFileSync(source, "utf8")) as Transcript;
  // The labels follow the video's language, which --ui can set apart from the clip's.
  const ui = (arg("ui") as SpeechLanguage | undefined) ?? input.language;
  const d = DICTS[ui];

  const analysis = await new HeuristicAnalysisProvider().analyze({
    transcript: input.transcript,
    title: arg("title") ?? arg("speaker") ?? "",
    topic: arg("title") ?? "",
    mode: "presentation",
    language: input.language,
    durationSeconds: input.duration,
    targetDurationMinutes: Math.max(1, Math.round(input.duration / 60)),
    analysisMode: "voice",
  });

  const fillers = markFillers(input.words, input.language);
  const levels = voiceLevels(arg("clip") ?? "");
  const longPauses = input.pauses.filter((pause) => pause.seconds >= LONG_PAUSE_SECONDS);
  const ranked = (Object.keys(analysis.metrics) as MetricKey[])
    .map((key) => ({ label: d.metrics[key], score: analysis.metrics[key].score }))
    .sort((a, b) => b.score - a.score);

  const props = {
    clip: arg("clip") ?? "",
    speaker: arg("speaker") ?? "",
    language: input.language,
    ...(arg("ui") ? { ui } : {}),
    duration: input.duration,
    ...(arg("piece") ? { piece: arg("piece") } : {}),
    ...(arg("clip-height") ? { clipHeight: Number(arg("clip-height")) } : {}),
    ...(arg("clip-position") ? { clipPosition: arg("clip-position") } : {}),
    words: input.words.map((word, index) => ({ ...word, filler: fillers[index] })),
    longPauses: longPauses.map((pause) => pause.at),
    pauses: input.pauses,
    ...(levels ? { levels } : {}),
    result: {
      score: Math.round(analysis.overallScore),
      label: d.scoreLabels[scoreLabelKey(analysis.overallScore)],
      wordsPerMinute: analysis.wordsPerMinute,
      paceVerdict: analysis.paceVerdict,
      fillerTotal: analysis.fillerWords.total,
      fillerPerMinute: analysis.fillerWords.perMinute,
      fillerTop: analysis.fillerWords.top,
      best: ranked[0].label,
      worst: ranked[ranked.length - 1].label,
      skills: SKILLS.map((key) => ({ label: d.metrics[key], score: analysis.metrics[key].score })),
    },
  };
  writeFileSync(dest, JSON.stringify(props, null, 1));
  const r = props.result;
  console.log(
    `${props.speaker}: ${r.score}/100 (${r.label}) · ${r.wordsPerMinute} wpm (${r.paceVerdict}) · ` +
      `${r.fillerTotal} fillers (${fillers.filter(Boolean).length} marked) · ${longPauses.length} long pauses · ` +
      `best ${r.best} · worst ${r.worst}`,
  );
  console.log(r.skills.map((s) => `${s.label} ${s.score}`).join(" · "));
}

main();
