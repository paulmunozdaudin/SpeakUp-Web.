"""
Sounds for the little character that opens the "Eloq analiza a…" videos
(src/analiza), built with the same synth as the promo (make-promo-audio.py):

    python3 scripts/make-analiza-audio.py

Writes public/sfx/analiza-intro.wav: soft pops as the character and its
bubble appear, a chime on the name and a whoosh as it leaves. It plays under
the speech, so it is kept quiet. The times mirror the Intro in
src/analiza/Analiza.tsx at its default length of 3.2 s.

And public/sfx/analiza-result.wav, for the result and the call to action:
the score counting up, landing, the cards and bars coming in, then the
ending. Its times mirror Result (6.5 s) and Cta in the same file.
"""
import importlib.util
import os

import numpy as np

here = os.path.dirname(__file__)
spec = importlib.util.spec_from_file_location("promo_audio", os.path.join(here, "make-promo-audio.py"))
synth = importlib.util.module_from_spec(spec)
spec.loader.exec_module(synth)

TOTAL = 3.2
synth.configure(dict(total=TOTAL + 0.6, reveal=0.0, cta=TOTAL, tail=TOTAL))
out = os.path.join(here, "..", "public", "sfx")
os.makedirs(out, exist_ok=True)

sfx = np.zeros((synth.N, 2))
synth.place(sfx, synth.pop(69), 0.12, 0.6)  # the character lands
synth.place(sfx, synth.pop(76), 0.38, 0.5)  # the bubble opens
synth.place(sfx, synth.chime((76, 81, 88)), 1.75, 0.5)  # the name
synth.place(sfx, synth.pop(84), 1.75, 0.5)
synth.place(sfx, synth.whoosh(0.45, 1.3), TOTAL - 0.4, 0.45)  # the figures come in
synth.write(os.path.join(out, "analiza-intro.wav"), sfx, peak=0.5)

# ── The result and the call to action ──
RESULT = 6.5
synth.configure(dict(total=RESULT + 2.6, reveal=0.0, cta=RESULT, tail=RESULT))
sfx = np.zeros((synth.N, 2))
synth.place(sfx, synth.whoosh(0.4, 1.2), 0.0, 0.5)  # the result slides in
# The score counts up for 1.3 s: ticks that climb and speed up.
COUNT_FROM, COUNT_FOR, TICKS = 0.27, 1.3, 20
for k in range(TICKS):
    eased = 1 - (1 - k / (TICKS - 1)) ** 2  # out-cubic-ish, like the ring
    synth.place(sfx, synth.pop(64 + round(eased * 20)), COUNT_FROM + (k / TICKS) ** 0.8 * COUNT_FOR, 0.28 + 0.2 * k / TICKS, pan=(-0.25, 0.25)[k % 2])
synth.place(sfx, synth.riser(0.9), COUNT_FROM + COUNT_FOR - 0.9, 0.35)
synth.place(sfx, synth.impact(), 1.6, 0.75)  # it lands, with the verdict
synth.place(sfx, synth.chime((72, 76, 79, 84)), 1.62, 0.7)
synth.place(sfx, synth.pop(76), 1.9, 0.55, pan=-0.3)  # the strength card
synth.place(sfx, synth.pop(72), 2.08, 0.55, pan=0.3)  # the one to improve
synth.place(sfx, synth.whoosh(0.3, 1.0), 2.3, 0.3)  # the skills panel
for k in range(6):  # each bar fills
    synth.place(sfx, synth.pop(67 + (0, 2, 4, 7, 9, 12)[k]), 3.0 + k * 0.12, 0.42, pan=-0.2 + k * 0.08)
synth.place(sfx, synth.riser(0.5), RESULT - 0.5, 0.6)
synth.place(sfx, synth.impact(), RESULT, 0.8)  # the call to action
synth.place(sfx, synth.chime((69, 76, 81, 88)), RESULT + 0.2, 0.6)
synth.place(sfx, synth.pop(81), RESULT + 0.95, 0.5)
synth.write(os.path.join(out, "analiza-result.wav"), sfx, peak=0.7)
