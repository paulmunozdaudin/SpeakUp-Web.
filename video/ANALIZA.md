# "Eloq analiza a…" videos

A clip of someone speaking, with what Eloq measures appearing live, then
the result as the app shows it and a call to action. 1080×1920, 30 fps;
length = the clip + 9 s.

The video opens straight on the clip — the speech is the hook. Under it, for
the first 3 seconds, a little character says "Analizando con Eloq el discurso
de NAME"; then the live figures take its place: pace, filler words, long
silences, words said, longest pause, share of time speaking, and the six
skills filling up. The bars under the clip are the voice's real loudness.

Every figure is real: the clip is transcribed on this machine and the
transcript goes through the app's own analysis engine
(`src/services/ai/heuristic-provider.ts` — the scoring Eloq uses when no AI
key is set, so the numbers can differ a little from what the live app, which
adds an AI model on top, would show for the same speech).

## Making one

Put the clip in `video/public/analiza/` (it is git-ignored: third-party
footage does not belong in the repository). 20–40 s works best; one person
speaking, as little crowd noise as possible.

```bash
# 1. What is said and when (models: see the header of the script)
python3.13 video/scripts/transcribe.py video/public/analiza/CLIP.mp4 es /tmp/clip.json

# 2. Eloq's analysis → the video's props (run from the repository root)
npx tsx video/scripts/analyze.ts /tmp/clip.json video/props/analiza-CLIP.json \
  --clip analiza/CLIP.mp4 --speaker "Nombre Apellido"

# 3. Render
cd video && npx remotion render src/index.ts Analiza out/eloq-analiza-CLIP.mp4 \
  --props=props/analiza-CLIP.json --codec=h264 --crf=18
```

Read the transcript (`/tmp/clip.json`) before step 2 and fix any word the
recognition got wrong — names above all — in both `transcript` and `words`:
the captions show it and the analysis reads it.

Cheering and applause can be heard as long silences or cut phrases short;
pick a stretch where the speaker is talking.

Optional props, edited by hand in the JSON: `"intro": false` (no character),
`"introSeconds"` (how long it stays), `"introVoice": "analiza/voz.mp3"` (a
recorded voice saying the line — it plays over the speech, so keep it short).
Its sounds come from `python3.13 scripts/make-analiza-audio.py`.

`props/analiza-ejemplo.json` + `public/analiza/ejemplo.mp4` are a placeholder
(one of our own voice-overs over a waveform) so the template can be previewed.
