// Hand-painted look textures drawn on canvases (cached): grass, cobbles, stone courses, deck planks, water,
// river bed, roof tiles, bricks, plaster facades with windows/doors/timber frames, iron chain links.
import * as THREE from "three";

export const rng = (seed: number) => {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
};
const cache = new Map<string, THREE.CanvasTexture>();
export const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void) => {
  let t = cache.get(key);
  if (!t) {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    draw(cv.getContext("2d")!, rng(key.length * 131 + key.charCodeAt(0)));
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    cache.set(key, t);
  }
  return t;
};
/** clone with its own repeat */
export const rep = (t: THREE.Texture, x: number, y: number) => {
  const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c;
};
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length) % a.length];
const INKL = "rgba(40,30,40,0.85)";
const _jc = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
/** per-tile colour jitter in sRGB HSL: lightness x(1 +- dv), hue +- dh degrees, saturation x(1 +- ds) -> css hex.
 *  (MAT pass: reviewer saw tiled brick / cobbles / blocks; about +-10 % per tile breaks the repetition) */
export const jit = (r: () => number, hex: string, dv = 0.1, dh = 5, ds = 0.15) => {
  _jc.set(hex).getHSL(_hsl);
  const k = (a: number) => 1 + (r() * 2 - 1) * a;
  _jc.setHSL((_hsl.h + ((r() * 2 - 1) * dh) / 360 + 1) % 1, Math.min(1, _hsl.s * k(ds)), Math.min(0.97, _hsl.l * k(dv)));
  return "#" + _jc.getHexString();
};

export const grass = () => ctex("grass", 512, 512, (g, r) => {
  g.fillStyle = "#79b950"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) { g.fillStyle = pick(r, ["rgba(96,160,60,.35)", "rgba(140,205,95,.3)"]); g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 60, 18 + r() * 30, r() * 3, 0, 7); g.fill(); }
  g.lineCap = "round";
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512, y = r() * 512, l = 5 + r() * 8;
    g.strokeStyle = pick(r, ["#5f9c3d", "#8fcc5f", "#6aa844", "#9ad46a"]); g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - l); g.stroke();
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = pick(r, ["#fff7d0", "#ffe066", "#ffb3c8"]); g.beginPath(); g.arc(r() * 512, r() * 512, 3, 0, 7); g.fill(); }
});

export const cobble = () => ctex("cobble", 512, 512, (g, r) => {
  g.fillStyle = "#8f7b5c"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const cx = x * 32 + 16 + (y % 2) * 16 + (r() - 0.5) * 6, cy = y * 32 + 16 + (r() - 0.5) * 6;
    g.fillStyle = pick(r, ["#cbb68f", "#bfa982", "#d6c39c", "#b49f79"]);
    g.strokeStyle = "rgba(70,55,40,.8)"; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(cx % 512, cy, 13 + r() * 2, 12 + r() * 2, r(), 0, 7); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.ellipse((cx % 512) - 4, cy - 4, 5, 3, 0, 0, 7); g.fill();
  }
});

export const stone = (key = "stone", cols = ["#cbbfa6", "#bdb197", "#d4c8ae", "#b3a88f"]) => ctex(key, 512, 512, (g, r) => {
  g.fillStyle = "#5d5446"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    let x = row % 2 ? -60 : 0;
    while (x < 512) {
      const w = 90 + r() * 70;
      g.fillStyle = pick(r, cols);
      g.fillRect(x + 3, row * 64 + 3, w - 6, 58);
      g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 3, row * 64 + 3, w - 6, 8);
      g.fillStyle = "rgba(0,0,0,.08)"; for (let k = 0; k < 6; k++) g.fillRect(x + 6 + r() * (w - 16), row * 64 + 10 + r() * 44, 4, 3);
      x += w;
    }
  }
});

export const planks = () => ctex("planks", 512, 512, (g, r) => {
  for (let i = 0; i < 16; i++) {
    g.fillStyle = pick(r, ["#c68a52", "#b97c46", "#d39a5f", "#bf8550"]);
    g.fillRect(0, i * 32, 512, 32);
    g.strokeStyle = "rgba(120,70,35,.35)"; g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const y = i * 32 + 6 + r() * 20; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + 4, 340, y - 4, 512, y + (r() - 0.5) * 4); g.stroke(); }
    g.fillStyle = "#4a2f1c"; g.fillRect(0, i * 32, 512, 3);
    const cut = r() * 512; g.fillRect(cut, i * 32, 3, 32);
    g.fillStyle = "#3b2618"; for (const x of [20, 492]) { g.beginPath(); g.arc(x, i * 32 + 16, 2.5, 0, 7); g.fill(); }
  }
});

export const beam = () => ctex("beam", 256, 256, (g, r) => {
  g.fillStyle = "#a8743f"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(85,48,20,.16)"; g.lineWidth = 2.5;
  for (let i = 0; i < 22; i++) { const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(90, y + 5, 170, y - 5, 256, y); g.stroke(); }
});

export const water = () => ctex("water", 512, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#3d92da"); gr.addColorStop(0.5, "#3487d0"); gr.addColorStop(1, "#3d92da");
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.lineCap = "round";
  for (let i = 0; i < 90; i++) {
    const x = r() * 512, y = r() * 512, l = 30 + r() * 70;
    g.strokeStyle = pick(r, ["rgba(140,205,245,.55)", "rgba(110,185,240,.5)", "rgba(220,245,255,.55)"]); g.lineWidth = 3 + r() * 3;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 6, x + l, y); g.stroke();
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(r() * 512, r() * 512, 6 + r() * 8, 2); }
});

export const bed = () => ctex("bed", 512, 512, (g, r) => {
  g.fillStyle = "#a88f62"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { g.fillStyle = pick(r, ["#8f7a52", "#bca37a", "#9c8a66", "#7d6c4c"]); g.beginPath(); g.ellipse(r() * 512, r() * 512, 4 + r() * 9, 3 + r() * 6, r() * 3, 0, 7); g.fill(); }
});

export const roof = (col: string) => ctex("roof" + col, 512, 512, (g, r) => {
  g.fillStyle = "#3b2a2a"; g.fillRect(0, 0, 512, 512);
  const base = new THREE.Color(col);
  for (let row = 0; row < 16; row++) for (let i = -1; i < 9; i++) {
    const x = i * 64 + (row % 2) * 32, y = row * 32, c = base.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08);
    g.fillStyle = `#${c.getHexString()}`; g.strokeStyle = INKL; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 62, y); g.lineTo(x + 62, y + 22); g.quadraticCurveTo(x + 32, y + 36, x + 2, y + 22); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 6, y + 3, 50, 5);
  }
});

/** MAT round 3: brick colour with strong per-brick value variation (lightness +-24 %), plus ~1 in 8 dark clinker
 *  and ~1 in 10 pale, sun-bleached bricks, so a wall reads as hand-laid bricks rather than a flat red print */
const brickCol = (r: () => number) => {
  const c = jit(r, pick(r, ["#c0583a", "#b44f35", "#c8643f", "#a94a33", "#cf6e45", "#b9603f"]), 0.24, 6, 0.15), u = r();
  return u < 0.12 ? dim(c, 0.68) : u > 0.9 ? dim(c, 1.22) : c;
};
/** scale the HSL lightness of a hex colour */
const dim = (hex: string, k: number) => {
  _jc.set(hex).getHSL(_hsl);
  _jc.setHSL(_hsl.h, _hsl.s, Math.min(0.92, _hsl.l * k));
  return "#" + _jc.getHexString();
};
export const brick = () => ctex("brick", 512, 512, (g, r) => {
  g.fillStyle = "#e6d3b3"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) for (let i = 0; i < 8; i++) {
    const c = brickCol(r);
    const x = i * 64 + (row % 2) * 32 + 2, y = row * 32 + 2;
    for (const ox of [0, -512]) { // seamless in x
      g.fillStyle = c; g.fillRect(x + ox, y, 60, 28);
      g.fillStyle = "rgba(255,235,210,0.16)"; g.fillRect(x + ox + 2, y, 56, 3); // light top lip
      g.fillStyle = "rgba(70,30,20,0.14)"; g.fillRect(x + ox + 2, y + 25, 56, 3);
    }
  }
  for (let i = 0; i < 9; i++) { // sparse soot / weathering blotches
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 70;
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      g.save(); g.translate(x + ox, y + oy); g.scale(1.3, 1);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
      gr.addColorStop(0, "rgba(70,45,35,0.13)"); gr.addColorStop(1, "rgba(70,45,35,0)");
      g.fillStyle = gr; g.fillRect(-rad, -rad, 2 * rad, 2 * rad); g.restore();
    }
  }
});

export const chainTex = () => ctex("chain", 128, 512, (g) => {
  g.fillStyle = "#2c2f36"; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 8; i++) {
    g.strokeStyle = "#565c66"; g.lineWidth = 14;
    g.beginPath(); g.ellipse(64, i * 64 + 32, 34, 26, 0, 0, 7); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 4;
    g.beginPath(); g.ellipse(64, i * 64 + 32, 34, 26, 0, 3.6, 5.4); g.stroke();
  }
});

/** plaster/brick facade, w x h metres at 48 px/m: floors of shuttered windows, optional door + timber frame */
export const facade = (key: string, wm: number, hm: number, o: { wall: string; shutter: string; door?: boolean; timber?: boolean; brick?: boolean }) =>
  ctex("fac" + key, Math.round(wm * 48), Math.round(hm * 48), (g, r) => {
    const W = Math.round(wm * 48), H = Math.round(hm * 48);
    if (o.brick) { g.fillStyle = g.createPattern(brick().image as HTMLCanvasElement, "repeat")!; g.fillRect(0, 0, W, H); }
    else {
      g.fillStyle = o.wall; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},.05)`; g.beginPath(); g.ellipse(r() * W, r() * H, 20 + r() * 40, 10 + r() * 20, 0, 0, 7); g.fill(); }
    }
    const floors = Math.max(1, Math.floor(hm / 2.8));
    if (o.timber) {
      g.fillStyle = "#5b3a24";
      g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); g.fillRect(0, 0, W, 10);
      for (let fl = 1; fl < floors; fl++) g.fillRect(0, H - fl * 2.8 * 48 - 5, W, 10);
    }
    g.fillStyle = "rgba(60,45,40,.35)"; g.fillRect(0, H - 22, W, 22);
    const nWin = Math.max(1, Math.floor(wm / 2.2));
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nWin; i++) {
      const cx = ((i + 0.5) * W) / nWin, by = H - fl * 2.8 * 48 - 0.9 * 48;
      if (o.door && fl === 0 && i === Math.floor(nWin / 2)) {
        const dw = 1.1 * 48, dh = 2.1 * 48;
        g.fillStyle = "#7a4a2c"; g.strokeStyle = INKL; g.lineWidth = 3;
        g.beginPath(); g.moveTo(cx - dw / 2, H); g.lineTo(cx - dw / 2, H - dh + dw / 2); g.arc(cx, H - dh + dw / 2, dw / 2, Math.PI, 0); g.lineTo(cx + dw / 2, H); g.fill(); g.stroke();
        g.fillStyle = "#e8c45a"; g.beginPath(); g.arc(cx + dw / 3, H - dh / 2, 3.5, 0, 7); g.fill();
        continue;
      }
      const ww = 0.9 * 48, wh = 1.3 * 48, x0 = cx - ww / 2, y0 = by - wh;
      g.fillStyle = o.shutter; g.strokeStyle = INKL; g.lineWidth = 2.5;
      for (const sx of [x0 - ww / 2 - 2, x0 + ww + 2]) { g.fillRect(sx, y0, ww / 2, wh); g.strokeRect(sx, y0, ww / 2, wh); }
      g.fillStyle = "#f4efe2"; g.fillRect(x0 - 4, y0 - 4, ww + 8, wh + 8);
      const gg = g.createLinearGradient(x0, y0, x0 + ww, y0 + wh); gg.addColorStop(0, "#8fd0f5"); gg.addColorStop(1, "#3f7fc0");
      g.fillStyle = gg; g.fillRect(x0, y0, ww, wh);
      g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.moveTo(x0 + 6, y0 + wh * 0.55); g.lineTo(x0 + ww * 0.55, y0 + 6); g.lineTo(x0 + ww * 0.75, y0 + 6); g.lineTo(x0 + 6, y0 + wh * 0.8); g.fill();
      g.fillStyle = "#f4efe2"; g.fillRect(cx - 2, y0, 4, wh); g.fillRect(x0, y0 + wh / 2 - 2, ww, 4);
      g.strokeRect(x0 - 4, y0 - 4, ww + 8, wh + 8);
      g.fillStyle = "#e6dccb"; g.fillRect(x0 - 8, by, ww + 16, 7); g.strokeRect(x0 - 8, by, ww + 16, 7);
    }
  });

// ---------------- HD painters (textures.md 5.1, from compare/textures/proto/paint_recipe.ts) ----------------
type R = () => number;
type G = CanvasRenderingContext2D;
const U = (r: R, a: number, b: number) => a + (b - a) * r();
const TAU = Math.PI * 2;

/** run fn at x and again one tile over when [x, x + w] crosses the left / right edge (seamless repeat in x) */
const wrapX = (W: number, x: number, w: number, fn: (x: number) => void) => {
  fn(x);
  if (x + w > W) fn(x - W);
  if (x < 0) fn(x + W);
};
/** same for a scattered mark of radius rad, in x and y */
const wrap2 = (W: number, H: number, x: number, y: number, rad: number, fn: (x: number, y: number) => void) => {
  for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) {
    const X = x + ox, Y = y + oy;
    if (X + rad > 0 && X - rad < W && Y + rad > 0 && Y - rad < H) fn(X, Y);
  }
};
/** rounded-rectangle path */
const rr = (g: G, x: number, y: number, w: number, h: number, k: number) => {
  k = Math.max(0, Math.min(k, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k); g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k); g.arcTo(x, y, x + w, y, k);
  g.closePath();
};
/** soft elliptical blotch (radial gradient) stretched sx along x */
const blotch = (g: G, x: number, y: number, rad: number, sx: number, rgb: string, a: number) => {
  g.save(); g.translate(x, y); g.scale(sx, 1);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad);
  gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(-rad, -rad, rad * 2, rad * 2);
  g.restore();
};
/** long, soft wood-grain stroke along +x; random offsets drawn once so the wrapped copy matches */
const grain = (g: G, r: R, W: number, x: number, y: number, len: number, amp: number, lw: number, col: string) => {
  const n = Math.max(2, Math.round(len / 180));
  const dy = Array.from({ length: n + 1 }, () => (r() - 0.5) * 2 * amp);
  wrapX(W, x, len, (xx) => {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = "round";
    g.beginPath(); g.moveTo(xx, y + dy[0]);
    for (let i = 1; i <= n; i++) {
      const x1 = xx + (len * i) / n;
      g.quadraticCurveTo(x1 - len / n / 2, y + (dy[i - 1] + dy[i]) / 2 + (i % 2 ? 0.3 : -0.3) * amp, x1, y + dy[i]);
    }
    g.stroke();
  });
};
/** nail / bolt head with a small painted glint (ref: dark dots with a white catch-light) */
const nail = (g: G, x: number, y: number, rad: number, col = "#3a2212") => {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  g.fillStyle = "rgba(255,240,215,0.55)"; g.beginPath(); g.arc(x - rad * 0.32, y - rad * 0.32, rad * 0.36, 0, TAU); g.fill();
};

// ---------------------------------------------------------------------------------------------------------------
/** Deck top, transverse boards. 2048 px = 2 m x 2 m (1024 texels/m: the 0.5 m lens then magnifies ~5.8 px per
 *  texel, the same as the reference's closest deck shot, 10-90 % edge ramp ~4.8 px at 1080p).
 *  Canvas y runs along the bridge (z): 8 boards of 0.25 m = 256 px. world.ts deckTop uv -> [0, z / 2, 2.5, z / 2].
 *  Ref: board-to-board L* std 1.2-4.2 (ours 5-6), within-board 1.3-2.6, gaps ~4 % of the pitch (FWHM) dark brown
 *  #571e00-#6b2903 (dL* 40-48), sunlit lip +4..7 L*, shaded lip -3..-6 L*, nails + rare knots. */
export const planksHD = () => ctex("planksHD", 2048, 2048, (g, r) => {
  const S = 2048, B = 256, GAP = 12;
  // albedo: under the current day light sunlit boards must then measure L* 72-80 on screen (ref #f8bb60, #dea04b,
  // #e28c29, #ffab49). MAT round 3: the merged grade lifts deck chroma ~x1.4 and hue ~+10 deg (the #eaa45a set landed
  // as lemon #f1b333, C* 70, h 80), so these are ochre / tan albedos (Lab L 61-69, C* 31-35, h 64-70): on screen
  // ochre wood about C* 45, h 72-78
  const fills = ["#c99669", "#c18e64", "#d19f6e", "#bb8961", "#c69466", "#c79b6f"];
  for (let i = 0; i < 8; i++) {
    const y = i * B;
    g.save(); g.beginPath(); g.rect(0, y, S, B); g.clip();
    g.fillStyle = jit(r, pick(r, fills), 0.05, 3, 0.08); g.fillRect(0, y, S, B);
    for (let k = 0; k < 5; k++) { // broad tone drift along the board, +-2 L*
      const x = U(r, 0, S), rad = U(r, 120, 260), light = r() > 0.5;
      wrapX(S, x - rad * 3, rad * 6, (xx) => blotch(g, xx + rad * 3, y + B / 2, rad, 3, light ? "255,236,200" : "110,60,25", light ? 0.12 : 0.1));
    }
    for (let k = 0; k < 18; k++) { // grain: long, thin, clearly visible; never as dark or as wide as a seam
      const light = r() < 0.25;
      grain(g, r, S, U(r, 0, S), y + U(r, 16, B - 16), U(r, 500, 1600), U(r, 2, 8), U(r, 2, 4),
        light ? "rgba(255,232,195,0.2)" : "rgba(95,48,18,0.3)");
    }
    for (let k = 0; k < 4; k++) // a few longer figure lines (darker, still thinner than a seam)
      grain(g, r, S, U(r, 0, S), y + U(r, 30, B - 30), U(r, 900, 1900), U(r, 4, 10), 3.5, "rgba(70,32,10,0.4)");
    if (r() < 0.35) { // knot, about one board in three
      const kx = U(r, 120, S - 120), ky = y + U(r, 70, B - 70), rx = U(r, 14, 24), ry = rx * U(r, 0.45, 0.6);
      g.strokeStyle = "rgba(140,82,36,0.20)"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(kx, ky, rx * 2.3, ry * 1.9, 0, 0, TAU); g.stroke();
      g.fillStyle = "rgba(150,88,38,0.30)"; g.beginPath(); g.ellipse(kx, ky, rx, ry, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(105,55,22,0.55)"; g.lineWidth = 2.5; g.stroke();
    }
    for (let k = 0; k < 3; k++) blotch(g, U(r, 100, S - 100), y + U(r, 40, B - 40), U(r, 40, 110), 1.6, "120,70,30", 0.06); // wear
    // board edges: sunlit lip on one side, soft darkening on the other
    g.fillStyle = "rgba(255,238,200,0.35)"; g.fillRect(0, y + GAP / 2 + 1, S, 3);
    const sh = g.createLinearGradient(0, y + B - GAP / 2 - 18, 0, y + B - GAP / 2);
    sh.addColorStop(0, "rgba(80,35,10,0)"); sh.addColorStop(1, "rgba(80,35,10,0.24)");
    g.fillStyle = sh; g.fillRect(0, y + B - GAP / 2 - 18, S, 18);
    // one butt joint per board per tile (staggered), nailed both sides; joist nails every 1 m
    const jx = U(r, 90, S - 90);
    g.fillStyle = "#24110a"; g.fillRect(jx - 3, y, 7, B);
    g.fillStyle = "rgba(255,238,200,0.30)"; g.fillRect(jx + 4, y, 2, B);
    for (const nx of [jx - 24, jx + 24]) for (const f of [0.28, 0.72]) nail(g, nx, y + B * f, 5, "#22140c");
    for (const nx of [512, 1536]) for (const f of [0.3, 0.7]) nail(g, nx + U(r, -3, 3), y + B * f, 5, "#22140c");
    g.restore();
  }
  for (let i = 0; i <= 8; i++) { // seams last: 12 px near-black core + 3 px soft rim (~5 % of the pitch: survives mips)
    g.fillStyle = "rgba(40,18,8,0.6)"; g.fillRect(0, i * B - GAP / 2 - 3, S, GAP + 6);
    g.fillStyle = "#1c0c05"; g.fillRect(0, i * B - GAP / 2, S, GAP);
  }
});

/** Deck side beams / stringers: 1024 x 512 = 3 m along the beam x 1 m (matches the side uv: z / 3, height in m).
 *  Ours rendered #231001 (L* 7, reads as a black hole); ref timber in shade stays at L* 27-34 (#77331b, #632918). */
export const beamHD = () => ctex("beamHD", 1024, 512, (g, r) => {
  const W = 1024, H = 512, T = H / 7; // 0.143 m timbers
  for (let k = 0; k < 7; k++) {
    const y = k * T;
    g.save(); g.beginPath(); g.rect(0, y, W, T); g.clip();
    g.fillStyle = pick(r, ["#a8743f", "#9e6b39", "#b07a44"]); g.fillRect(0, y, W, T);
    for (let i = 0; i < 6; i++) {
      const light = r() < 0.3;
      grain(g, r, W, U(r, 0, W), y + U(r, 8, T - 8), U(r, 250, 700), U(r, 1.5, 4), U(r, 1.5, 3), light ? "rgba(255,232,190,0.12)" : "rgba(85,48,20,0.16)");
    }
    g.fillStyle = "rgba(255,235,195,0.30)"; g.fillRect(0, y + 3, W, 3);
    const sh = g.createLinearGradient(0, y + T - 12, 0, y + T);
    sh.addColorStop(0, "rgba(60,28,8,0)"); sh.addColorStop(1, "rgba(60,28,8,0.26)");
    g.fillStyle = sh; g.fillRect(0, y + T - 12, W, 12);
    const jx = U(r, 120, W - 120);
    g.fillStyle = "#4a2510"; g.fillRect(jx - 2, y, 4, T);
    for (const bx of [jx - 30, jx + 30]) nail(g, bx, y + T / 2, 7, "#2f2a2a");
    g.restore();
    g.fillStyle = "#4a2510"; g.fillRect(0, y - 1.5, W, 3); // seam between timbers
  }
});

/** Ashlar courses, 1024 px per tile: with boxGeo tile 2 (towers) courses are 0.25 m at 512 texels/m; with the 4 m
 *  quad tile (quay walls) 0.5 m blocks. Ref: blocks #c2b2a5 / #cdbdb0 (C* 5-12), mortar dL* -14..-20 and only
 *  2.8-3.6 px wide at 1080p (ours #503f26, 5.4 px, yellow C* 18), top bevel +5 L*, bottom -3 L*, 2-4 px speckles,
 *  hairline cracks. Joint = 7 px = 5.5 % of a course. */
/** MAT pass: warm palettes per key. The two-tone shade multiplies by a blue-violet (shade.ts), so the old neutral
 *  greys rendered lavender on every shaded tower / quay face; warm sandstone / cream albedos stay warm in shade. */
// MAT round 3: saturation -35 % (HSL) on every stone palette -> neutral warm grey / beige, not cream-pink
const STONE_PAL: Record<string, { cols: string[]; mortar: string }> = {
  stoneHD: { cols: ["#d6c4a8", "#cbb89c", "#decfb5", "#c2ae91", "#d0bea2"], mortar: "#a08e76" },
  towerHD: { cols: ["#d6c4a8", "#cbb89c", "#decfb5", "#c2ae91", "#d0bea2"], mortar: "#a08e76" },
  tstoneHD: { cols: ["#e2d5bc", "#d7c8ac", "#e9dec9", "#ccbca1"], mortar: "#a69881" },
  wallHD: { cols: ["#c3b198", "#b8a68b", "#cdbda3", "#af9c83", "#beac94"], mortar: "#887762" },
  copeHD: { cols: ["#e5d9c1", "#dbcdb5", "#ebe1ce", "#d3c4ac"], mortar: "#a99982" },
};
/** keys painted on a 2048 canvas shown at repeat 0.5: same block size and texel density, half as many repeats */
const STONE_BIG = new Set(["towerHD", "tstoneHD", "wallHD", "stoneHD"]);
export const stoneHD = (key = "stoneHD", cols = ["#ddd0bf", "#d3c5b3", "#e5d9c9", "#cabba8"], mortar = "#a39584") => {
  const pal = STONE_PAL[key];
  if (pal) { cols = pal.cols; mortar = pal.mortar; }
  const S = STONE_BIG.has(key) ? 2048 : 1024;
  const t = ctex(key, S, S, (g, r) => {
    const RH = 128, J = 7;
    g.fillStyle = mortar; g.fillRect(0, 0, S, S);
    for (let row = 0; row < S / RH; row++) {
      const y = row * RH, ws: number[] = [];
      let sum = 0;
      while (sum < S) { const w = U(r, 200, 360); ws.push(w); sum += w; }
      const k = S / sum; // stretch so every course closes exactly on the tile width
      let x = (row % 2) * 140 + U(r, 0, 60);
      for (const w0 of ws) {
        const w = w0 * k, col = jit(r, pick(r, cols), 0.1, 5, 0.18), dl = U(r, -1, 1);
        const sp = Array.from({ length: 16 }, () => [r(), r(), U(r, 1, 2.2), r() < 0.6 ? 1 : 0]);
        const crack = r() < 0.15 ? Array.from({ length: 4 }, () => [r(), r()]) : null;
        wrapX(S, x % S, w, (xx) => {
          const X = xx + J / 2, Y = y + J / 2, BW = w - J, BH = RH - J;
          rr(g, X, Y, BW, BH, 5); g.fillStyle = col; g.fill();
          g.fillStyle = dl > 0 ? `rgba(255,252,245,${0.07 * dl})` : `rgba(70,55,45,${-0.06 * dl})`; g.fill();
          g.fillStyle = "rgba(255,252,245,0.22)"; g.fillRect(X + 3, Y, BW - 6, 6);        // top bevel
          g.fillStyle = "rgba(255,252,245,0.10)"; g.fillRect(X, Y + 4, 4, BH - 8);        // left bevel
          g.fillStyle = "rgba(70,55,45,0.14)"; g.fillRect(X + 3, Y + BH - 5, BW - 6, 5); // bottom shade
          for (const [u, v, s, dark] of sp) {
            g.fillStyle = dark ? "rgba(95,82,72,0.38)" : "rgba(255,255,255,0.35)";
            g.beginPath(); g.arc(X + 6 + u * (BW - 12), Y + 8 + v * (BH - 16), s, 0, TAU); g.fill();
          }
          if (crack) {
            g.strokeStyle = "rgba(110,90,70,0.45)"; g.lineWidth = 1.2; g.beginPath();
            crack.forEach(([u, v], i) => { const px = X + 10 + u * (BW - 20), py = Y + 10 + v * (BH - 20); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
            g.stroke();
          }
        });
        x += w;
      }
    }
    // sparse grime: soft dirt patches across several blocks and a few rain streaks (break the tile repetition)
    const n = (S / 1024) ** 2;
    for (let i = 0; i < 14 * n; i++) {
      const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 50, 170), dark = r() < 0.75;
      wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, dark ? "105,82,55" : "255,246,225", dark ? U(r, 0.07, 0.13) : 0.09));
    }
    for (let i = 0; i < 8 * n; i++) {
      const x = U(r, 0, S), y = U(r, 0, S * 0.8), w = U(r, 8, 26), h = U(r, 90, 300);
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, "rgba(95,75,52,0.14)"); gr.addColorStop(1, "rgba(95,75,52,0)");
      wrapX(S, x, w, (xx) => { g.fillStyle = gr; g.fillRect(xx, y, w, h); });
    }
    for (let i = 0; i < 160 * n; i++) { // pebble-size dark / light pits
      const x = U(r, 0, S), y = U(r, 0, S), s = U(r, 1.2, 3), d = r() < 0.65;
      g.fillStyle = d ? "rgba(90,70,50,0.32)" : "rgba(255,248,230,0.35)";
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
  });
  t.repeat.set(1024 / S, 1024 / S);
  return t;
};

/** Cobbled quay: granite setts in staggered courses, 1024 px = 4 m (256 texels/m; setts 0.19-0.28 x 0.167 m).
 *  Replaces the polka-dot ellipses (ours: regular grid, dark rims, L* std 20): low tone spread, sand-coloured
 *  joints, a soft top-left light and bottom-right shade per sett, no outline ring. */
export const cobbleHD = () => { const t = ctex("cobbleHD", 2048, 2048, (g, r) => {
  // MAT pass: 2048 px = 8 m shown at repeat 0.5 (same sett size, half the repeats), warm granite (neutral greys went
  // lavender in shade), +-10 % per-sett value / hue jitter, sparse dirt, pebbles in the joints
  const S = 2048, N = 48, CH = S / N, J = 5;
  g.fillStyle = "#867967"; g.fillRect(0, 0, S, S);
  const cols = ["#c4b6a0", "#b8aa93", "#cdc1ab", "#af9f88", "#c7baa3", "#bdb19b", "#b8ad9c"]; // round 3: sat -35 %
  for (let row = 0; row < N; row++) {
    const y = row * CH, ws: number[] = [];
    let sum = 0;
    while (sum < S) { const w = U(r, 48, 72); ws.push(w); sum += w; }
    const k = S / sum;
    let x = U(r, 0, 60);
    for (const w0 of ws) {
      const w = w0 * k, col = jit(r, pick(r, cols), 0.1, 6, 0.2), dy = U(r, -1.5, 1.5), rad = U(r, 7, 12);
      const sp = Array.from({ length: 3 }, () => [r(), r(), r() < 0.5 ? 1 : 0]);
      wrapX(S, x % S, w, (xx) => {
        const X = xx + J / 2, Y = y + J / 2 + dy, W = w - J, H = CH - J;
        rr(g, X, Y, W, H, rad); g.fillStyle = col; g.fill();
        g.save(); rr(g, X, Y, W, H, rad); g.clip();
        const gr = g.createLinearGradient(X, Y, X + W * 0.6, Y + H);
        gr.addColorStop(0, "rgba(255,250,240,0.20)"); gr.addColorStop(0.5, "rgba(255,250,240,0)"); gr.addColorStop(1, "rgba(70,58,45,0.16)");
        g.fillStyle = gr; g.fillRect(X, Y, W, H);
        g.restore();
        for (const [u, v, d] of sp) {
          g.fillStyle = d ? "rgba(90,80,68,0.35)" : "rgba(255,255,255,0.3)";
          g.beginPath(); g.arc(X + 5 + u * (W - 10), Y + 5 + v * (H - 10), 1.4, 0, TAU); g.fill();
        }
      });
      x += w;
    }
  }
  for (let i = 0; i < 40; i++) { // damp / worn / sun-bleached patches
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 60, 220), d = r() < 0.7;
    wrap2(S, S, x, y, rad * 1.3, (xx, yy) => blotch(g, xx, yy, rad, 1.3, d ? "90,70,48" : "255,244,220", d ? U(r, 0.06, 0.12) : 0.1));
  }
  for (let i = 0; i < 260; i++) { // pebbles and grit dabs (ref: sparse cream pebble dabs), some dark
    const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 2, 5), d = r() < 0.4;
    wrap2(S, S, x, y, 8, (xx, yy) => {
      g.fillStyle = d ? "rgba(95,78,58,0.55)" : pick(r, ["rgba(245,232,205,0.8)", "rgba(230,214,185,0.8)"]);
      g.beginPath(); g.ellipse(xx, yy, rx, rx * 0.75, 0, 0, TAU); g.fill();
    });
  }
});
t.repeat.set(0.5, 0.5);
return t; };

/** Roof tiles (or slates with slate = true), 1024 px = 4 m (256 texels/m; keep the 4 m roof uv), courses 0.25 m.
 *  No per-tile ink outline: ref tile joints are 3.3 px at 1080p and only dL* 10 (ours 9.4 px, dL* 15, INKL stroke);
 *  the course shadow carries the pattern. Canvas y runs down the slope (flip the course if v runs the other way). */
export const roofHD = (col: string, slate = false) => ctex("roofHD" + col, 1024, 1024, (g, r) => {
  const S = 1024, C = 64, TW = slate ? 52 : 77;
  g.fillStyle = col; g.fillRect(0, 0, S, S);
  for (let row = 0; row < S / C; row++) {
    const y = row * C, off = (row % 2) * TW / 2 + U(r, -6, 6);
    const n = Math.ceil(S / TW) + 1;
    for (let i = 0; i < n; i++) {
      const x = i * TW - off, tone = U(r, -1, 1);
      const fill = tone > 0 ? `rgba(255,240,225,${0.10 * tone})` : `rgba(60,25,20,${-0.10 * tone})`;
      wrapX(S, x, TW, (xx) => {
        g.fillStyle = fill; g.fillRect(xx, y, TW, C);
        const gr = g.createLinearGradient(xx, 0, xx + TW, 0); // rounded pan: light left, darker right
        gr.addColorStop(0, "rgba(255,240,225,0.12)"); gr.addColorStop(0.55, "rgba(255,240,225,0)"); gr.addColorStop(1, slate ? "rgba(20,25,35,0.10)" : "rgba(60,25,20,0.12)");
        g.fillStyle = gr; g.fillRect(xx, y, TW, C);
        g.fillStyle = slate ? "rgba(20,25,35,0.25)" : "rgba(60,25,20,0.22)"; g.fillRect(xx, y, 2, C); // thin soft joint
      });
    }
    g.fillStyle = slate ? "rgba(220,230,245,0.18)" : "rgba(255,235,220,0.22)"; g.fillRect(0, y + C - 9, S, 3); // lower-lip light
    g.fillStyle = slate ? "rgba(15,20,30,0.32)" : "rgba(55,22,18,0.32)"; g.fillRect(0, y + C - 5, S, 5);        // course shadow
  }
  for (let i = 0; i < 18; i++) { // weathering
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 40, 120);
    wrap2(S, S, x, y, rad * 1.5, (xx, yy) => blotch(g, xx, yy, rad, 1.5, "70,60,40", 0.08));
  }
});

/** Grass bank: 1024 px = 4 m (256 texels/m). Ref lawns: flat, saturated (#71b038 / #7dbf3f, L* 62-66, C* 55-64),
 *  broad soft variation (autocorrelation ~40 px at 1080p, +-4 L*), sparse tufts and flowers, low fine noise.
 *  Ours had the right hue (#6dad37) but only fine uniform noise (autocorrelation 6 px). */
export const grassHD = () => ctex("grassHD", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#79ad4f"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 120, 320), light = r() > 0.5;
    wrap2(S, S, x, y, rad * 1.4, (xx, yy) => blotch(g, xx, yy, rad, 1.4, light ? "140,198,80" : "92,154,48", 0.35));
  }
  g.lineWidth = 2; g.lineCap = "round"; g.lineJoin = "round";
  for (let i = 0; i < 1400; i++) { // tufts ~90 per m2
    const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 7, 16), lean = U(r, -3, 3), light = r() < 0.4;
    wrap2(S, S, x, y, 20, (xx, yy) => {
      g.strokeStyle = light ? "rgba(165,218,98,0.35)" : "rgba(78,138,38,0.45)";
      g.beginPath(); g.moveTo(xx - 3 + lean, yy - h); g.lineTo(xx, yy); g.lineTo(xx + 3 + lean, yy - h * 0.8); g.stroke();
    });
  }
  for (let i = 0; i < 12; i++) { // flowers ~0.75 per m2
    const x = U(r, 0, S), y = U(r, 0, S), c = pick(r, ["#f7f3e8", "#f4d24a", "#f3a9bb", "#f7f3e8"]);
    wrap2(S, S, x, y, 8, (xx, yy) => {
      g.fillStyle = c; g.beginPath(); g.arc(xx, yy, 3.5, 0, TAU); g.fill();
      g.fillStyle = "rgba(240,190,60,0.9)"; g.beginPath(); g.arc(xx, yy, 1.3, 0, TAU); g.fill();
    });
  }
});

/** Plaster / timber / brick facade at 96 px/m (2x the old 48, capped at 2048 px a side). Windows as in the ref:
 *  white trim with a thin dark line (no heavy ink), mid-tone blue-violet glass (never near-black), two diagonal
 *  glints, curtains in about a third, louvred shutters. Same options object as facade(). */
export const facadeHD = (key: string, wm: number, hm: number, o: { wall: string; shutter: string; door?: boolean; timber?: boolean; brick?: boolean; stone?: boolean }) => {
  const PX = Math.min(72, 2048 / Math.max(wm, hm)); // 72 px/m: half the GPU memory of 96 (textures.md 4)
  const W = Math.round(wm * PX), H = Math.round(hm * PX), m = (v: number) => v * PX;
  return ctex("facHD" + key, W, H, (g, r) => {
    if (o.stone) { // SETS pass: Normandy rubble limestone in irregular courses
      g.fillStyle = "#9c8c70"; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; ) {
        const ch = m(U(r, 0.2, 0.32));
        for (let x = -m(U(r, 0, 0.3)); x < W; ) {
          const w = m(U(r, 0.28, 0.6));
          g.fillStyle = jit(r, pick(r, ["#d9c9a6", "#cdbb95", "#e2d4b4", "#c4b089", "#d4bf98"]), 0.08, 5, 0.15);
          rr(g, x + 2, y + 2, w - 4, ch - 4, 6); g.fill();
          g.fillStyle = "rgba(255,250,235,0.2)"; g.fillRect(x + 5, y + 2, w - 10, 3);
          x += w;
        }
        y += ch;
      }
    } else if (o.brick) { // real-size bricks 0.25 x 0.085 m with light mortar (ref brick #cf5e30 / mortar #f6d9b1)
      g.fillStyle = "#e9d3b4"; g.fillRect(0, 0, W, H);
      const bw = m(0.25), bh = m(0.085);
      for (let y = 0, row = 0; y < H; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < W; x += bw) {
        g.fillStyle = brickCol(r);
        g.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      }
      const n = Math.round((wm * hm) / 12) + 3;
      for (let i = 0; i < n; i++) blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.4)), 1.4, "70,40,30", U(r, 0.06, 0.12)); // soot
    } else {
      g.fillStyle = o.wall; g.fillRect(0, 0, W, H);
      const n = Math.round((wm * hm) / 3) + 6;
      for (let i = 0; i < n; i++) {
        const light = r() > 0.5;
        blotch(g, U(r, 0, W), U(r, 0, H), m(U(r, 0.4, 1.5)), 1.5, light ? "255,255,255" : "120,90,60", light ? 0.07 : 0.05);
      }
      for (let i = 0; i < 4; i++) { // hairline cracks
        let x = U(r, 0, W), y = U(r, 0, H * 0.8);
        g.strokeStyle = "rgba(120,100,80,0.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 4; k++) { x += m(U(r, -0.08, 0.08)); y += m(U(r, 0.04, 0.12)); g.lineTo(x, y); }
        g.stroke();
      }
    }
    const floors = Math.max(1, Math.floor(hm / 2.8));
    const nWin = Math.max(1, Math.floor(wm / 2.2));
    g.fillStyle = "rgba(70,55,45,0.28)"; g.fillRect(0, H - m(0.45), W, m(0.45)); // plinth
    g.fillStyle = "rgba(70,55,45,0.35)"; g.fillRect(0, H - m(0.45), W, 2);
    const timberBeam = (x: number, y: number, w: number, h: number) => {
      g.fillStyle = "#6e4a30"; g.fillRect(x, y, w, h);
      g.strokeStyle = "rgba(40,25,15,0.5)"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
      g.fillStyle = "rgba(255,230,200,0.22)"; g.fillRect(x + 2, y + 2, w - 4, 2);
    };
    if (o.timber) {
      const t = m(0.18);
      timberBeam(0, 0, t, H); timberBeam(W - t, 0, t, H); timberBeam(0, 0, W, t);
      for (let fl = 1; fl < floors; fl++) timberBeam(0, H - m(fl * 2.8) - t / 2, W, t);
      for (let i = 1; i < nWin; i++) timberBeam((i * W) / nWin - t / 2, 0, t, H - m(2.8)); // posts, upper floors
    }
    const door = (cx: number) => {
      const dw = m(1.1), dh = m(2.1);
      const path = (k: number) => {
        g.beginPath(); g.moveTo(cx - dw / 2 - k, H); g.lineTo(cx - dw / 2 - k, H - dh + dw / 2);
        g.arc(cx, H - dh + dw / 2, dw / 2 + k, Math.PI, 0); g.lineTo(cx + dw / 2 + k, H); g.closePath();
      };
      path(m(0.1)); g.fillStyle = "#e9e2d4"; g.fill(); g.strokeStyle = "rgba(60,45,40,0.6)"; g.lineWidth = 1.5; g.stroke();
      path(0); g.fillStyle = "#7a4a2c"; g.fill();
      g.save(); path(0); g.clip();
      for (let x = cx - dw / 2 + m(0.14); x < cx + dw / 2; x += m(0.14)) {
        g.fillStyle = "rgba(40,20,10,0.45)"; g.fillRect(x - 1, H - dh, 2, dh);
        g.fillStyle = "rgba(255,225,190,0.15)"; g.fillRect(x + 1, H - dh, 2, dh);
      }
      g.restore();
      path(0); g.strokeStyle = "rgba(40,25,15,0.7)"; g.lineWidth = 2; g.stroke();
      nail(g, cx + dw / 3, H - dh / 2, m(0.035), "#d9b04a");
    };
    for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nWin; i++) {
      const cx = ((i + 0.5) * W) / nWin, by = H - m(fl * 2.8 + 0.9);
      if (o.door && fl === 0 && i === Math.floor(nWin / 2)) { door(cx); continue; }
      const ww = m(0.85), wh = m(1.25), x0 = cx - ww / 2, y0 = by - wh, tr = m(0.08), sw = m(0.45);
      for (const sx of [x0 - tr - sw - m(0.02), x0 + ww + tr + m(0.02)]) { // louvred shutters
        g.fillStyle = o.shutter; g.fillRect(sx, y0, sw, wh);
        const lw = Math.max(1.5, m(0.012));
        for (let ly = y0 + m(0.06); ly < y0 + wh - m(0.04); ly += m(0.06)) {
          g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(sx + m(0.04), ly, sw - m(0.08), lw);
          g.fillStyle = "rgba(255,255,255,0.14)"; g.fillRect(sx + m(0.04), ly + lw, sw - m(0.08), 1);
        }
        g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = m(0.03); g.strokeRect(sx + m(0.015), y0 + m(0.015), sw - m(0.03), wh - m(0.03));
        g.strokeStyle = "rgba(40,30,40,0.55)"; g.lineWidth = 1.5; g.strokeRect(sx, y0, sw, wh);
      }
      g.fillStyle = "#f7f2e8"; g.fillRect(x0 - tr, y0 - tr, ww + 2 * tr, wh + 2 * tr); // trim
      const gl = g.createLinearGradient(0, y0, 0, y0 + wh);
      gl.addColorStop(0, "#8d9cdb"); gl.addColorStop(1, "#5761a8"); // ref glass #6670b0
      g.fillStyle = gl; g.fillRect(x0, y0, ww, wh);
      if (r() < 0.35) { // curtains from the top corners
        g.fillStyle = pick(r, ["#f5c4c8", "#f3e3c6", "#d7e6cf"]);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + ww * 0.42, y0); g.lineTo(x0, y0 + wh * 0.75); g.fill();
        g.beginPath(); g.moveTo(x0 + ww, y0); g.lineTo(x0 + ww * 0.58, y0); g.lineTo(x0 + ww, y0 + wh * 0.75); g.fill();
      }
      g.save(); g.beginPath(); g.rect(x0, y0, ww, wh); g.clip(); // two diagonal glints
      g.fillStyle = "rgba(255,255,255,0.5)";
      for (const [a, b] of [[0.3, m(0.07)], [0.58, m(0.035)]]) {
        g.save(); g.translate(x0 + ww * a, y0 + wh * 0.5); g.rotate(Math.PI / 4); g.fillRect(-b / 2, -wh, b, wh * 2); g.restore();
      }
      g.restore();
      g.fillStyle = "#f7f2e8"; g.fillRect(cx - m(0.02), y0, m(0.04), wh); g.fillRect(x0, y0 + wh * 0.45 - m(0.02), ww, m(0.04)); // mullions
      g.strokeStyle = "rgba(60,45,40,0.6)"; g.lineWidth = 1.5; g.strokeRect(x0 - tr, y0 - tr, ww + 2 * tr, wh + 2 * tr);
      g.strokeStyle = "rgba(60,45,40,0.45)"; g.strokeRect(x0, y0, ww, wh);
      g.fillStyle = "#ebe3d4"; g.fillRect(x0 - tr - m(0.06), by + tr, ww + 2 * tr + m(0.12), m(0.07)); // sill
      g.fillStyle = "rgba(60,45,40,0.35)"; g.fillRect(x0 - tr - m(0.06), by + tr + m(0.07), ww + 2 * tr + m(0.12), m(0.03));
    }
  });
};

/** River marks as a DATA texture for the water shader (world.ts): R = crest, G = trough, B = glint; 1024 px = 8 m.
 *  Two instances: a sparse one for the near band and a dense one sampled at 40 m tiles for the far band, because the
 *  ref thins the marks out towards the camera (area far 1.5-5 %, mid 0-1.6 %, near 0-0.9 %; ours 4-12 % everywhere).
 *  Ref marks: 12-30 px wide at 1080p (p90 36-97), 3-6 px tall, aspect 3-6, crest +8..+13 L* with a trough
 *  -8..-9 L* right under it, thin glint lines 1-3 x 30-100 px. The marks are short, deep, randomly turned arcs
 *  (isotropic on average): foreshortening alone then makes horizontal dashes on screen from ANY heading (aspect
 *  1 / sin(grazing) = 3.4 at 17 deg, 5.8 at 10 deg); ours drew 30-100 px strokes along u, which turn into dots /
 *  vertical streaks when the camera looks along the river. In reel-kit set colorSpace = THREE.NoColorSpace. */
export const waterMarks = (key: string, nCrest: number, nGlint: number) => ctex("waterMarks" + key, 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#000"; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = "lighter"; // channels add independently
  g.lineCap = "round";
  for (let i = 0; i < nCrest; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), w = U(r, 18, 44), sag = w * U(r, 0.3, 0.45), lw = U(r, 3, 5), a = U(r, 0, Math.PI);
    wrap2(S, S, x, y, w, (xx, yy) => {
      g.save(); g.translate(xx, yy); g.rotate(a);
      const arc = (dy: number, col: string, k: number) => {
        g.strokeStyle = col; g.lineWidth = lw * k;
        g.beginPath(); g.moveTo(-w / 2, dy); g.quadraticCurveTo(0, dy - sag * 2, w / 2, dy); g.stroke();
      };
      arc(0, "rgb(255,0,0)", 1);          // crest
      arc(lw * 1.5, "rgb(0,255,0)", 0.9); // trough right under it
      g.restore();
    });
  }
  for (let i = 0; i < nGlint; i++) { // glints: long thin straight lines
    const x = U(r, 0, S), y = U(r, 0, S), len = U(r, 40, 140), lw = U(r, 1.2, 2.4), a = U(r, 0, Math.PI);
    wrap2(S, S, x, y, len, (xx, yy) => {
      g.save(); g.translate(xx, yy); g.rotate(a); g.strokeStyle = "rgb(0,0,255)"; g.lineWidth = lw;
      g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len / 2, 0); g.stroke(); g.restore();
    });
  }
  g.globalCompositeOperation = "source-over";
});
export const waterNear = () => waterMarks("near", 28, 5);  // ~0.3 % crest area
export const waterFar = () => waterMarks("far", 220, 30);  // ~2.5 % crest + glints, at 40 m tiles

/** Cloud sprite, 1024 x 512, three painted tones and a flat soft bottom, no outline.
 *  Ref cumulus: lit crown #f1f6fc-#fbfafd (L* 96-98, warm in haze #faedd7), mid #dadae9-#e5edf9, lavender-blue
 *  underside #b6c1f2 / #c7cedf / #d1d4e1 (L* 79-86) mostly in the bottom third, edge ramp 8-20 px at 1080p
 *  (median ~10), no dark rim in 9 of 11 clouds. Ours: one flat tone (#f0f0f0 = 83 % of the cloud), 4-5 px edge.
 *  Golden: use CLOUD_GOLD instead of multiplying the white sprite by #ffd6b8 (a tint cannot make the cool belly). */
export const CLOUD_DAY = { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" };
export const CLOUD_GOLD = { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" };
export const cloudHD = (seed: number, pal = CLOUD_DAY) => ctex(`cloudHD_${pal.lit}_${seed}`, 1024, 512, (g) => {
  const r = rng(seed * 7919 + 17); // own seed: ctex keys of equal length would otherwise share shapes
  const W = 1024, H = 512, base = 400;
  const n = 6 + Math.floor(r() * 4), lobes: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < n; i++) { // main row, biggest in the middle
    const t = (i + 0.5) / n, rad = (60 + 110 * Math.sin(Math.PI * t) ** 0.8) * U(r, 0.75, 1.15);
    lobes.push({ x: 150 + t * 724 + U(r, -30, 30), y: base - rad * U(r, 0.35, 0.65), r: rad });
  }
  for (let i = 0; i < Math.floor(n / 2); i++) { // crown
    const t = U(r, 0.25, 0.75), rad = U(r, 60, 110);
    lobes.push({ x: 150 + t * 724, y: base - 150 - rad * U(r, 0.3, 0.7), r: rad });
  }
  const layer = (dx: number, dy: number, k: number, col: string, blur: number) => {
    g.save(); g.filter = `blur(${blur}px)`; g.fillStyle = col; g.beginPath();
    for (const l of lobes) { const x = l.x + dx * l.r, y = l.y + dy * l.r; g.moveTo(x + l.r * k, y); g.arc(x, y, l.r * k, 0, TAU); }
    g.fill(); g.restore();
  };
  layer(0, 0, 1.0, pal.shade, 6);         // silhouette in the underside tone
  layer(-0.04, -0.12, 0.9, pal.mid, 8);   // mid band
  layer(-0.1, -0.26, 0.72, pal.lit, 10);  // sunlit crown, offset up-left
  g.globalCompositeOperation = "destination-in"; // flat, soft bottom
  const m = g.createLinearGradient(0, base - 18, 0, base + 6);
  m.addColorStop(0, "rgba(0,0,0,1)"); m.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = m; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "source-over";
});

/** Chain strand: 4 faces side by side (Strand uv: u = k / 4 around the tube), 1024 px = 2 m along (512 texels/m).
 *  Ref iron: blue-grey with a painted matcap-like bright band (#e3d5c6-#e8e7df, ~25-30 % of the area), mids
 *  #586076 / #8790a6, darks #282f41 (L* 19). Ours renders #040d16 / #050b1b (L* 3-5). */
export const chainHD = () => ctex("chainHD", 256, 1024, (g) => {
  // MAT pass: slate blue-grey (was saturated navy #262c3e / #5f6880). Only a fallback now: build.ts Strand builds
  // real link geometry for the chain material (lam("chainHD")), this map is used if anything else asks for it.
  const F = 64, P = 128; // face width, link pitch 0.25 m
  g.fillStyle = "#4a5160"; g.fillRect(0, 0, 256, 1024);
  for (let f = 0; f < 4; f++) {
    const cx = f * F + F / 2;
    for (let i = 0; i < 1024 / P; i++) {
      const cy = i * P + P / 2;
      if (i % 2 === 0) { // face-on link
        g.lineWidth = 15; g.strokeStyle = "#8a93a3"; g.beginPath(); g.ellipse(cx, cy, 22, 58, 0, 0, TAU); g.stroke();
        g.lineWidth = 2.5; g.strokeStyle = "#3a404d";
        for (const d of [-7.5, 7.5]) { g.beginPath(); g.ellipse(cx, cy, 22 + d, 58 + d, 0, 0, TAU); g.stroke(); }
        g.lineWidth = 5; g.strokeStyle = "#e4e6ea"; g.beginPath(); g.ellipse(cx, cy, 22, 58, 0, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
        g.fillStyle = "#fbfaf4"; g.beginPath(); g.arc(cx - 15, cy - 40, 2.5, 0, TAU); g.fill();
      } else { // edge-on link
        rr(g, cx - 8, cy - 62, 16, 124, 8); g.fillStyle = "#7d8696"; g.fill();
        g.strokeStyle = "#3a404d"; g.lineWidth = 2.5; g.stroke();
        g.fillStyle = "#d9dce3"; g.fillRect(cx - 5, cy - 52, 3, 104);
      }
    }
  }
});


// =============================================================================================================
// SETS pass (ghost-army-tanks): meadow, lane, mud, canvas, sandbags, crates, the road sign, lit window, archive.
// All painted flat-colour with soft blotches and sparse marks (bible L18: painted texture, no grain).
// =============================================================================================================

/** wrapped copy in y only */
const wrapY = (H: number, y: number, rad: number, fn: (y: number) => void) => { fn(y); if (y + rad > H) fn(y - H); if (y - rad < 0) fn(y + H); };

/** Normandy meadow, 1024 px = 4 m. Base a cooler, deeper green than the old lime (bible L7), broad soft light / dark
 *  drifts, clover patches (blue-green trefoils + white heads), buttercups, daisies, a few pink campions; tufts as
 *  soft two-tone ticks. Large-scale variation (stripes, worn tracks, field tints) comes from vertex colours. */
export const meadowHD = () => ctex("meadowHD", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#619650"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 22; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 90, 260), k = r();
    wrap2(S, S, x, y, rad * 1.5, (xx, yy) => blotch(g, xx, yy, rad, 1.5, k < 0.4 ? "136,190,74" : k < 0.75 ? "70,140,64" : "96,160,52", 0.15));
  }
  for (let i = 0; i < 26; i++) { // clover patches: cool blue-green trefoils
    const cx = U(r, 0, S), cy = U(r, 0, S), n = 14 + Math.floor(r() * 18), rad = U(r, 30, 70);
    for (let k = 0; k < n; k++) {
      const a = U(r, 0, TAU), d = rad * Math.sqrt(r()), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, s = U(r, 3.2, 5), rot = U(r, 0, TAU);
      const col = r() < 0.5 ? "rgba(58,128,72,0.75)" : "rgba(84,150,82,0.7)";
      wrap2(S, S, x, y, 14, (xx, yy) => {
        g.fillStyle = col;
        for (let j = 0; j < 3; j++) { const b = rot + (j * TAU) / 3; g.beginPath(); g.arc(xx + Math.cos(b) * s, yy + Math.sin(b) * s, s, 0, TAU); g.fill(); }
      });
      if (r() < 0.12) wrap2(S, S, x, y, 8, (xx, yy) => { g.fillStyle = "rgba(250,246,236,0.95)"; g.beginPath(); g.arc(xx + 6, yy - 6, 3.6, 0, TAU); g.fill(); g.fillStyle = "rgba(240,190,200,0.8)"; g.beginPath(); g.arc(xx + 6, yy - 7, 1.6, 0, TAU); g.fill(); });
    }
  }
  g.lineCap = "round";
  for (let i = 0; i < 1500; i++) { // tufts
    const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 8, 18), lean = U(r, -4, 4), light = r() < 0.42;
    wrap2(S, S, x, y, 22, (xx, yy) => {
      g.lineWidth = 2.2; g.strokeStyle = light ? "rgba(170,214,100,0.42)" : "rgba(52,112,44,0.42)";
      g.beginPath(); g.moveTo(xx - 3 + lean, yy - h); g.lineTo(xx, yy); g.lineTo(xx + 3 + lean, yy - h * 0.8); g.stroke();
    });
  }
  for (let i = 0; i < 46; i++) { // wildflowers ~3 per m2: buttercups, daisies, campions
    const x = U(r, 0, S), y = U(r, 0, S), k = r(), c = k < 0.45 ? "#f4cf35" : k < 0.85 ? "#f8f5ea" : "#e889b0";
    wrap2(S, S, x, y, 10, (xx, yy) => {
      g.fillStyle = "rgba(40,80,30,0.35)"; g.beginPath(); g.arc(xx + 1.5, yy + 2, 4.2, 0, TAU); g.fill();
      g.fillStyle = c; g.beginPath(); g.arc(xx, yy, 4, 0, TAU); g.fill();
      g.fillStyle = k < 0.45 ? "rgba(255,250,200,0.9)" : "rgba(240,180,50,0.95)"; g.beginPath(); g.arc(xx - 0.6, yy - 0.6, 1.4, 0, TAU); g.fill();
    });
  }
});

/** wet mud / earth of the river banks and steep faces, 1024 px = 4 m: brown with darker wet patches, sky-blue
 *  puddle glints, pebbles and a few tufts */
export const mudHD = () => ctex("mudHD", 1024, 1024, (g, r) => {
  const S = 1024;
  g.fillStyle = "#8a6c4c"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 60, 220), d = r() < 0.6;
    wrap2(S, S, x, y, rad * 1.6, (xx, yy) => blotch(g, xx, yy, rad, 1.6, d ? "80,56,40" : "176,146,104", d ? 0.32 : 0.28));
  }
  for (let i = 0; i < 9; i++) { // puddles: dark rim, sky reflection
    const x = U(r, 0, S), y = U(r, 0, S), rx = U(r, 30, 70), ry = rx * U(r, 0.35, 0.55);
    wrap2(S, S, x, y, rx + 6, (xx, yy) => {
      g.fillStyle = "rgba(70,48,34,0.6)"; g.beginPath(); g.ellipse(xx, yy, rx + 5, ry + 4, 0, 0, TAU); g.fill();
      const gr = g.createLinearGradient(xx, yy - ry, xx, yy + ry); gr.addColorStop(0, "#5a76a8"); gr.addColorStop(1, "#7f9cc8");
      g.fillStyle = gr; g.beginPath(); g.ellipse(xx, yy, rx, ry, 0, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(xx - rx * 0.5, yy - ry * 0.3, rx * 0.5, 2.5);
    });
  }
  for (let i = 0; i < 380; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), s = U(r, 2, 6), d = r() < 0.45, c = d ? "rgba(60,42,30,0.5)" : pick(r, ["rgba(214,196,164,0.85)", "rgba(190,170,140,0.85)"]);
    wrap2(S, S, x, y, 8, (xx, yy) => { g.fillStyle = c; g.beginPath(); g.ellipse(xx, yy, s, s * 0.7, 0, 0, TAU); g.fill(); });
  }
  g.lineCap = "round";
  for (let i = 0; i < 260; i++) {
    const x = U(r, 0, S), y = U(r, 0, S), h = U(r, 8, 16);
    wrap2(S, S, x, y, 20, (xx, yy) => { g.lineWidth = 2; g.strokeStyle = "rgba(96,130,52,0.55)"; g.beginPath(); g.moveTo(xx - 3, yy - h); g.lineTo(xx, yy); g.lineTo(xx + 3, yy - h * 0.8); g.stroke(); });
  }
});

/** dirt lane, 512 x 1536 px = 4 m across x 12 m along (128 px/m). Ruts at +-0.75 m, a grass crown down the middle,
 *  ragged grass verges with alpha (alphaTest) at the edges, puddles in the ruts, pebbles. u across, v along. */
export const laneHD = () => ctex("laneHD", 512, 1536, (g, r) => {
  const W = 512, H = 1536, m = (v: number) => v * 128, cx = W / 2;
  g.clearRect(0, 0, W, H);
  g.fillStyle = "#a98b66";
  g.beginPath(); g.moveTo(cx - m(1.55), 0);
  for (let y = 0; y <= H; y += 24) g.lineTo(cx - m(1.55) + Math.sin((y / H) * TAU * 3) * 6 + Math.sin((y / H) * TAU * 11) * 4, y);
  for (let y = H; y >= 0; y -= 24) g.lineTo(cx + m(1.55) + Math.sin((y / H) * TAU * 4 + 1) * 6 + Math.sin((y / H) * TAU * 13) * 4, y);
  g.closePath(); g.fill();
  g.save(); g.clip();
  for (let i = 0; i < 30; i++) { const x = U(r, 0, W), y = U(r, 0, H), rad = U(r, 40, 120), d = r() < 0.5; wrapY(H, y, rad, (yy) => blotch(g, x, yy, rad, 0.7, d ? "120,86,56" : "214,184,140", 0.3)); }
  for (const s of [-1, 1]) { // ruts
    const x = cx + s * m(0.75);
    const gr = g.createLinearGradient(x - m(0.3), 0, x + m(0.3), 0);
    gr.addColorStop(0, "rgba(110,78,50,0)"); gr.addColorStop(0.3, "rgba(110,78,50,0.45)"); gr.addColorStop(0.7, "rgba(110,78,50,0.45)"); gr.addColorStop(1, "rgba(110,78,50,0)");
    g.fillStyle = gr; g.fillRect(x - m(0.3), 0, m(0.6), H);
    g.strokeStyle = "rgba(90,62,40,0.35)"; g.lineWidth = 2;
    for (let k = 0; k < 5; k++) { const ox = U(r, -m(0.18), m(0.18)); g.beginPath(); g.moveTo(x + ox, 0); g.bezierCurveTo(x + ox + 6, H / 3, x + ox - 6, (2 * H) / 3, x + ox, H); g.stroke(); }
    g.fillStyle = "rgba(240,220,180,0.35)"; g.fillRect(x + s * m(0.33), 0, 3, H); // sunlit rut lip
  }
  for (let i = 0; i < 2; i++) { // puddles in the ruts: dark rim, deep sky reflection, one glint
    const s = i ? 1 : -1, x = cx + s * m(0.75), y = U(r, 160, H - 160), ry = U(r, 40, 80), rx = U(r, 13, 19);
    g.fillStyle = "rgba(80,56,38,0.75)"; g.beginPath(); g.ellipse(x, y, rx + 5, ry + 6, 0, 0, TAU); g.fill();
    const gr = g.createLinearGradient(0, y - ry, 0, y + ry); gr.addColorStop(0, "#5a76a8"); gr.addColorStop(1, "#7f9cc8");
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(235,245,255,0.55)"; g.fillRect(x - rx * 0.3, y - ry * 0.35, 2.5, ry * 0.35);
  }
  g.fillStyle = "#6ea443"; // grass crown between the ruts
  g.beginPath(); g.moveTo(cx - m(0.22), 0);
  for (let y = 0; y <= H; y += 16) g.lineTo(cx - m(0.2) + Math.sin((y / H) * TAU * 7) * 5 + U(r, -4, 4), y);
  for (let y = H; y >= 0; y -= 16) g.lineTo(cx + m(0.2) + Math.sin((y / H) * TAU * 6 + 2) * 5 + U(r, -4, 4), y);
  g.closePath(); g.fill();
  g.lineCap = "round";
  for (let i = 0; i < 520; i++) { // tufts on the crown, pebbles everywhere
    const crown = r() < 0.6, x = crown ? cx + U(r, -m(0.25), m(0.25)) : U(r, cx - m(1.5), cx + m(1.5)), y = U(r, 0, H);
    if (crown) { g.lineWidth = 2.2; g.strokeStyle = r() < 0.4 ? "rgba(170,214,100,0.6)" : "rgba(52,112,44,0.6)"; const h = U(r, 8, 16); g.beginPath(); g.moveTo(x - 3, y - h); g.lineTo(x, y); g.lineTo(x + 3, y - h * 0.8); g.stroke(); }
    else { g.fillStyle = r() < 0.5 ? "rgba(236,222,196,0.9)" : "rgba(110,80,56,0.55)"; g.beginPath(); g.ellipse(x, y, U(r, 2, 4.5), U(r, 1.5, 3), 0, 0, TAU); g.fill(); }
  }
  g.restore();
  for (let i = 0; i < 260; i++) { // verge tufts over the ragged edge
    const s = r() < 0.5 ? -1 : 1, x = cx + s * (m(1.55) + U(r, -10, 40)), y = U(r, 30, H - 30), h = U(r, 10, 22);
    g.lineWidth = 3; g.strokeStyle = r() < 0.4 ? "#8cc455" : "#4f9a3d";
    g.beginPath(); g.moveTo(x - 4, y - h); g.lineTo(x, y); g.lineTo(x + 4, y - h * 0.8); g.stroke();
  }
});

/** olive-drab tent canvas, 512 px = 2 m: panel seams every 0.5 m with stitching, soft stains, two sewn patches */
export const canvasHD = (col = "#76743f") => ctex("canvasHD" + col, 512, 512, (g, r) => {
  const S = 512;
  g.fillStyle = col; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 12; i++) { const x = U(r, 0, S), y = U(r, 0, S), rad = U(r, 40, 120), d = r() < 0.55; wrap2(S, S, x, y, rad * 1.3, (xx, yy) => blotch(g, xx, yy, rad, 1.3, d ? "60,58,30" : "190,186,120", d ? 0.18 : 0.14)); }
  for (let x = 0; x < S; x += 128) {
    g.fillStyle = "rgba(40,38,20,0.35)"; g.fillRect(x, 0, 4, S);
    g.fillStyle = "rgba(220,214,160,0.22)"; g.fillRect(x + 4, 0, 3, S);
    g.strokeStyle = "rgba(40,38,20,0.35)"; g.lineWidth = 1.2; g.setLineDash([5, 5]);
    g.beginPath(); g.moveTo(x + 12, 0); g.lineTo(x + 12, S); g.stroke(); g.setLineDash([]);
  }
  for (let i = 0; i < 2; i++) {
    const x = U(r, 30, S - 110), y = U(r, 30, S - 90), w = U(r, 50, 80), h = U(r, 40, 60);
    g.fillStyle = jit(r, col, 0.12, 6, 0.2); g.fillRect(x, y, w, h);
    g.strokeStyle = "rgba(40,38,20,0.5)"; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.strokeRect(x + 3, y + 3, w - 6, h - 6); g.setLineDash([]);
  }
});

/** burlap sandbag cloth, 256 px: tan with a coarse weave and a seam */
export const burlapHD = () => ctex("burlapHD", 256, 256, (g, r) => {
  g.fillStyle = "#b39a6c"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10; i++) blotch(g, U(r, 0, 256), U(r, 0, 256), U(r, 30, 80), 1.3, r() < 0.6 ? "110,86,56" : "220,200,160", 0.2);
  g.strokeStyle = "rgba(90,70,45,0.18)"; g.lineWidth = 1;
  for (let k = 0; k < 256; k += 5) { g.beginPath(); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.stroke(); }
  g.fillStyle = "rgba(80,60,40,0.4)"; g.fillRect(0, 120, 256, 6);
});

/** wooden supply crate side with a stencilled word (no unit marks), 512 x 256 */
export const crateHD = (label: string, col = "#9a7a4c") => ctex("crateHD" + label + col, 512, 256, (g, r) => {
  for (let i = 0; i < 4; i++) {
    g.fillStyle = jit(r, col, 0.06, 4, 0.1); g.fillRect(0, i * 64, 512, 64);
    for (let k = 0; k < 5; k++) grain(g, r, 512, U(r, 0, 512), i * 64 + U(r, 8, 56), U(r, 200, 480), 3, 1.5, "rgba(80,50,25,0.25)");
    g.fillStyle = "rgba(50,30,15,0.6)"; g.fillRect(0, i * 64, 512, 3);
  }
  g.fillStyle = "rgba(60,38,20,0.35)"; g.fillRect(0, 0, 26, 256); g.fillRect(486, 0, 26, 256);
  for (const x of [13, 499]) for (const y of [32, 224]) nail(g, x, y, 5);
  if (label) {
    g.fillStyle = "rgba(30,28,24,0.82)"; g.font = "bold 64px 'Arial Black', Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(label, 256, 128, 420);
  }
});

/** the road sign: cream enamel board, dark navy lettering, red border; "NORMANDIE" / "JUIN 1944" (bible T2:
 *  painted on the prop, readable at 1080 wide). 1024 x 480 = 1.3 x 0.61 m */
export const signHD = () => ctex("signHD", 1024, 480, (g, r) => {
  const W = 1024, H = 480;
  g.fillStyle = "#f2e8cf"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) blotch(g, U(r, 0, W), U(r, 0, H), U(r, 40, 120), 1.6, "150,120,80", 0.08);
  g.strokeStyle = "#b8352f"; g.lineWidth = 22; rr(g, 26, 26, W - 52, H - 52, 30); g.stroke();
  g.strokeStyle = "#1f2c5c"; g.lineWidth = 5; rr(g, 46, 46, W - 92, H - 92, 22); g.stroke();
  g.fillStyle = "#1f2c5c"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "900 148px 'Arial Black', 'Arial', sans-serif";
  g.fillText("NORMANDIE", W / 2, 196, W - 130);
  g.fillRect(W / 2 - 300, 288, 600, 6);
  g.font = "bold 92px 'Arial', sans-serif";
  g.fillText("JUIN 1944", W / 2, 368);
  for (let i = 0; i < 26; i++) { // chipped enamel at the rim
    const edge = r() < 0.5, x = edge ? U(r, 0, W) : (r() < 0.5 ? U(r, 0, 60) : U(r, W - 60, W)), y = edge ? (r() < 0.5 ? U(r, 0, 50) : U(r, H - 50, H)) : U(r, 0, H), s = U(r, 3, 9);
    g.fillStyle = "rgba(90,70,55,0.55)"; g.beginPath(); g.ellipse(x, y, s, s * 0.7, U(r, 0, 3), 0, TAU); g.fill();
  }
});

/** red / white striped boom pole, 64 x 512 (four 0.5 m stripes on a 2 m tile) */
export const stripeHD = () => ctex("stripeHD", 64, 512, (g) => {
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#f3efe6" : "#c8322f"; g.fillRect(0, i * 128, 64, 128); }
  g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(8, 0, 8, 512);
});

/** the warm lit window of the night house: lamp-lit room gradient, a lamp silhouette, half-drawn curtains, mullions.
 *  For a MeshBasicMaterial with colour > 1 (bloom) */
export const litWindowHD = () => ctex("litWindowHD", 256, 360, (g) => {
  const W = 256, H = 360;
  const gr = g.createRadialGradient(150, 200, 10, 150, 200, 260);
  gr.addColorStop(0, "#fff0c0"); gr.addColorStop(0.45, "#ffc66e"); gr.addColorStop(1, "#c9783a");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(120,60,30,0.55)"; g.fillRect(0, 270, W, 90); // back of a sofa
  g.fillStyle = "#4a2a1c"; // lamp silhouette: shade + stem + base
  g.beginPath(); g.moveTo(150, 120); g.lineTo(196, 120); g.lineTo(214, 176); g.lineTo(132, 176); g.closePath(); g.fill();
  g.fillRect(170, 176, 7, 120); g.fillRect(150, 292, 48, 10);
  g.fillStyle = "rgba(255,250,220,0.9)"; g.fillRect(140, 172, 66, 5);
  for (const s of [0, 1]) { // curtains
    g.fillStyle = "#b0563c";
    g.beginPath();
    if (!s) { g.moveTo(0, 0); g.lineTo(70, 0); g.quadraticCurveTo(40, 170, 58, 360); g.lineTo(0, 360); }
    else { g.moveTo(W, 0); g.lineTo(W - 52, 0); g.quadraticCurveTo(W - 30, 170, W - 44, 360); g.lineTo(W, 360); }
    g.closePath(); g.fill();
    g.fillStyle = "rgba(60,20,10,0.35)"; for (let k = 0; k < 4; k++) g.fillRect(s ? W - 40 + k * 10 : 6 + k * 14, 0, 3, H);
  }
  g.fillStyle = "#f2e6d0"; g.fillRect(W / 2 - 5, 0, 10, H); g.fillRect(0, H * 0.45 - 5, W, 10);
});
/** soft blue TV glow (additive overlay on the lit window) */
export const tvGlowHD = () => ctex("tvGlowHD", 128, 128, (g) => {
  const gr = g.createRadialGradient(40, 92, 2, 40, 92, 70);
  gr.addColorStop(0, "rgba(170,210,255,1)"); gr.addColorStop(0.5, "rgba(80,130,255,0.45)"); gr.addColorStop(1, "rgba(40,80,200,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

/** archive wall: cream plaster above a dark green painted wainscot with a dado rail, 1024 x 768 = 4 x 3 m */
export const officeWallHD = () => ctex("officeWallHD", 1024, 768, (g, r) => {
  const W = 1024, H = 768, m = (v: number) => v * 256;
  g.fillStyle = "#c9b98e"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) blotch(g, U(r, 0, W), U(r, 0, H - m(1)), U(r, 50, 160), 1.4, r() < 0.6 ? "120,100,70" : "240,230,200", 0.12);
  const wy = H - m(1.0);
  g.fillStyle = "#3f5a46"; g.fillRect(0, wy, W, H - wy);
  for (let x = 0; x < W; x += m(0.6)) { // panels
    g.strokeStyle = "rgba(20,35,25,0.6)"; g.lineWidth = 3; g.strokeRect(x + 14, wy + 24, m(0.6) - 28, H - wy - 50);
    g.strokeStyle = "rgba(160,190,160,0.25)"; g.lineWidth = 2; g.strokeRect(x + 17, wy + 27, m(0.6) - 34, H - wy - 56);
  }
  g.fillStyle = "#5a3a22"; g.fillRect(0, wy - 10, W, 16); g.fillStyle = "rgba(255,230,190,0.3)"; g.fillRect(0, wy - 10, W, 3);
  g.fillStyle = "#4a2f1c"; g.fillRect(0, H - 26, W, 26);
});
/** a pinned map: fields, a river, a dashed arrow (no real unit marks), 512 x 384 */
export const mapHD = () => ctex("mapHD", 512, 384, (g, r) => {
  g.fillStyle = "#efe2c0"; g.fillRect(0, 0, 512, 384);
  for (let i = 0; i < 26; i++) { g.fillStyle = pick(r, ["rgba(140,170,100,0.35)", "rgba(190,170,110,0.3)", "rgba(120,160,90,0.3)"]); g.fillRect(U(r, 0, 470), U(r, 0, 340), U(r, 30, 90), U(r, 24, 70)); }
  g.strokeStyle = "#4f7fc0"; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 230); g.bezierCurveTo(140, 190, 300, 290, 512, 220); g.stroke();
  g.strokeStyle = "#7a5a3a"; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(U(r, 0, 512), 0); g.lineTo(U(r, 0, 512), 384); g.stroke(); }
  g.strokeStyle = "#c0302c"; g.lineWidth = 5; g.setLineDash([12, 9]); g.beginPath(); g.moveTo(90, 330); g.quadraticCurveTo(160, 250, 140, 170); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#c0302c"; g.beginPath(); g.moveTo(140, 150); g.lineTo(128, 178); g.lineTo(154, 176); g.closePath(); g.fill();
  for (let i = 0; i < 7; i++) { g.strokeStyle = "#2a3a6a"; g.lineWidth = 3; g.strokeRect(U(r, 220, 460), U(r, 40, 180), 20, 12); }
  g.strokeStyle = "rgba(60,40,20,0.6)"; g.lineWidth = 6; g.strokeRect(3, 3, 506, 378);
  g.fillStyle = "#c83a32"; for (const [x, y] of [[14, 14], [498, 14], [14, 370], [498, 370]]) { g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); }
});
/** wall calendar: a landscape picture above a month grid, 256 x 384 */
export const calendarHD = () => ctex("calendarHD", 256, 384, (g) => {
  g.fillStyle = "#f6f0e2"; g.fillRect(0, 0, 256, 384);
  const gr = g.createLinearGradient(0, 0, 0, 150); gr.addColorStop(0, "#7fb0e0"); gr.addColorStop(1, "#d9c78a");
  g.fillStyle = gr; g.fillRect(14, 14, 228, 140);
  g.fillStyle = "#5c8a46"; g.beginPath(); g.moveTo(14, 154); g.lineTo(14, 110); g.quadraticCurveTo(120, 80, 242, 120); g.lineTo(242, 154); g.fill();
  g.fillStyle = "#b8352f"; g.font = "bold 34px Arial"; g.textAlign = "center"; g.fillText("1946", 128, 196);
  g.strokeStyle = "rgba(40,40,40,0.5)"; g.lineWidth = 1.5;
  for (let r0 = 0; r0 < 5; r0++) for (let c = 0; c < 7; c++) g.strokeRect(18 + c * 31, 214 + r0 * 32, 31, 32);
  g.strokeStyle = "#c0302c"; g.lineWidth = 3;
  for (let i = 0; i < 9; i++) { const x = 18 + (i % 7) * 31, y = 214 + Math.floor(i / 7) * 32; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + 27, y + 28); g.stroke(); }
});
/** row of box-file spines (shelf filler), 512 x 256: muted greens, buffs, maroons with label windows */
export const spinesHD = () => ctex("spinesHD", 512, 256, (g, r) => {
  g.fillStyle = "#2a1c14"; g.fillRect(0, 0, 512, 256);
  let x = 0;
  while (x < 512) {
    const w = U(r, 34, 58), h = U(r, 200, 250), c = pick(r, ["#5b6b48", "#b8a070", "#7a3b32", "#4a5a6e", "#a88b58", "#6b5a40"]);
    g.fillStyle = jit(r, c, 0.1, 5, 0.1); g.fillRect(x + 1, 256 - h, w - 2, h);
    g.fillStyle = "rgba(255,240,210,0.15)"; g.fillRect(x + 3, 256 - h, 4, h);
    g.fillStyle = "#efe6cf"; g.fillRect(x + w * 0.2, 256 - h + 30, w * 0.6, 40);
    g.fillStyle = "rgba(30,30,30,0.6)"; for (let k = 0; k < 3; k++) g.fillRect(x + w * 0.26, 256 - h + 38 + k * 10, w * 0.48, 3);
    g.fillStyle = "#2a1c14"; g.beginPath(); g.arc(x + w / 2, 256 - h + 110, 6, 0, TAU); g.fill();
    x += w;
  }
});
/** four-drawer filing cabinet front, 256 x 512 */
export const cabinetHD = () => ctex("cabinetHD", 256, 512, (g) => {
  g.fillStyle = "#6f7a62"; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 4; i++) {
    const y = 10 + i * 125;
    g.fillStyle = "#7c876e"; g.fillRect(12, y, 232, 115);
    g.strokeStyle = "rgba(30,35,25,0.6)"; g.lineWidth = 3; g.strokeRect(12, y, 232, 115);
    g.fillStyle = "rgba(255,255,240,0.2)"; g.fillRect(14, y + 2, 228, 4);
    g.fillStyle = "#efe6cf"; g.fillRect(98, y + 18, 60, 28); g.strokeStyle = "#cfc4a0"; g.strokeRect(98, y + 18, 60, 28);
    g.fillStyle = "#c9c2a8"; g.fillRect(93, y + 62, 70, 16); g.fillStyle = "rgba(30,30,25,0.6)"; g.fillRect(93, y + 74, 70, 4);
  }
});
/** front panel of the field radio: a dial, a meter, knobs, olive case */
export const radioHD = () => ctex("radioHD", 256, 192, (g) => {
  g.fillStyle = "#5d6440"; g.fillRect(0, 0, 256, 192);
  g.fillStyle = "#2e3324"; g.fillRect(12, 12, 232, 168);
  g.fillStyle = "#f2e2b0"; g.beginPath(); g.arc(70, 76, 40, 0, TAU); g.fill();
  g.strokeStyle = "#2a2a2a"; g.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = Math.PI + (i * Math.PI) / 11; g.beginPath(); g.moveTo(70 + Math.cos(a) * 30, 76 + Math.sin(a) * 30); g.lineTo(70 + Math.cos(a) * 38, 76 + Math.sin(a) * 38); g.stroke(); }
  g.strokeStyle = "#c0302c"; g.lineWidth = 3; g.beginPath(); g.moveTo(70, 76); g.lineTo(96, 50); g.stroke();
  g.fillStyle = "#cfe6c0"; g.fillRect(140, 40, 90, 46); g.strokeStyle = "#111"; g.strokeRect(140, 40, 90, 46);
  for (const [x, y, s] of [[50, 146, 16], [100, 146, 12], [150, 146, 16], [200, 146, 12]]) { g.fillStyle = "#151515"; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.fillStyle = "#9a9a9a"; g.fillRect(x - 1.5, y - s, 3, s); }
});

/** Normandy rubble-stone wall (warm limestone courses), w x h metres at `px` per metre, for house walls */
export const rubbleHD = (key: string, wm: number, hm: number) => {
  const PX = Math.min(64, 2048 / Math.max(wm, hm)), W = Math.round(wm * PX), H = Math.round(hm * PX);
  return ctex("rubbleHD" + key, W, H, (g, r) => {
    g.fillStyle = "#9c8c70"; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; ) {
      const ch = PX * U(r, 0.2, 0.32);
      for (let x = -U(r, 0, PX * 0.3); x < W; ) {
        const w = PX * U(r, 0.28, 0.6);
        g.fillStyle = jit(r, pick(r, ["#d9c9a6", "#cdbb95", "#e2d4b4", "#c4b089", "#d4bf98"]), 0.08, 5, 0.15);
        rr(g, x + 2, y + 2, w - 4, ch - 4, 6); g.fill();
        g.fillStyle = "rgba(255,250,235,0.2)"; g.fillRect(x + 5, y + 2, w - 10, 3);
        g.fillStyle = "rgba(80,60,40,0.15)"; g.fillRect(x + 5, y + ch - 6, w - 10, 3);
        x += w;
      }
      y += ch;
    }
    for (let i = 0; i < 10; i++) blotch(g, U(r, 0, W), U(r, 0, H), PX * U(r, 0.5, 1.5), 1.3, "90,80,50", 0.1);
  });
};

/** a 48-star flag of 1944 (the camp's own flag; never an enemy one), 512 x 320 */
export const usFlagHD = () => ctex("usFlagHD", 512, 320, (g) => {
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f0e6" : "#c8323a"; g.fillRect(0, (i * 320) / 13, 512, 320 / 13 + 1); }
  g.fillStyle = "#2c3a7a"; g.fillRect(0, 0, 220, (7 * 320) / 13);
  g.fillStyle = "#f4f0e6";
  for (let r0 = 0; r0 < 6; r0++) for (let c = 0; c < 8; c++) { g.beginPath(); g.arc(16 + c * 26.5, 14 + r0 * 27, 5, 0, TAU); g.fill(); }
});

/** apple-tree canopy: leaf green with small red / yellow apples (Normandy orchards) */
export const appleLeafHD = () => ctex("appleLeafHD", 256, 128, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#74b84a"); gr.addColorStop(0.45, "#5aa53e"); gr.addColorStop(1, "#43883a");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 40; i++) { const x = U(r, 0, 256), y = U(r, 10, 118); g.fillStyle = y < 64 ? "rgba(225,255,170,0.2)" : "rgba(20,70,30,0.2)"; g.beginPath(); g.arc(x, y, U(r, 5, 12), 0, TAU); g.fill(); }
  for (let i = 0; i < 34; i++) { const x = U(r, 4, 252), y = U(r, 20, 116), c = r() < 0.7 ? "#d8432f" : "#e8c040"; g.fillStyle = c; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(x - 1.5, y - 2, 1.5, 1.5); }
});
/** hawthorn hedge foliage: deep blue-green with sparse white blossom and darker clumps (bocage) */
export const hedgeLeafHD = (k: number) => ctex("hedgeLeafHD" + k, 256, 128, (g, r) => {
  const base = ["#3f8c3e", "#4a9638", "#37813f"][k % 3];
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#" + new THREE.Color(base).offsetHSL(0.01, 0.02, 0.07).getHexString()); gr.addColorStop(0.5, base); gr.addColorStop(1, "#" + new THREE.Color(base).offsetHSL(-0.01, 0, -0.07).getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 60; i++) {
    const x = U(r, 0, 256), y = U(r, 8, 120), rad = U(r, 4, 10), light = y < 64 ? r() < 0.7 : r() < 0.25;
    g.strokeStyle = light ? "rgba(210,250,160,0.25)" : "rgba(15,55,30,0.25)"; g.lineWidth = 2.5; g.lineCap = "round";
    g.beginPath(); g.arc(x, y + rad * 0.6, rad, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  }
  if (k === 0) for (let i = 0; i < 26; i++) { const x = U(r, 2, 254), y = U(r, 10, 90); g.fillStyle = "rgba(250,248,236,0.9)"; g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); }
});
