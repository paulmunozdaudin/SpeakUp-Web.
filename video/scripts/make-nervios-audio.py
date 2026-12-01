"""
Music and sounds for the "Nervios" short (src/nervios), built with the same
synth as the promo (make-promo-audio.py):

    python3 scripts/make-nervios-audio.py

Writes public/nervios/music.wav and sfx.wav. The cue times mirror the T
object in src/nervios/Nervios.tsx. A narration plays over all this, so the
sounds that share a moment with it are kept low and the loud ones (the
trickle, the trombone) sit in its silences.
"""
import importlib.util
import os

import numpy as np

here = os.path.dirname(__file__)
spec = importlib.util.spec_from_file_location("promo_audio", os.path.join(here, "make-promo-audio.py"))
synth = importlib.util.module_from_spec(spec)
spec.loader.exec_module(synth)
SR = synth.SR

T = dict(nervous=2.85, hands=5.2, voice=6.95, blank=9.1, then=10.8, puddle=12.0, this=13.5, okay=16.8, but=20.1, yes=21.85, turn=22.9, practise=25.1, back=27.3, cta=29.2, end=32.4)

# The beat comes in when the story turns, and leaves on the call to action.
synth.configure(dict(total=T["end"], reveal=T["turn"], cta=T["cta"], tail=T["back"]))
out = os.path.join(here, "..", "public", "nervios")
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(23)
time = np.arange(synth.N) / SR


def gate(points):
    """A volume curve through (time, level) points."""
    xs, ys = zip(*points)
    return np.interp(time, xs, ys)


# Music: quiet under the nerves, gone for the accident, back for the ending.
music = synth.make_music()
music *= gate([(0, 0.75), (T["then"] - 0.25, 0.75), (T["then"], 0.0), (T["okay"], 0.0), (T["okay"] + 0.8, 0.4), (T["turn"] - 0.4, 0.4), (T["turn"], 1.0), (T["end"], 1.0)])[:, None]
synth.write(os.path.join(out, "music.wav"), music, peak=0.8)

sfx = np.zeros((synth.N, 2))


def put(sound, at, gain=1.0, pan=0.0):
    synth.place(sfx, sound, at, gain, pan)


def thump(freq=58.0, seconds=0.22):
    t = synth.t_axis(seconds)
    return np.sin(2 * np.pi * np.cumsum(freq + 40 * np.exp(-t / 0.03)) / SR) * np.exp(-t / 0.07)


def heartbeat(at, gain):
    put(thump(60), at, gain)
    put(thump(52, 0.2), at + 0.15, gain * 0.7)


def blip(note, seconds=0.09, wobble=0.0):
    """One syllable of a little voice."""
    t = synth.t_axis(seconds)
    f = synth.midi(note) * (1 + wobble * np.sin(2 * np.pi * 13 * t))
    phase = 2 * np.pi * np.cumsum(f) / SR
    tone = np.sin(phase) + 0.45 * np.sin(2 * phase) + 0.2 * np.sin(3 * phase)
    return tone * np.sin(np.pi * t / seconds) ** 0.7 * 0.5


def trickle(seconds):
    """Water running onto a wooden floor."""
    t = synth.t_axis(seconds)
    hiss = synth.fft_filter(rng.standard_normal(len(t)), low=1800, high=7500)
    # A slow, uneven flow…
    flow = np.interp(t, np.linspace(0, seconds, 40), 0.55 + 0.45 * rng.random(40))
    out = hiss * flow * 0.5
    # …and the drops that make it sound wet.
    for _ in range(int(seconds * 34)):
        at = rng.random() * (seconds - 0.08)
        td = synth.t_axis(0.05)
        f0 = 500 + 1300 * rng.random()
        drop = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 1.6 * td / 0.05)) / SR) * np.exp(-td / 0.014)
        i = int(at * SR)
        out[i : i + len(drop)] += drop * (0.25 + 0.4 * rng.random())
    envelope = np.clip(t / 0.25, 0, 1) * np.clip((seconds - t) / 0.7, 0, 1)
    return out * envelope


def cricket():
    out = np.zeros(int(SR * 0.26))
    for k in range(4):
        t = synth.t_axis(0.034)
        pulse = np.sin(2 * np.pi * 4300 * t) * np.sin(np.pi * t / 0.034) ** 2
        i = int(k * 0.055 * SR)
        out[i : i + len(pulse)] += pulse
    return out * 0.5


def trombone(note, seconds, fall=0.0):
    """One sad "wah"."""
    t = synth.t_axis(seconds)
    f = synth.midi(note) * (1 - fall * (t / seconds) ** 2) * (1 + 0.006 * np.sin(2 * np.pi * 5.5 * t))
    phase = 2 * np.pi * np.cumsum(f) / SR
    tone = sum(np.sin(k * phase) / k for k in range(1, 9))
    # The mute opening and closing.
    wah = 0.35 + 0.65 * np.sin(np.pi * np.clip(t / seconds, 0, 1)) ** 0.6
    dark = synth.fft_filter(tone, high=700)
    bright = synth.fft_filter(tone, high=2200)
    envelope = np.clip(t / 0.04, 0, 1) * np.clip((seconds - t) / 0.12, 0, 1)
    return (dark * (1 - wah) + bright * wah) * envelope * 0.5


def scratch(seconds=0.32):
    """The music being yanked away."""
    t = synth.t_axis(seconds)
    noise = synth.fft_filter(rng.standard_normal(len(t)), low=500, high=5000)
    tone = np.sin(2 * np.pi * np.cumsum(1400 * (1 - 0.85 * t / seconds)) / SR)
    return (noise * 0.5 + tone * 0.5) * np.clip((seconds - t) / seconds, 0, 1) ** 0.6


def applause(seconds):
    out = np.zeros((int(SR * seconds), 2))
    clap = synth.clap()
    for _ in range(int(seconds * 85)):
        at = rng.random() * (seconds - 0.25)
        gain = 0.1 + 0.2 * rng.random()
        pan = rng.uniform(-0.8, 0.8)
        i = int(at * SR)
        piece = clap[: len(out) - i]
        out[i : i + len(piece), 0] += piece * gain * (1 - pan) / 2 * 2
        out[i : i + len(piece), 1] += piece * gain * (1 + pan) / 2 * 2
    t = np.arange(len(out)) / SR
    return out * (np.clip(t / 0.3, 0, 1) * np.clip((seconds - t) / 0.9, 0, 1))[:, None]


# The curtain, and two taps on the microphone.
put(synth.whoosh(0.6, 0.9), 0.0, 0.5)
for at in (0.5, 0.78):
    put(synth.tap(), at, 0.9, pan=0.2)
    put(thump(110, 0.12), at, 0.5, pan=0.2)

# A pop each time a line lands.
for k, at in enumerate((0.25, T["nervous"], T["hands"], T["voice"], T["blank"], T["okay"], T["but"], T["turn"] + 0.1, T["practise"], T["back"] + 0.1)):
    put(synth.pop(72 + (k % 4) * 2), at, 0.26, pan=(-0.25, 0.25)[k % 2])

# His heart, faster and faster — alone once the music stops.
at, gap = T["nervous"] + 0.1, 0.86
while at < T["puddle"] - 0.25:
    heartbeat(at, 0.5 if at < T["then"] + 0.9 else 1.0)
    gap = max(0.3, gap * (0.93 if at < T["then"] else 0.84))
    at += gap

# Hands: drops of sweat.
for k, at in enumerate((T["hands"] + 0.25, T["hands"] + 0.6, T["hands"] + 1.0, T["hands"] + 1.3)):
    put(synth.pop(88 + (3, 0, 5, 2)[k]), at, 0.35, pan=(-0.4, 0.4)[k % 2])
# Voice: "Bu-bu-buenas…", wobbling.
for k, note in enumerate((64, 64, 66, 63)):
    put(blip(note, 0.13 if k < 3 else 0.3, wobble=0.06), T["voice"] + 1.05 + k * 0.2, 0.75, pan=0.1)
# Blank: the cards slip and land.
put(synth.whoosh(0.35, 0.8), T["blank"] + 0.05, 0.35)
for k, at in enumerate((T["blank"] + 0.78, T["blank"] + 0.9, T["blank"] + 1.0)):
    put(synth.tap(), at, 0.45, pan=-0.3 + 0.1 * k)

# "Y entonces…": the music is pulled away.
put(scratch(), T["then"] - 0.05, 0.75)

# It happens. Then a cricket, someone starts filming, and the trombone.
# It is over before the narrator says "pasa esto".
put(trickle(1.85), T["puddle"], 0.85)
for at in np.arange(T["puddle"] + 0.9, T["okay"] - 0.2, 0.74):
    put(cricket(), at, 0.3, pan=-0.6)
for k in range(2):
    t = synth.t_axis(0.07)
    put(np.sin(2 * np.pi * 1320 * t) * np.sin(np.pi * t / 0.07) * 0.5, T["puddle"] + 0.95 + k * 0.12, 0.45, pan=0.5)
at = T["this"] + 1.0
for note, seconds, fall in ((58, 0.36, 0.0), (57, 0.36, 0.0), (56, 0.36, 0.0), (55, 1.0, 0.07)):
    put(trombone(note, seconds, fall), at, 0.85)
    at += seconds + 0.02

# "Pero los nervios… esos sí": the heart again.
for at in (T["but"] + 1.1, T["but"] + 1.42):
    heartbeat(at, 0.75)

# The turn: away from the stage, the beat comes in.
put(synth.riser(0.6), T["turn"] - 0.6, 0.6)
put(synth.impact(), T["turn"], 0.75)
put(synth.whoosh(0.4, 1.2), T["turn"] + 0.3, 0.4)
# He rehearses out loud…
for k in range(9):
    put(blip(60 + (0, 4, 2, 5, 4, 7, 5, 4, 0)[k], 0.1), T["turn"] + 1.0 + k * 0.125, 0.14, pan=-0.3)
# …and his score goes up.
TICKS = 16
for k in range(TICKS):
    eased = 1 - (1 - k / (TICKS - 1)) ** 2
    put(synth.pop(66 + round(eased * 18)), T["practise"] + 0.3 + (k / TICKS) ** 0.8 * 1.2, 0.26 + 0.2 * k / TICKS, pan=0.3)
put(synth.chime((72, 76, 79, 84)), T["practise"] + 1.5, 0.65)

# Back on stage: they clap.
put(synth.whoosh(0.4, 1.2), T["back"] - 0.1, 0.4)
clapping = applause(T["cta"] - T["back"] + 0.5)
start = int((T["back"] + 0.2) * SR)
clapping = clapping[: synth.N - start]
sfx[start : start + len(clapping)] += clapping * 0.5

# The call to action.
put(synth.riser(0.5), T["cta"] - 0.5, 0.55)
put(synth.impact(), T["cta"], 0.8)
put(synth.chime((69, 76, 81, 88)), T["cta"] + 0.25, 0.6)
put(synth.pop(81), T["cta"] + 1.3, 0.3)

synth.write(os.path.join(out, "sfx.wav"), sfx, peak=0.72)
