"""Voice + music bed + SFX -> mastered mix and stems (bible §7, D-039).

  python audio/mix.py VOICE.wav WORDS.json EVENTS.json OUTDIR [--seed N] [--fps 30] [--tail-frames 6]
                                           [--duck 1.0] [--music-trim 3] [--sfx-trim -6] [--bed FILE.wav]

EVENTS.json: [{"frame": 12 | "t": 0.4, "sfx": "thump", "level": -15, "pan": 0.2, "seed": 3}]  (level/pan/seed optional).
  `level` is the hit's final 100 ms peak in LU relative to the voice; default by class (LEVELS). The PEAK of every
  sound lands on the event time. Sound names: audio/sfx.py PALETTE.
Writes mix.wav (48 kHz stereo 24-bit), stem_voice.wav, stem_music.wav, stem_sfx.wav (they sum to the mix before the
master limiter) and mix_report.json.

Levels (tutorial rule kept as the last step, on stems calibrated so the result lands on the measured values):
  voice unchanged (-14.1 LUFS-I from voice.py); music stem -36 LUFS-I then +3 dB; SFX class level then -6 dB.
  Bed: no rides, +2 dB in the first 3 s, runs from sample 0 to the hard end. Duck: 1 dB under speech (cap 1.5).
  Master: sum -> HP 35 Hz -> 4x oversampled look-ahead limiter at -1.5 dBTP -> -14.0 LUFS-I.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
import scipy.signal as ss

HERE = Path(__file__).resolve().parent
for p in (HERE, HERE / "audio"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))
import dsp  # noqa: E402
from dsp import SR, ns, st, dbg, pan, hp, integrated, momentary, lra, true_peak, write_wav  # noqa: E402
from dynamics import limiter  # noqa: E402
import bed as BED  # noqa: E402
import sfx as SFX  # noqa: E402

TARGET_LUFS, CEIL_DBTP = -14.0, -1.5
MUSIC_STEM_LUFS, MUSIC_TRIM, SFX_TRIM = -36.0, 3.0, -6.0
BED_UNDER_VOICE = -21.0                                    # dB, 400 ms windows during speech (M3), tolerance +-2
# class level BEFORE the -6 dB trim, LU re voice (100 ms K-weighted peak): hits land at -15, whips -18, foley -24, rumble -11
LEVELS = dict(hit=-9.0, whip=-12.0, foley=-18.0, rumble=-5.0)
SFX_CAP = -3.0                                             # nothing above voice - 3 LU (M8)
INTRO = (2.0, 3.0, 0.5)                                    # +2 dB for 3 s, 0.5 s ramp back


def load_voice(path):
    import soundfile as sf
    x, sr = sf.read(str(path), dtype="float64", always_2d=True)
    v = x.mean(1)
    if sr != SR:
        g = np.gcd(sr, SR)
        v = ss.resample_poly(v, SR // g, sr // g)
    return v


def load_words(path):
    w = json.loads(Path(path).read_text(encoding="utf-8"))
    if isinstance(w, dict):
        return [dict(word=x["w"].strip(), start=x["s"], end=x["e"]) for s in w["segments"] for x in s["words"]]
    return w


def peak100(x):
    """max K-weighted loudness of 100 ms windows (the bible's SFX level measure)."""
    return float(dsp._blocks(st(x), 0.1, 0.005)[0].max())


def duck_curve(words, n, depth, pre=0.08, post=0.12, att=0.07, rel=0.45, merge=0.3):
    """dB curve: `depth` while the voice speaks (key = word times), smooth attack / release."""
    ctrl = 1000
    nc = int(n / SR * ctrl) + 2
    va = np.zeros(nc)
    spans = []
    for w in words:
        if spans and w["start"] - spans[-1][1] < merge:
            spans[-1][1] = max(spans[-1][1], w["end"])
        else:
            spans.append([w["start"], w["end"]])
    for s, e in spans:
        va[max(0, int((s - pre) * ctrl)): int((e + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env, e = np.zeros(nc), 0.0
    for i in range(nc):
        e += (va[i] - e) * (ka if va[i] > e else kr)
        env[i] = e
    return np.interp(np.arange(n) / SR, np.arange(nc) / ctrl, depth * env)


def bed_under_voice(v, b):
    """measure.py's row: median(bed momentary - voice momentary) over 400 ms windows where the voice is active."""
    mv, mb = momentary(v, hop=0.1), momentary(b, hop=0.1)
    act = mv > max(integrated(v) - 10, -60)
    off = (mb - mv)[act]
    return dict(median=round(float(np.median(off)), 2), p10=round(float(np.percentile(off, 10)), 2), p90=round(float(np.percentile(off, 90)), 2))


def band_share(x, lo, hi):
    f, P = ss.welch(x.mean(0), fs=SR, nperseg=8192)
    return float(10 * np.log10(P[(f >= lo) & (f < hi)].sum() / P.sum()))


def build(voice_wav, words_json, events_json, outdir, seed=0, fps=30.0, tail_frames=6, duck=1.0, music_trim=MUSIC_TRIM,
          sfx_trim=SFX_TRIM, bed_file=None, log=print, target_lufs=TARGET_LUFS):
    outdir = Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    words = load_words(words_json)
    events = json.loads(Path(events_json).read_text(encoding="utf-8")) if events_json else []
    duck = float(np.clip(duck, 0.0, 1.5))
    dur = round((words[-1]["end"] * fps + tail_frames)) / fps            # hard end on a frame, 4-8 f after the last word
    N = ns(dur)
    v1 = load_voice(voice_wav)
    v = np.zeros(N)
    v[: min(N, len(v1))] = v1[:N]
    v = st(v)
    vI = integrated(v)
    log(f"voice {vI:.2f} LUFS-I, duration {dur:.3f} s ({round(dur * fps)} frames)")

    # ---------------- music bed
    if bed_file:
        import soundfile as sf
        x, sr = sf.read(str(bed_file), dtype="float64", always_2d=True)
        x = x.T if x.shape[1] == 2 else np.stack([x[:, 0], x[:, 0]])
        if sr != SR:
            g = np.gcd(sr, SR)
            x = ss.resample_poly(x, SR // g, sr // g, axis=-1)
        reps = int(np.ceil(N / x.shape[1]))
        m_raw = np.tile(x, reps)[:, :N]
        meta = dict(source=str(bed_file))
    else:
        m_raw, meta = BED.render(dur, seed)
        m_raw = m_raw[:, :N]
    m = m_raw * dbg(-duck_curve(words, N, duck))[None, :] if duck else m_raw
    m = m * dbg(MUSIC_STEM_LUFS - integrated(m))                         # calibrated stem ...
    m = m * dbg(music_trim)                                              # ... then the tutorial's +3 dB
    buv = bed_under_voice(v, m)
    # keep the bible's offset under the voice (M3, -21 +-2 dB) without leaving the bed-loudness window (M4, -33.0 +-1.5):
    # on our synthesised bed the two targets sit ~2.7 dB apart, so the nudge is capped at 1.2 dB and both rows stay inside.
    nudge = float(np.clip(BED_UNDER_VOICE - buv["median"], -1.2, 1.2)) if abs(BED_UNDER_VOICE - buv["median"]) > 1.0 else 0.0
    m = m * dbg(nudge)
    t = np.arange(N) / SR
    m = m * dbg(INTRO[0] * np.clip((INTRO[1] + INTRO[2] - t) / INTRO[2], 0, 1))[None, :]

    # ---------------- sfx
    s = np.zeros((2, N))
    cues = []
    for k, ev in enumerate(sorted(events, key=lambda e: e.get("t", e.get("frame", 0) / fps))):
        te = float(ev["t"]) if "t" in ev else ev["frame"] / fps
        name = ev["sfx"]
        y, pk = SFX.make(name, int(ev.get("seed", seed * 1000 + k)))
        cls = SFX.CLASS.get(name, "hit")
        final = float(ev["level"]) if "level" in ev else LEVELS[cls] + sfx_trim
        final = min(final, SFX_CAP)
        y = st(pan(y, float(ev.get("pan", 0.0))))
        y = y * dbg(vI + final - sfx_trim - peak100(y))                  # calibrated at the pre-trim level ...
        y = y * dbg(sfx_trim)                                            # ... then the tutorial's -6 dB
        i0 = ns(te - pk)
        a, b = max(0, i0), min(N, i0 + y.shape[1])
        if b > a:
            s[:, a:b] += y[:, a - i0: b - i0]
        cues.append(dict(t=round(te, 3), frame=round(te * fps, 1), sfx=name, cls=cls, level_lu_re_voice=round(final, 1),
                         start_s=round(i0 / SR, 3), peak_offset_ms=round(pk * 1000)))

    # ---------------- master
    v, m, s = (hp(x, 35) for x in (v, m, s))
    mix0 = v + m + s
    G = target_lufs - integrated(mix0)
    for it in range(6):
        y, g3 = limiter(mix0 * dbg(G), SR, ceil_db=CEIL_DBTP)
        L = integrated(y)
        if abs(L - target_lufs) < 0.02:
            break
        G += target_lufs - L
    fo = ns(0.010)                                                       # anti-click only: the end is a cut, not a fade
    y[:, -fo:] *= np.linspace(1, 0, fo)[None, :]
    gv, gm, gs = v * dbg(G), m * dbg(G), s * dbg(G)
    for name, x in (("mix", y), ("stem_voice", gv), ("stem_music", gm), ("stem_sfx", gs)):
        write_wav(str(outdir / f"{name}.wav"), x)
    grdb = -20 * np.log10(g3)
    hits = [c["level_lu_re_voice"] for c in cues if c["cls"] == "hit"]
    rep = dict(duration_s=dur, frames=round(dur * fps), bed=meta, master_gain_db=round(float(G), 2),
               mix=dict(lufs_i=round(float(integrated(y)), 2), lra_lu=round(float(lra(y)), 2), true_peak_dbtp=round(float(true_peak(y)), 2),
                        sample_p999_dbfs=round(float(20 * np.log10(np.percentile(np.abs(y), 99.9))), 2),
                        share_60_120_db=round(band_share(y, 60, 120), 1), share_20_60_db=round(band_share(y, 20, 60), 1),
                        momentary_first_0_5s=round(float(momentary(y[:, : ns(0.9)], hop=0.1).max()), 1)),
               limiter=dict(max_gr_db=round(float(grdb.max()), 2), pct_over_0_1_db=round(float((grdb > 0.1).mean() * 100), 3)),
               voice_lufs_i=round(float(integrated(gv)), 2), music_lufs_i=round(float(integrated(gm)), 2),
               bed_under_voice_db=bed_under_voice(gv, gm + gs), bed_under_voice_music_only_db=bed_under_voice(gv, gm),
               music_nudge_db=round(nudge, 2), duck_db=duck, music_trim_db=music_trim, sfx_trim_db=sfx_trim,
               sfx=dict(count=len(cues), hits_per_min=round(len(hits) / dur * 60, 1),
                        hit_level_median_lu=round(float(np.median(hits)), 1) if hits else None,
                        max_level_lu=max([c["level_lu_re_voice"] for c in cues], default=None)),
               first_word_s=words[0]["start"], tail_after_last_word_s=round(dur - words[-1]["end"], 3), cues=cues)
    (outdir / "mix_report.json").write_text(json.dumps(rep, indent=1), encoding="utf-8")
    mx = rep["mix"]
    log(f"mix {mx['lufs_i']} LUFS-I, LRA {mx['lra_lu']}, TP {mx['true_peak_dbtp']} dBTP, bed under voice {rep['bed_under_voice_db']['median']} dB, "
        f"{len(cues)} SFX, limiter max GR {rep['limiter']['max_gr_db']} dB")
    return rep


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("voice"); ap.add_argument("words"); ap.add_argument("events"); ap.add_argument("outdir")
    ap.add_argument("--seed", type=int, default=0); ap.add_argument("--fps", type=float, default=30.0)
    ap.add_argument("--tail-frames", type=int, default=6); ap.add_argument("--duck", type=float, default=1.0)
    ap.add_argument("--music-trim", type=float, default=MUSIC_TRIM); ap.add_argument("--sfx-trim", type=float, default=SFX_TRIM)
    ap.add_argument("--target-lufs", type=float, default=TARGET_LUFS, help="master loudness (QA window -14.4..-13.7); -13.8 lifts a voice-set true peak (D-095)")
    ap.add_argument("--bed", help="use this music file instead of the generated bed (must be licence-clean, logged in assets/audio/LICENSES.md)")
    a = ap.parse_args()
    build(a.voice, a.words, a.events, a.outdir, a.seed, a.fps, a.tail_frames, a.duck, a.music_trim, a.sfx_trim, a.bed, target_lufs=a.target_lufs)


if __name__ == "__main__":
    main()
