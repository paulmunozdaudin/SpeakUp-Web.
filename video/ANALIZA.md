# "Eloq analiza a…" videos

A clip of someone speaking, with what Eloq measures appearing live
(captions with filler words marked, pace, filler count, long silences),
then the result as the app shows it and a call to action. 1080×1920, 30 fps;
length = the clip + 9 s.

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

`props/analiza-ejemplo.json` + `public/analiza/ejemplo.mp4` are a placeholder
(one of our own voice-overs over a waveform) so the template can be previewed.
