/**
 * Runs a transcribed clip through Eloq's own analysis engine (the one in
 * src/services — the same code the app scores a practice with when no AI
 * key is set) and writes the props the "Analiza" video needs.
 *
 *   npx tsx video/scripts/analyze.ts <transcript.json> <props.json> \
 *     --clip analiza/<file>.mp4 --speaker "Nombre" [--title "…"] \
 *     [--clip-height 700 --clip-position "50% 15%"]   (square or vertical clips)
 *
 * Run it from the repository root (it imports the app's code through "@/").
 * Nothing here is made up: every figure is measured from the transcript
 * and the audio of the clip.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { HeuristicAnalysisProvider } from "@/services/ai/heuristic-provider";
import { FILLERS } from "@/services/analysis/engine";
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
  const d = DICTS[input.language];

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
  const longPauses = input.pauses.filter((pause) => pause.seconds >= LONG_PAUSE_SECONDS);
  const ranked = (Object.keys(analysis.metrics) as MetricKey[])
    .map((key) => ({ label: d.metrics[key], score: analysis.metrics[key].score }))
    .sort((a, b) => b.score - a.score);

  const props = {
    clip: arg("clip") ?? "",
    speaker: arg("speaker") ?? "",
    language: input.language,
    duration: input.duration,
    ...(arg("clip-height") ? { clipHeight: Number(arg("clip-height")) } : {}),
    ...(arg("clip-position") ? { clipPosition: arg("clip-position") } : {}),
    words: input.words.map((word, index) => ({ ...word, filler: fillers[index] })),
    longPauses: longPauses.map((pause) => pause.at),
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
