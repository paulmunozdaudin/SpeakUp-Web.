"""
Sounds for the little character that opens the "Eloq analiza a…" videos
(src/analiza), built with the same synth as the promo (make-promo-audio.py):

    python3 scripts/make-analiza-audio.py

Writes public/sfx/analiza-intro.wav: soft pops as the character and its
bubble appear, a chime on the name and a whoosh as it leaves. It plays under
the speech, so it is kept quiet. The times mirror the Intro in
src/analiza/Analiza.tsx at its default length of 3.2 s.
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
