#!/usr/bin/env python3.13
"""
Transcribes a clip on this machine (no API): what is said, when each phrase
starts and ends, and where the silences are.

  python3.13 scripts/transcribe.py <clip.mp4|wav|mp3> <es|en|fr> <out.json>

Whisper (small, multilingual) through sherpa-onnx, with Silero VAD cutting
the audio into phrases. The models are not in the repository; fetch them
once into video/.models/:

  curl -L -o .models/silero_vad.onnx https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx
  curl -L https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-small.tar.bz2 | tar xj -C .models
  # optional, 560 MB, much more accurate on noisy clips:
  curl -L https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-turbo.tar.bz2 | tar xj -C .models

Word times come from Whisper's token timestamps when the model has them;
otherwise each phrase is listened to in growing pieces to see when each
word has been said (to about a third of a second). Phrase times and
silences are measured.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import sherpa_onnx

RATE = 16000
MODELS = Path(__file__).resolve().parent.parent / ".models"
# The bigger "turbo" model when it has been downloaded (it copes far better
# with crowd noise and two people talking), otherwise "small". ELOQ_WHISPER
# forces one.
SIZE = os.environ.get("ELOQ_WHISPER") or ("turbo" if (MODELS / "sherpa-onnx-whisper-turbo").exists() else "small")
WHISPER = MODELS / f"sherpa-onnx-whisper-{SIZE}"


def load_audio(path: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
        check=True,
        capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32)


def speech_segments(samples: np.ndarray) -> list[tuple[int, np.ndarray]]:
    config = sherpa_onnx.VadModelConfig()
    config.silero_vad.model = str(MODELS / "silero_vad.onnx")
    config.silero_vad.min_silence_duration = 0.25
    config.silero_vad.min_speech_duration = 0.2
    config.silero_vad.max_speech_duration = 10
    config.sample_rate = RATE
    vad = sherpa_onnx.VoiceActivityDetector(config, buffer_size_in_seconds=120)
    window = config.silero_vad.window_size
    out: list[tuple[int, np.ndarray]] = []

    def drain():
        while not vad.empty():
            out.append((vad.front.start, np.array(vad.front.samples, dtype=np.float32)))
            vad.pop()

    for i in range(0, len(samples) - window + 1, window):
        vad.accept_waveform(samples[i : i + window])
        drain()
    vad.flush()
    drain()
    return out


def bare(word: str) -> str:
    return "".join(ch for ch in word.lower() if ch.isalnum())


def refine_word_times(recognizer, samples: np.ndarray, phrase: dict, words: list[dict], step: float = 0.3) -> None:
    """When a phrase has no pause the detector could cut on (a crowd, music),
    spreading its words evenly puts captions out of step. This listens to
    the phrase a little further each time and notes how many of its words
    have been said by then, which places each word to within `step`."""
    targets = [bare(w["w"]) for w in words]
    begin, end = phrase["from"], phrase["to"]
    said_by: list[tuple[float, int]] = []
    t = begin + step
    while t < end + step:
        upto = min(t, end)
        stream = recognizer.create_stream()
        stream.set_option("max_tokens_per_second", "30")
        stream.accept_waveform(RATE, samples[int(begin * RATE) : int(upto * RATE)])
        recognizer.decode_stream(stream)
        heard = [bare(w) for w in stream.result.text.split()]
        # How many of the phrase's words, in order, this prefix already has.
        count = 0
        for word in heard:
            if count < len(targets) and word == targets[count]:
                count += 1
        said_by.append((upto, count))
        t += step
    # A word starts roughly one step before the first prefix that contains it.
    onset = []
    for index in range(len(words)):
        first = next((time for time, count in said_by if count >= index + 1), end)
        onset.append(max(begin, first - step * 1.5))
    for index in range(1, len(onset)):
        onset[index] = max(onset[index], onset[index - 1] + 0.08)
    for index, word in enumerate(words):
        word["from"] = round(min(onset[index], end - 0.05), 2)
        word["to"] = round(min(onset[index + 1], end) if index + 1 < len(words) else end, 2)


def main() -> None:
    src, language, dest = sys.argv[1], sys.argv[2], sys.argv[3]
    samples = load_audio(src)
    recognizer = sherpa_onnx.OfflineRecognizer.from_whisper(
        encoder=str(WHISPER / f"{SIZE}-encoder.int8.onnx"),
        decoder=str(WHISPER / f"{SIZE}-decoder.int8.onnx"),
        tokens=str(WHISPER / f"{SIZE}-tokens.txt"),
        language=language,
        task="transcribe",
        num_threads=4,
        enable_token_timestamps=True,
    )

    phrases = []
    words = []
    for start, chunk in speech_segments(samples):
        stream = recognizer.create_stream()
        # Fast speakers go well past the default of 6 tokens a second.
        stream.set_option("max_tokens_per_second", "30")
        stream.accept_waveform(RATE, chunk)
        recognizer.decode_stream(stream)
        text = stream.result.text.strip()
        if not text:
            continue
        begin, end = start / RATE, (start + len(chunk)) / RATE
        phrases.append({"from": round(begin, 2), "to": round(end, 2), "text": text})

        tokens, times = list(stream.result.tokens), list(stream.result.timestamps)
        timed = []
        if tokens and len(tokens) == len(times):
            # Whisper marks the start of a word with a leading space.
            for token, at in zip(tokens, times):
                if token.startswith(" ") or not timed:
                    timed.append({"w": token.strip(), "from": begin + at})
                else:
                    timed[-1]["w"] += token
            timed = [w for w in timed if w["w"]]
        if timed and len(timed) == len(text.split()):
            for word, following in zip(timed, timed[1:] + [{"from": end}]):
                words.append({"w": word["w"], "from": round(word["from"], 2), "to": round(max(following["from"], word["from"] + 0.05), 2)})
        else:
            # No usable token times: spread the words by their length…
            parts = text.split()
            weights = [len(t) + 1 for t in parts]
            at = begin
            mine = []
            for token, weight in zip(parts, weights):
                length = (end - begin) * weight / sum(weights)
                mine.append({"w": token, "from": round(at, 2), "to": round(at + length, 2)})
                at += length
            # …and, for anything longer than a breath, place them by listening.
            if end - begin > 2.5:
                refine_word_times(recognizer, samples, phrases[-1], mine)
            words.extend(mine)

    # Silences between phrases, as the app's microphone monitor would see them.
    pauses = [
        {"at": a["to"], "seconds": round(b["from"] - a["to"], 2)}
        for a, b in zip(phrases, phrases[1:])
        if b["from"] - a["to"] >= 0.3
    ]
    result = {
        "language": language,
        "duration": round(len(samples) / RATE, 2),
        "transcript": " ".join(p["text"] for p in phrases),
        "phrases": phrases,
        "words": words,
        "pauses": pauses,
    }
    Path(dest).write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(phrases)} phrases, {len(words)} words, {result['duration']} s -> {dest}")


if __name__ == "__main__":
    main()
