"""SFX palette, synthesised here (numpy only, original, no samples): sound-design T3/T4 recipes, 48 kHz.

Broadband, noisy, foley-like hits (bible M9: flatness >= 0.25, centroid >= 1.3 kHz; tonal pops used sparingly).
make(name, seed) -> (mono array, peak_s): peak_s is where the sound's loudest 5 ms sits, so mix.py can put the PEAK
on the event frame (start = event time - peak_s). CLASS gives each sound's level class (see mix.py LEVELS).
CLI:  python audio/sfx.py OUTDIR   (writes one wav per sound + prints flatness/centroid)
"""
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dsp import SR, TAU, ns, rng, hp, lp, bp, colored, fades, phase, dbg, write_wav, modal, smooth_noise  # noqa: E402
from sfx_gen import whoosh as _whoosh  # noqa: E402


def _t(dur):
    return np.arange(ns(dur)) / SR


def _ad(t, att, tau):
    """attack (s, linear) then exponential decay tau."""
    return np.minimum(1.0, t / max(att, 1e-5)) * np.exp(-np.maximum(0.0, t - att) / tau)


def thump(r, dur=0.22):
    """soft impact / landing: 90 -> 45 Hz sine glide + a noisy thud body + a small click"""
    t = _t(dur)
    f = 45 + 45 * np.exp(-t / 0.03)
    body = np.sin(phase(f)) * np.exp(-t / 0.06)
    thud = bp(r.standard_normal(len(t)), 150, 2600) * _ad(t, 0.004, r.uniform(0.03, 0.045)) * 0.9
    click = hp(r.standard_normal(len(t)), 2000) * np.exp(-t / 0.002) * dbg(-12)
    return fades(body * 0.8 + thud + click, 0.001, 0.03)


def snap(r, dur=0.18):
    """snap / crack: band-passed white noise, 2 ms attack"""
    t = _t(dur)
    lo = r.uniform(1800, 2600)
    y = bp(r.standard_normal(len(t)), lo, 8000) * _ad(t, 0.002, r.uniform(0.03, 0.05))
    y += bp(r.standard_normal(len(t)), 500, 2500) * _ad(t, 0.002, 0.02) * 0.5
    return fades(y, 0.0005, 0.03)


def hit(r):
    """a harder contact: thump and snap together"""
    a, b = thump(r), snap(r)
    y = np.zeros(max(len(a), len(b)))
    y[: len(a)] += 0.8 * a
    y[: len(b)] += 0.9 * b
    return y


def swish(r, dur=None):
    """short movement swish: pink noise, band centre swept 800 -> 3500 Hz (or down), raised-cosine level"""
    dur = dur or float(r.uniform(0.2, 0.32))
    lo, hi = (800, 3500) if r.random() < 0.6 else (3500, 800)
    return _whoosh(dur, r, peak=dur * 0.45, f_lo=lo, f_hi=hi, width=0.8, tail=dur * 0.22, air=0.12)


def whoosh(r, dur=None):
    """camera whip / fly-through: broadband 600-5000 Hz swell centred on the move"""
    dur = dur or float(r.uniform(0.3, 0.42))
    return _whoosh(dur, r, peak=dur * 0.5, f_lo=600, f_hi=5000, width=1.0, tail=dur * 0.2, air=0.2)


def tick(r, dur=0.2):
    """foley rustle: 3-6 short grains of high-passed noise"""
    t = _t(dur)
    y = np.zeros(len(t))
    for _ in range(int(r.integers(3, 7))):
        t0, g = r.uniform(0, dur - 0.04), r.uniform(0.01, 0.03)
        e = np.where((t >= t0) & (t < t0 + g), np.sin(np.pi * np.clip((t - t0) / g, 0, 1)) ** 2, 0.0)
        y += hp(r.standard_normal(len(t)), 3000) * e * r.uniform(0.5, 1.0)
    return fades(y, 0.001, 0.01)


def pop(r, dur=0.15):
    """small tonal pop (use sparingly: tonal sounds stay <= 15 % of hits)"""
    t = _t(dur)
    f0 = r.uniform(600, 1200)
    y = np.sin(phase(f0 * (1 + 0.3 * np.exp(-t / 0.015)))) * _ad(t, 0.002, 0.05)
    y += hp(r.standard_normal(len(t)), 2500) * np.exp(-t / 0.004) * 0.25
    return fades(y, 0.0005, 0.02)


def glint(r, dur=0.2):
    """sparkle / glint without a pitched ding: fluttering high noise"""
    t = _t(dur)
    y = bp(r.standard_normal(len(t)), 4500, 12000) * _ad(t, 0.004, 0.06) * (0.55 + 0.45 * np.sin(TAU * r.uniform(35, 55) * t) ** 2)
    return fades(y, 0.001, 0.03)


def rumble(r, dur=2.0):
    """payoff rumble: low brown noise swell (plus some 150-500 Hz so small speakers still carry it)"""
    t = _t(dur)
    env = np.minimum(1.0, (t / 0.8) ** 1.5) * np.where(t > dur - 0.5, np.clip((dur - t) / 0.5, 0, 1), 1.0)
    y = lp(colored(len(t), r, 2.0), 150) + 0.35 * bp(colored(len(t), r, 1.0), 150, 500)
    return fades(y * env, 0.01, 0.05)


def land(r):
    """a character or prop landing: thump with a small rustle 20 ms later"""
    a, b = thump(r), tick(r, 0.14)
    y = np.zeros(max(len(a), ns(0.02) + len(b)))
    y[: len(a)] += a
    y[ns(0.02): ns(0.02) + len(b)] += 0.45 * b
    return y


PALETTE = dict(thump=thump, snap=snap, hit=hit, land=land, swish=swish, whoosh=whoosh, tick=tick, pop=pop, glint=glint, rumble=rumble)
CLASS = dict(thump="hit", snap="hit", hit="hit", land="hit", pop="hit", glint="hit", swish="hit", whoosh="whip", tick="foley", rumble="rumble")


# ---------------- story sounds added for short #1 (rubber, air, machines, ambience); all synthesised, none sampled ----------------
def _bump(t, t0, w):
    """raised-cosine bump of width w starting at t0"""
    return np.where((t >= t0) & (t < t0 + w), np.sin(np.pi * np.clip((t - t0) / w, 0, 1)) ** 2, 0.0)


def _jit(r, n, k):
    """random-walk phase noise: turns a pure tone into a narrow noisy band"""
    return np.cumsum(r.standard_normal(n)) / np.sqrt(SR) * k


def squeak(r, dur=None):
    """rubber squeak (a hand or a boot on a balloon): a narrow noisy band that slides up or down, with a stick-slip flutter"""
    dur = dur or float(r.uniform(0.11, 0.17))
    t = _t(dur)
    f0, f1 = (r.uniform(900, 1300), r.uniform(1700, 2400)) if r.random() < 0.65 else (r.uniform(1800, 2300), r.uniform(1000, 1400))
    f = f0 + (f1 - f0) * (t / dur) ** 0.7
    car = np.sin(phase(f) + _jit(r, len(t), 18))
    flut = 0.6 + 0.4 * np.sign(np.sin(TAU * r.uniform(70, 110) * t))
    y = car * flut * _bump(t, 0, dur) + 0.5 * bp(r.standard_normal(len(t)), 1500, 6000) * _bump(t, 0, dur)
    return fades(y, 0.002, 0.02)


def boing(r, dur=0.42):
    """a poke or a knock on an inflated hull: a dull thud, then a wobbling low band that dies away"""
    t = _t(dur)
    wob = 150 + 60 * np.exp(-t / 0.05) + 14 * np.sin(TAU * 11 * t) * np.exp(-t / 0.2)
    y = np.sin(phase(wob)) * _ad(t, 0.003, 0.11) * 0.8
    y += bp(r.standard_normal(len(t)), 250, 3200) * _ad(t, 0.003, 0.035) * 1.1
    y += bp(colored(len(t), r, 1.0), 300, 1800) * _ad(t, 0.01, 0.12) * (0.5 + 0.5 * np.sin(TAU * 11 * t)) * 0.5
    return fades(y, 0.001, 0.05)


def hiss(r, dur=None):
    """air leaving a valve: high noise that starts sharp and thins out"""
    dur = dur or float(r.uniform(0.5, 0.7))
    t = _t(dur)
    y = hp(r.standard_normal(len(t)), 3200) * _ad(t, 0.006, dur * 0.42)
    y += bp(r.standard_normal(len(t)), 1200, 3200) * _ad(t, 0.006, dur * 0.2) * 0.4
    return fades(y, 0.001, 0.08)


def hiss_long(r):
    """the long soft hiss of the last shot (the whole tank letting its air go)"""
    t = _t(1.5)
    y = hp(r.standard_normal(len(t)), 2600) * _ad(t, 0.01, 0.8) * (0.85 + 0.15 * smooth_noise(len(t), r, 6))
    y += bp(r.standard_normal(len(t)), 700, 2600) * _ad(t, 0.01, 0.45) * 0.45
    return fades(y, 0.001, 0.25)


def puff(r, dur=0.34):
    """something inflating at once: a fast rising swell of air that ends in a soft pop"""
    t = _t(dur)
    k = ns(dur * 0.7)
    u = np.clip(t / (dur * 0.7), 0, 1)
    up = u ** 2 * np.where(t < dur * 0.7, 1.0, np.exp(-(t - dur * 0.7) / 0.03))
    y = bp(r.standard_normal(len(t)), 400, 6000) * up * (0.6 + 0.4 * np.sin(phase(500 + 3500 * u)) ** 2)
    tail = t[: len(t) - k]
    y[k:] += bp(r.standard_normal(len(tail)), 200, 2500) * np.exp(-tail / 0.03) * 1.5 + np.sin(TAU * 120 * tail) * np.exp(-tail / 0.04) * 0.8
    return fades(y, 0.004, 0.03)


def chug(r, dur=0.2):
    """one stroke of a small petrol compressor: a low thud with a rattly exhaust burst"""
    t = _t(dur)
    y = np.sin(phase(70 + 40 * np.exp(-t / 0.02))) * np.exp(-t / 0.05) * 0.8
    y += bp(r.standard_normal(len(t)), 300, 4200) * _ad(t, 0.003, 0.04) * (0.6 + 0.4 * np.sign(np.sin(TAU * 95 * t)))
    return fades(y, 0.001, 0.03)


def bell(r, dur=0.5):
    """a bicycle bell, one ting with its double strike (tonal: use once or twice per video)"""
    t = _t(dur)
    y = np.zeros(len(t))
    for t0, g in ((0.0, 1.0), (0.085, 0.75)):
        t2 = np.maximum(0.0, t - t0)
        on = (t >= t0).astype(float)
        for f, a, tau in ((2340, 1.0, 0.16), (3620, 0.5, 0.1), (5210, 0.3, 0.06), (6900, 0.18, 0.04)):
            y += g * a * on * np.sin(TAU * f * (1 + 0.004 * r.standard_normal()) * t2) * np.exp(-t2 / tau)
        y += g * on * hp(r.standard_normal(len(t)), 5000) * np.exp(-t2 / 0.004) * 0.6
    return fades(y, 0.0005, 0.05)


def squeal(r, dur=0.3):
    """a bicycle brake: a tight, harsh high band that drops a little as the wheel stops, over tyre scrub"""
    t = _t(dur)
    car = np.sin(phase(2900 - 700 * (t / dur) ** 1.5) + _jit(r, len(t), 30))
    y = car * _bump(t, 0, dur) ** 0.5 * (0.7 + 0.3 * np.sin(TAU * 47 * t))
    y += bp(r.standard_normal(len(t)), 1500, 7000) * _bump(t, 0, dur) * 0.7
    return fades(y, 0.004, 0.04)


def scratch(r, dur=0.16):
    """a needle dropped on a record"""
    t = _t(dur)
    y = bp(r.standard_normal(len(t)), 1800, 9000) * _ad(t, 0.002, 0.03) * (0.5 + 0.5 * np.sign(np.sin(TAU * 140 * t * (1 + 2 * t))))
    y += np.sin(TAU * 130 * t) * np.exp(-t / 0.02) * 0.5
    return fades(y, 0.0005, 0.03)


def _engines(r, dur, att):
    """recorded tank engines through a horn speaker: rough low-mid noise with an idle throb, band-limited like a horn"""
    t = _t(dur)
    throb = 0.62 + 0.38 * np.sin(TAU * 13.5 * t + 0.6 * np.sin(TAU * 1.7 * t)) ** 2
    y = bp(colored(len(t), r, 1.6), 110, 2400) * throb + 0.45 * bp(colored(len(t), r, 0.6), 600, 3600) * (0.6 + 0.4 * np.sign(np.sin(TAU * 27 * t)))
    env = np.minimum(1.0, t / att) * (1.0 - 0.25 * np.clip((t - att) / 0.25, 0, 1)) * np.where(t > dur - 0.35, np.clip((dur - t) / 0.35, 0, 1) ** 1.5, 1.0)
    return fades(np.tanh(1.6 * y / (np.std(y) + 1e-9)) * env, 0.005, 0.05)


def blast(r):
    """the giant speakers start up: about 2.6 s of engine rumble, loudest at the start"""
    return _engines(r, 2.6, 0.05)


def blast_short(r):
    """a shorter burst of the same engine rumble (about 1.1 s)"""
    return _engines(r, 1.1, 0.04)


def drone(r, dur=2.0):
    """a small propeller plane far overhead: a soft buzzing band that swells and passes"""
    t = _t(dur)
    ph = phase(118 * (1 - 0.05 * (t / dur)))
    buzz = sum(np.sin(k * ph + r.uniform(0, TAU)) / k for k in range(1, 7))
    y = bp(buzz, 90, 1400) * (0.6 + 0.4 * np.sin(TAU * 19 * t) ** 2) + 0.9 * bp(colored(len(t), r, 1.0), 150, 1800)
    return fades(y * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5, 0.02, 0.1)


def crickets(r, dur=2.4):
    """night ambience: two crickets, noisy chirp trains"""
    t = _t(dur)
    y = np.zeros(len(t))
    for fc, rate, g in ((4300, 2.9, 1.0), (5200, 2.2, 0.6)):
        gate = ((t * rate + r.uniform(0, 1)) % 1.0 < 0.34).astype(float) * (np.sin(TAU * 31 * t) > -0.2)
        y += g * np.sin(TAU * fc * t + _jit(r, len(t), 25)) * ndimage.uniform_filter1d(gate, ns(0.004))
    env = np.minimum(1.0, t / 0.02) * (1 - 0.3 * np.clip(t / dur, 0, 1)) * np.where(t > dur - 0.5, np.clip((dur - t) / 0.5, 0, 1), 1.0)
    return fades(y * env + 0.05 * hp(r.standard_normal(len(t)), 6000) * env, 0.005, 0.1)


def morse(r, dur=0.62):
    """a Morse key: four soft, noisy dots and dashes (not a clean beep)"""
    t = _t(dur)
    gate = np.zeros(len(t))
    t0 = 0.0
    for w in (0.05, 0.13, 0.05, 0.05):
        gate += _bump(t, t0, w) ** 0.3
        t0 += w + 0.055
    y = (np.sin(TAU * 760 * t + _jit(r, len(t), 22)) + 0.5 * bp(r.standard_normal(len(t)), 500, 3000)) * gate
    return fades(y + hp(r.standard_normal(len(t)), 2500) * np.exp(-t / 0.003) * 0.8, 0.0005, 0.02)


def lap(r, dur=0.9):
    """water against a wooden hull: two soft low swells with a little splash on top"""
    t = _t(dur)
    y = np.zeros(len(t))
    for t0, w, g in ((0.0, 0.3, 1.0), (0.36, 0.42, 0.7)):
        y += g * bp(colored(len(t), r, 1.0), 250, 2200) * _bump(t, t0, w)
        y += g * 0.35 * hp(r.standard_normal(len(t)), 3500) * _bump(t, t0 + 0.05, w * 0.5)
    return fades(y, 0.005, 0.05)


def knock(r, dur=0.14):
    """wood on wood (an oar on a boat, a pencil on a pad): a short hollow tap"""
    t = _t(dur)
    y = modal(dur, [(310, 1.0, 0.03), (640, 0.6, 0.02), (1180, 0.35, 0.012)], r)[: len(t)]
    y = y + bp(r.standard_normal(len(t)), 700, 5000) * np.exp(-t / 0.006) * 1.2
    return fades(y, 0.0005, 0.02)


def click(r, dur=0.09):
    """a padlock or a latch: two tiny metallic clicks"""
    t = _t(dur)
    y = np.zeros(len(t))
    for t0, g in ((0.0, 0.7), (0.035, 1.0)):
        t2 = np.maximum(0.0, t - t0)
        on = (t >= t0).astype(float)
        y += g * on * (hp(r.standard_normal(len(t)), 2500) * np.exp(-t2 / 0.0035) + 0.35 * np.sin(TAU * 3100 * t2) * np.exp(-t2 / 0.008))
    return fades(y, 0.0003, 0.01)


def slam(r):
    """a heavy wooden lid: a hard low hit, a crack and a short boxy ring"""
    a = thump(r, 0.3)
    t = _t(0.3)[: len(a)]
    y = 1.1 * a + bp(r.standard_normal(len(t)), 900, 7000) * _ad(t, 0.001, 0.02)
    y += bp(colored(len(t), r, 1.0), 180, 700) * _ad(t, 0.004, 0.09) * 0.8
    return fades(y, 0.0005, 0.05)


def flutter(r, dur=0.3):
    """small wings: five quick soft flaps"""
    t = _t(dur)
    y = np.zeros(len(t))
    for k in range(5):
        y += bp(r.standard_normal(len(t)), 500, 4500) * _bump(t, 0.01 + k * 0.052, 0.04) * (1 - 0.12 * k)
    return fades(y, 0.002, 0.02)


def moo(r, dur=0.6):
    """a startled cow, short and rough (a formant-shaped buzz, not a clean note)"""
    t = _t(dur)
    ph = phase(150 + 35 * np.sin(np.pi * np.clip(t / dur, 0, 1)) + 6 * np.sin(TAU * 21 * t))
    src = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 16)) + 0.9 * colored(len(t), r, 1.0)
    y = bp(src, 240, 520) + bp(src, 650, 1250) * 0.9 + bp(src, 2000, 2900) * 0.25
    return fades(y * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.6, 0.02, 0.08)


def flump(r, dur=0.3):
    """cloth or a net landing: a soft, wide, dull rustle"""
    t = _t(dur)
    y = bp(colored(len(t), r, 0.6), 250, 5000) * _ad(t, 0.02, 0.07) + lp(colored(len(t), r, 2.0), 180) * _ad(t, 0.01, 0.06) * 0.8
    return fades(y, 0.003, 0.04)


def step(r, dur=0.1):
    """a boot on grass"""
    t = _t(dur)
    y = bp(r.standard_normal(len(t)), 300, 3800) * _ad(t, 0.004, 0.02) + np.sin(TAU * 85 * t) * np.exp(-t / 0.025) * 0.5
    return fades(y, 0.001, 0.02)


def birds(r, dur=1.4):
    """morning ambience: a few short noisy chirps"""
    t = _t(dur)
    y = np.zeros(len(t))
    for _ in range(int(r.integers(5, 8))):
        t0, w, f0 = r.uniform(0, dur - 0.12), r.uniform(0.04, 0.09), r.uniform(2600, 4600)
        f = f0 * (1 + r.uniform(-0.25, 0.35) * np.clip((t - t0) / w, 0, 1))
        y += np.sin(phase(f) + _jit(r, len(t), 12)) * _bump(t, t0, w) * r.uniform(0.4, 1.0)
    return fades(y, 0.003, 0.03)


def gust(r, dur=1.1):
    """a gust of wind over a field"""
    t = _t(dur)
    y = bp(colored(len(t), r, 1.2), 150, 2600) * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2 * (0.75 + 0.25 * smooth_noise(len(t), r, 5))
    return fades(y, 0.02, 0.1)


PALETTE.update(squeak=squeak, boing=boing, hiss=hiss, hiss_long=hiss_long, puff=puff, chug=chug, bell=bell, squeal=squeal, scratch=scratch,
               blast=blast, blast_short=blast_short, drone=drone, crickets=crickets, morse=morse, lap=lap, knock=knock, click=click,
               slam=slam, flutter=flutter, moo=moo, flump=flump, step=step, birds=birds, gust=gust)
CLASS.update(squeak="foley", boing="hit", hiss="hit", hiss_long="hit", puff="hit", chug="hit", bell="hit", squeal="hit", scratch="hit",
             blast="rumble", blast_short="rumble", drone="foley", crickets="foley", morse="foley", lap="foley", knock="foley", click="hit",
             slam="hit", flutter="foley", moo="hit", flump="hit", step="foley", birds="foley", gust="whip")


# ---- water + lake set (short #6 lake-peigneur, D-146) ----
def splash(r, dur=0.7):
    """something big hitting / bursting out of water: a broadband slap, a bubbly body, falling droplets"""
    t = _t(dur)
    slap = bp(r.standard_normal(len(t)), 300, 6000) * _ad(t, 0.004, 0.05)
    body = bp(colored(len(t), r, 1.0), 200, 3000) * _ad(t, 0.02, 0.18) * 0.8
    drops = np.zeros(len(t))
    for _ in range(int(r.integers(14, 22))):
        t0, f0 = r.uniform(0.08, dur - 0.08), r.uniform(900, 2600)
        drops += np.sin(phase(f0 * (1 + 0.6 * np.clip((t - t0) / 0.02, 0, 1)))) * _bump(t, t0, 0.018) * r.uniform(0.2, 0.5)
    return fades(slap + body + 0.6 * drops, 0.001, 0.08)


def gurgle(r, dur=1.6):
    """a plug pulled / water draining: low swirling noise + rising bubble blips"""
    t = _t(dur)
    swirl = bp(colored(len(t), r, 1.4), 120, 1400) * (0.6 + 0.4 * np.sin(TAU * 3.2 * t + r.uniform(0, 6)))
    bub = np.zeros(len(t))
    for _ in range(int(r.integers(18, 28))):
        t0, f0 = r.uniform(0, dur - 0.06), r.uniform(250, 900)
        bub += np.sin(phase(f0 * (1 + 1.4 * np.clip((t - t0) / 0.04, 0, 1)))) * _bump(t, t0, 0.035) * r.uniform(0.3, 0.8)
    env = np.minimum(1, t / 0.15) * np.exp(-np.maximum(0, t - 0.4) / 0.9)
    return fades((swirl * 0.7 + bub * 0.7) * env, 0.01, 0.15)


def roar(r, dur=2.4):
    """a waterfall / a whirlpool's roar: brown + pink noise, slow swell, low-mid weight"""
    t = _t(dur)
    y = lp(colored(len(t), r, 1.8), 1800) * 0.9 + bp(colored(len(t), r, 1.0), 400, 5000) * 0.35
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.6 * (0.8 + 0.2 * smooth_noise(len(t), r, 4))
    return fades(y * env, 0.05, 0.25)


def klaxon(r, dur=0.9):
    """mine alarm: two-tone square-ish horn, 3 pulses"""
    t = _t(dur)
    f = np.where((t * 6).astype(int) % 2 == 0, 620.0, 830.0)
    tone = np.tanh(3 * np.sin(phase(f)))
    gate = (np.sin(TAU * 3.3 * t) > -0.3).astype(float)
    return fades(bp(tone, 300, 6000) * ndimage.uniform_filter1d(gate, ns(0.01)), 0.005, 0.05)


def quack(r, dur=0.28):
    """a duck's quack: nasal buzzy tone, quick downward bend"""
    t = _t(dur)
    f = r.uniform(380, 460) * (1 + 0.25 * np.exp(-t / 0.05))
    buzz = np.sign(np.sin(phase(f))) * 0.5 + np.sin(phase(2 * f)) * 0.3
    return fades(bp(buzz, 500, 4200) * _ad(t, 0.01, 0.12), 0.003, 0.04)


def creak(r, dur=0.8):
    """wood/steel creak under load: a slow stick-slip of narrow resonant clicks"""
    t = _t(dur)
    y = np.zeros(len(t))
    rate = r.uniform(40, 70)
    k = 0.0
    while k < dur - 0.02:
        y[ns(k): ns(k) + ns(0.004)] += r.uniform(0.5, 1.0)
        k += 1.0 / (rate * (0.7 + 0.6 * k / dur))
    return fades(bp(y + 0.05 * r.standard_normal(len(t)), 600, 3000) * np.sin(np.pi * np.clip(t / dur, 0, 1)), 0.01, 0.08)


def cheer(r, dur=1.4):
    """a small crowd cheering: many short formant 'hey' voices + noise bed"""
    t = _t(dur)
    y = bp(colored(len(t), r, 0.8), 400, 3500) * 0.4
    for _ in range(int(r.integers(8, 13))):
        t0, f0 = r.uniform(0, 0.4), r.uniform(160, 320)
        v = np.sign(np.sin(phase(f0 * (1 + 0.15 * np.sin(TAU * r.uniform(3, 6) * t))))) * _bump(t, t0 + 0.35, 0.5)
        y += bp(v, 600, 2600) * r.uniform(0.3, 0.6)
    return fades(y * np.minimum(1, t / 0.1), 0.01, 0.3)


PALETTE.update(splash=splash, gurgle=gurgle, roar=roar, klaxon=klaxon, quack=quack, creak=creak, cheer=cheer)
CLASS.update(splash="hit", gurgle="foley", roar="rumble", klaxon="hit", quack="hit", creak="foley", cheer="foley")


# ---- blast + beach set (short #7 exploding-whale, D-153) ----
def boom(r, dur=2.2):
    """a big dynamite blast: a crack, a 70 -> 32 Hz body, a long noisy tail of falling sand"""
    t = _t(dur)
    crack = hp(r.standard_normal(len(t)), 1200) * np.exp(-t / 0.012)
    body = np.sin(phase(32 + 38 * np.exp(-t / 0.08))) * np.exp(-t / 0.35)
    burst = bp(colored(len(t), r, 1.4), 60, 3200) * _ad(t, 0.004, 0.22)
    tail = bp(colored(len(t), r, 1.0), 300, 5000) * np.minimum(1, t / 0.2) * np.exp(-np.maximum(0, t - 0.3) / 0.7) * 0.35
    return fades(np.tanh(1.4 * (crack * 0.9 + body * 1.1 + burst * 1.2)) + tail, 0.001, 0.3)


def splat(r, dur=0.42):
    """a wet blob landing: a soft low slap + a squelchy band that closes quickly"""
    t = _t(dur)
    slap = bp(r.standard_normal(len(t)), 180, 3200) * _ad(t, 0.003, 0.03)
    low = np.sin(phase(70 + 60 * np.exp(-t / 0.02))) * np.exp(-t / 0.05) * 0.7
    fc = 2600 * np.exp(-t / 0.06) + 500
    squelch = np.sin(phase(fc)) * bp(colored(len(t), r, 0.8), 300, 4000) * _ad(t, 0.01, 0.09) * 1.4
    return fades(slap + low + squelch, 0.001, 0.05)


def gull(r, dur=0.9):
    """a seagull's cry: three nasal falling 'kyow' calls"""
    t = _t(dur)
    y = np.zeros(len(t))
    for k in range(3):
        t0 = 0.05 + 0.27 * k
        u = np.clip((t - t0) / 0.2, 0, 1)
        f = r.uniform(1500, 1750) * (1.25 - 0.45 * u)
        v = np.sin(phase(f)) + 0.5 * np.sin(phase(2 * f)) + 0.3 * np.sign(np.sin(phase(f)))
        y += v * _bump(t, t0 + 0.09, 0.2) * (1.0 - 0.2 * k)
    return fades(bp(y, 900, 6000), 0.005, 0.05)


def scream(r, dur=1.5):
    """a small crowd shrieking and running: many gliding high voices + scuffle noise (comic, not distress)"""
    t = _t(dur)
    y = bp(colored(len(t), r, 0.7), 500, 4500) * 0.35 * (0.6 + 0.4 * smooth_noise(len(t), r, 9))
    for _ in range(int(r.integers(9, 14))):
        t0, f0 = r.uniform(0, dur - 0.5), r.uniform(520, 980)
        glide = 1 + 0.35 * np.sin(np.pi * np.clip((t - t0) / 0.5, 0, 1))
        v = np.sign(np.sin(phase(f0 * glide * (1 + 0.03 * np.sin(TAU * r.uniform(5, 8) * t))))) * _bump(t, t0 + 0.25, 0.45)
        y += bp(v, 800, 3800) * r.uniform(0.25, 0.5)
    return fades(y * np.minimum(1, t / 0.08), 0.01, 0.3)


def crunch(r, dur=0.6):
    """sheet metal folding flat: a heavy thud + a burst of crackles + a ringing hubcap"""
    t = _t(dur)
    thud = np.sin(phase(55 + 70 * np.exp(-t / 0.03))) * np.exp(-t / 0.08)
    crack = np.zeros(len(t))
    for _ in range(int(r.integers(30, 45))):
        i = ns(abs(r.normal(0.05, 0.07)))
        if i < len(t) - 60:
            crack[i: i + 50] += r.uniform(0.3, 1.0) * r.standard_normal(50)
    ring = np.sin(phase(2300.0 + 0 * t)) * np.exp(-t / 0.15) * 0.15
    return fades(thud * 0.9 + bp(crack, 500, 7000) * 0.9 + ring, 0.001, 0.08)


PALETTE.update(boom=boom, splat=splat, gull=gull, scream=scream, crunch=crunch)
CLASS.update(boom="hit", splat="hit", gull="foley", scream="foley", crunch="hit")


def peak_time(x):
    return float(np.argmax(ndimage.uniform_filter1d(np.abs(x), ns(0.005))) / SR)


FILES = Path(__file__).resolve().parents[2] / "assets" / "audio" / "sfx"    # optional CC0 one-shots, each logged in LICENSES.md


def make(name, seed=0):
    """A palette sound, or the one-shot assets/audio/sfx/<name>.ogg|.wav (event name "file:<name>", class hit)."""
    if name.startswith("file:"):
        import soundfile as sf
        from scipy.signal import resample_poly
        f = next(p for p in (FILES / (name[5:] + e) for e in (".ogg", ".wav", ".flac")) if p.exists())
        x, sr = sf.read(str(f), dtype="float64", always_2d=True)
        g = np.gcd(sr, SR)
        y = resample_poly(x.mean(1), SR // g, sr // g)
        return y / (np.abs(y).max() + 1e-12), peak_time(y)
    y = PALETTE[name](rng(seed))
    y = y / (np.abs(y).max() + 1e-12)
    return y, peak_time(y)


def timbre(x):
    """(centroid Hz, flatness) around the peak, measured as research/breakdown/scripts/sound-design/sfx.py does:
    22.05 kHz, 2048-point STFT, magnitude centroid over the whole band, flatness over 100-8000 Hz."""
    import librosa
    y = librosa.resample(np.pad(x, ns(0.05)), orig_sr=SR, target_sr=22050)
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=256)) ** 2
    fr = librosa.fft_frequencies(sr=22050, n_fft=2048)
    fi = int(np.argmax(S.sum(0)))
    mag = np.sqrt(S[:, max(0, fi - 2): fi + 4].mean(axis=1))
    b = (fr > 100) & (fr < 8000)
    return float((fr * mag).sum() / mag.sum()), float(np.exp(np.mean(np.log(mag[b] + 1e-9))) / (np.mean(mag[b]) + 1e-12))


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for nm in PALETTE:
        x, pk = make(nm, 1)
        write_wav(str(out / f"{nm}.wav"), x * 0.5)
        c, f = timbre(x)
        print(f"{nm:<8} {len(x) / SR * 1000:5.0f} ms  peak at {pk * 1000:4.0f} ms  centroid {c:6.0f} Hz  flatness {f:.2f}  class {CLASS[nm]}")
