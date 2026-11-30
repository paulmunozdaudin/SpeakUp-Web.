"""
Music and sound effects for the three "dato" shorts (src/dato), built with
the same synth as the promo (make-promo-audio.py):

    python3 scripts/make-dato-audio.py

Writes public/dato/<kind>-music.wav and <kind>-sfx.wav. The cue times mirror
src/dato/scripts.ts.
"""
import importlib.util
import os

import numpy as np

here = os.path.dirname(__file__)
spec = importlib.util.spec_from_file_location("promo_audio", os.path.join(here, "make-promo-audio.py"))
synth = importlib.util.module_from_spec(spec)
spec.loader.exec_module(synth)

# kind → (total seconds, start of the call to action, the moments something
# pops on screen, the moments the scene changes)
SHORTS = {
    "ritmo": (18.5, 15.2, [2.6, 8.1, 10.4], [2.5, 7.5, 9.7, 12.6]),
    "muletillas": (18.5, 15.2, [2.8, 5.4, 7.8, 10.4, 13.2], [2.7]),
    "niveles": (18.5, 15.4, [4.7, 5.8, 6.8, 7.9, 8.9, 10.2, 11.3], [2.8, 13.0]),
}

for kind, (total, cta, pops, swooshes) in SHORTS.items():
    # The beat is there from the first question and leaves on the CTA.
    synth.configure(dict(total=total, reveal=0.0, cta=cta, tail=cta))
    out = os.path.join(here, "..", "public", "dato")
    os.makedirs(out, exist_ok=True)
    synth.write(os.path.join(out, f"{kind}-music.wav"), synth.make_music(), peak=0.8)

    sfx = np.zeros((synth.N, 2))
    synth.place(sfx, synth.impact(), 0.0, 0.6)
    for k, at in enumerate(pops):
        synth.place(sfx, synth.pop(72 + 2 * k), at, 0.6, pan=(-0.3, 0.3)[k % 2])
    for at in swooshes:
        synth.place(sfx, synth.whoosh(0.35, 1.2), at - 0.15, 0.45)
    synth.place(sfx, synth.riser(0.5), cta - 0.5, 0.6)
    synth.place(sfx, synth.impact(), cta, 0.8)
    synth.place(sfx, synth.chime((69, 76, 81, 88)), cta + 0.2, 0.55)
    synth.place(sfx, synth.pop(81), cta + 0.95, 0.5)
    synth.write(os.path.join(out, f"{kind}-sfx.wav"), sfx, peak=0.7)
