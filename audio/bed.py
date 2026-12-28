"""Original music bed, synthesised here (no samples, no third-party music): bible M6 / sound-design T2.

Minor key, 100-115 bpm, no kick or snare, pads + bass + plucks + mallets, chord every 2 bars, texture change every
3 bars (~7 s) on its own grid, humanised timing so the pulse stays soft. render(dur, seed) -> (stereo float array at
-30 LUFS-I, meta). check(x) repeats the research measurements (centroid, band shares, pulse clarity, width).
CLI:  python audio/bed.py OUT.wav [seconds] [seed]
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dsp import SR, TAU, ns, rng, hp, lp, peq, shelf, colored, smooth_noise, place, pan, st, integrated, dbg, write_wav  # noqa: E402
from instruments import m2f, pad, pluck, vibes, musicbox, glock  # noqa: E402

MINOR = [0, 2, 3, 5, 7, 8, 10]
PROGS = [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 6], [0, 2, 3, 5], [0, 5, 3, 6]]      # degrees of natural minor (0 = i)
TEXTURES = ["arp", "mallet", "both", "sparse"]
G = dict(pad=0.85, pad_hi=0.6, bass=0.30, sub=0.36, pluck=1.4, mallet=1.1, air=0.033)                   # layer gains, tuned against check()


def deg_note(tonic, deg):
    return tonic + MINOR[deg % 7] + 12 * (deg // 7)


def _bass(f, dur, r):
    n = ns(dur + 0.5)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.12)) * np.where(t < dur, 1.0, np.exp(-(t - dur) / 0.18))
    y = np.sin(TAU * f * t + r.uniform(0, TAU)) + 0.35 * np.sin(2 * TAU * f * t) + 0.12 * np.sin(3 * TAU * f * t)
    return y * env


def render(dur, seed=0):
    r = rng(seed)
    tonic = int(r.choice([50, 52, 45, 47]))                  # D, E, A, B minor
    bpm = float(r.uniform(100, 115))
    beat = 60 / bpm
    bar = 4 * beat
    prog = PROGS[int(r.integers(len(PROGS)))]
    order = list(r.permutation(TEXTURES))
    pre = 2 * bar                                            # pre-roll: the bed is already in full swing at t = 0
    total = pre + dur + 2.0
    buf = np.zeros((2, ns(total)))
    mel = 4                                                  # melody position (scale degree above the tonic + 2 octaves)
    c = 0
    while c * 2 * bar < total:
        t0 = c * 2 * bar
        deg = prog[c % len(prog)]
        tones = [deg_note(tonic, deg + k) for k in (0, 2, 4)] + ([deg_note(tonic, deg + 6)] if r.random() < 0.4 else [])
        tones = [n if n < tonic + 12 else n - 12 for n in tones]        # keep the pad voicing inside one octave
        place(buf, pad([m2f(n) for n in tones], 2 * bar, vel=0.5, r=r, att=0.45, rel=1.1, warm=float(r.uniform(1500, 2200))), t0, G["pad"])
        place(buf, pad([m2f(n + 12) for n in tones[:3]], 2 * bar, vel=0.5, r=r, att=0.7, rel=1.3, warm=float(r.uniform(1700, 2300))), t0, G["pad_hi"])
        root = deg_note(tonic, deg) - 12
        place(buf, st(_bass(m2f(root), 2 * bar, r)), t0, G["bass"])
        place(buf, st(_bass(m2f(root - 12 if m2f(root) > 75 else root) , 2 * bar, r)), t0, G["sub"])
        arp = [tones[i % len(tones)] + 12 * (1 + (i // len(tones)) % 2) for i in r.permutation(8)]
        for step in range(16):                               # eighth notes over the 2 bars
            ts = t0 + step * beat / 2 + float(r.normal(0, 0.014))
            tex = order[int((ts - pre) // (3 * bar)) % len(order)] if ts >= pre else order[-1]
            if tex in ("arp", "both") and r.random() < (0.72 if step % 2 == 0 else 0.5):
                y = pluck(m2f(arp[step % 8]), vel=float(r.uniform(0.3, 0.6)), r=r, dur=0.9, bright=float(r.uniform(0.55, 0.9)))
                place(buf, pan(y, float(r.uniform(-0.6, 0.6))), ts, G["pluck"])
            if tex in ("mallet", "both") and step % 2 == 0 and r.random() < 0.6:
                mel = int(np.clip(mel + r.choice([-2, -1, -1, 1, 1, 2]), 0, 9))
                f = m2f(deg_note(tonic, mel) + 24)
                y = vibes(f, vel=float(r.uniform(0.35, 0.6)), r=r, dur=1.4) if r.random() < 0.6 else musicbox(f, vel=float(r.uniform(0.3, 0.5)), r=r, dur=1.2)
                place(buf, pan(y, float(r.uniform(-0.45, 0.45))), ts, G["mallet"])
            if tex == "sparse" and step % 4 == 0 and r.random() < 0.65:
                f = m2f(deg_note(tonic, int(r.choice([0, 2, 4, 7]))) + 36)
                place(buf, pan(glock(f, vel=float(r.uniform(0.25, 0.4)), r=r, dur=1.5), float(r.uniform(-0.5, 0.5))), ts, G["mallet"] * 0.8)
                y = pluck(m2f(tones[int(r.integers(len(tones)))] + 12), vel=0.45, r=r, dur=1.1, bright=0.6)
                place(buf, pan(y, float(r.uniform(-0.5, 0.5))), ts + beat / 2, G["pluck"])
        c += 1
    n = buf.shape[1]
    air = hp(colored(n, r, 1.0), 3500) * (0.6 + 0.4 * smooth_noise(n, r, 0.3))
    air2 = hp(colored(n, r, 1.0), 3500) * (0.6 + 0.4 * smooth_noise(n, r, 0.3))
    buf += np.stack([air, air2]) * G["air"] * np.sqrt(np.mean(buf ** 2)) * 10
    buf = shelf(buf, 5000, -6.0, "high")                     # bible T2: tame the top, un-box the low mids
    buf = peq(buf, 450, -3.0, 1.0)
    buf = hp(buf, 38)
    out = buf[:, ns(pre): ns(pre) + ns(dur)]
    out = out * dbg(-30.0 - integrated(out))
    meta = dict(seed=seed, tonic_midi=tonic, key=["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][tonic % 12] + " minor",
                bpm=round(bpm, 1), progression=prog, texture_order=[str(x) for x in order], texture_every_s=round(3 * bar, 2),
                chord_every_s=round(2 * bar, 2))
    return out, meta


def check(x, sr=SR):
    """The research/breakdown/scripts/sound-design/bed.py numbers for one stereo bed (targets in bible M6)."""
    import librosa
    y = librosa.resample(x.mean(0), orig_sr=sr, target_sr=22050)
    H, P = librosa.effects.hpss(y, margin=2.0)
    oenv = librosa.onset.onset_strength(y=P, sr=22050, hop_length=512, aggregate=np.mean)
    tg = librosa.feature.tempogram(onset_envelope=oenv, sr=22050, hop_length=512, win_length=384)
    bpms = librosa.tempo_frequencies(tg.shape[0], sr=22050, hop_length=512)
    ac = tg.mean(axis=1)
    sel = (bpms > 50) & (bpms < 200)
    pk = int(np.argmax(np.where(sel, ac, 0)))
    S = np.abs(librosa.stft(y, n_fft=4096, hop_length=512)) ** 2
    fr = librosa.fft_frequencies(sr=22050, n_fft=4096)
    tot = S.sum()
    bands = [(20, 80), (80, 250), (250, 1000), (1000, 4000), (4000, 11025)]
    mid, side = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    return dict(centroid_hz_median=round(float(np.median(librosa.feature.spectral_centroid(S=np.sqrt(S), sr=22050)[0]))),
                pulse_clarity=round(float(ac[pk] / (np.median(ac[sel]) + 1e-9)), 2), tempo_bpm=round(float(bpms[pk]), 1),
                percussive_share_pct=round(100 * float(np.sum(P ** 2) / (np.sum(H ** 2) + np.sum(P ** 2) + 1e-12)), 1),
                band_share_db={f"{a}-{b}": round(float(10 * np.log10(S[(fr >= a) & (fr < b)].sum() / tot)), 1) for a, b in bands},
                side_mid_db=round(float(10 * np.log10((side ** 2).sum() / ((mid ** 2).sum() + 1e-12))), 1))


if __name__ == "__main__":
    o, m = render(float(sys.argv[2]) if len(sys.argv) > 2 else 30.0, int(sys.argv[3]) if len(sys.argv) > 3 else 0)
    write_wav(sys.argv[1], o)
    print(m)
    print(check(o))
