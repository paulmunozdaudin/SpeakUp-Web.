"""
Cuts the narration of the "Nervios" short into its phrases, so the video
can place each one where its scene is (and leave the long silence before
the punchline, which a voice read straight through does not):

    python3 scripts/cut-nervios-voice.py

Reads public/nervios/voz/original.mp3, writes 01.wav … 14.wav next to it.
The cut points sit in the silences between phrases; with a new recording,
find them again (ffmpeg's silencedetect) and update CUTS. Where each phrase
goes in the video is VOICE in src/nervios/Nervios.tsx.
"""
import os
import subprocess

here = os.path.dirname(__file__)
folder = os.path.join(here, "..", "public", "nervios", "voz")

# (from, to) in seconds of the original, and what is said.
CUTS = [
    (0.00, 2.40),  # ¿Cuántas veces has ido a hablar en público…
    (2.50, 4.55),  # …y te has puesto muy nervioso?
    (4.72, 6.08),  # Te sudan las manos.
    (6.13, 7.20),  # Te tiembla la voz.
    (7.32, 8.62),  # Te quedas en blanco.
    (8.75, 9.80),  # Y entonces…
    (9.95, 10.95),  # …pasa esto.
    (11.45, 14.65),  # Vale, igual a ti no te ha pasado exactamente esto.
    (14.78, 15.95),  # Pero los nervios…
    (16.02, 16.90),  # …esos sí.
    (17.10, 19.12),  # Los nervios no se quitan solos.
    (19.22, 20.90),  # Se quitan practicando.
    (21.03, 22.75),  # Practica antes con Eloq.
    (22.86, 24.19),  # Que no te pase a ti.
]

for index, (start, end) in enumerate(CUTS, 1):
    length = end - start
    subprocess.run(
        [
            # -ss before -i, so the fades are timed from the start of the cut.
            "ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(length), "-i", os.path.join(folder, "original.mp3"),
            "-af", f"afade=t=in:d=0.02,afade=t=out:st={length - 0.04:.3f}:d=0.04",
            "-ac", "1", "-ar", "44100", os.path.join(folder, f"{index:02d}.wav"),
        ],
        check=True,
    )
    print(f"{index:02d}.wav  {length:.2f} s")
