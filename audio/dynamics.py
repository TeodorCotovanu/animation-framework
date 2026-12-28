"""Compressor and look-ahead true-peak limiter (numpy), shared by voice_post.py and mix.py. Works on mono (N,) or (ch, N)."""
import numpy as np
from scipy import ndimage, signal


def compress(x, sr, thr=-24.0, ratio=4.0, att=0.003, rel=0.060, knee=4.0, makeup=6.0):
    """Feed-forward peak compressor with a soft knee. Gain is computed at a 2 kHz control rate and interpolated."""
    mono = np.atleast_2d(x)
    hop = max(1, sr // 2000)
    ctrl = sr / hop
    n = mono.shape[1] // hop
    if n < 2:
        return x
    pk = np.abs(mono[:, : n * hop]).max(0).reshape(n, hop).max(1)
    over = 20 * np.log10(pk + 1e-9) - thr
    slope = 1 - 1 / ratio
    gr = np.where(over <= -knee / 2, 0.0, np.where(over >= knee / 2, over * slope, slope * (over + knee / 2) ** 2 / (2 * knee)))
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    out = np.empty(n)
    g = 0.0
    for i in range(n):
        t = gr[i]
        g += (t - g) * (ka if t > g else kr)
        out[i] = g
    gain_db = makeup - np.interp(np.arange(mono.shape[1]), np.arange(n) * hop + hop / 2, out)
    return x * 10 ** (gain_db / 20)


def limiter(x, sr, ceil_db=-1.5, look=0.003, rel=0.08):
    """4x-oversampled peak detection, look-ahead minimum filter, one-pole release, centred smoothing.
    Returns (limited signal, gain curve). From the cartoon-3d-short skill's mix.py, with the sample rate as a parameter."""
    x2 = np.atleast_2d(x)
    c = 10 ** (ceil_db / 20)
    n = x2.shape[1]
    up = np.abs(signal.resample_poly(x2, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    la = max(1, int(look * sr))
    g1 = ndimage.minimum_filter1d(gr, 2 * la + 1, mode="nearest")
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):
        kr = 1 - np.exp(-1 / (rel * sr))
        gap = int(rel * 8 * sr)
        brk = np.flatnonzero(np.diff(idx) > gap)
        starts = np.concatenate([[idx[0]], idx[brk + 1]])
        ends = np.concatenate([idx[brk], [idx[-1]]])
        for a, b in zip(starts, ends):
            e = min(n, b + gap)
            seg = g1[a:e]
            out = np.empty(len(seg))
            g = 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr)
                out[k] = g
            g2[a:e] = out
    g3 = np.minimum(ndimage.uniform_filter1d(g2, 2 * la + 1, mode="nearest"), 1.0)
    y = x2 * g3[None, :]
    return (y[0] if np.ndim(x) == 1 else y), g3
