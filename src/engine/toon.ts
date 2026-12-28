// Our own flat 2D cartoon cast for the ghost-army short (GIs in M1 helmets, two locals on bicycles, a spy, enemy
// observers in silhouette, a burglar, a bird and a cow) + 2D effect cards, drawn on a canvas.
// Construction (research/breakdown/animation-characters.md, STYLE-BIBLE A1-A15): near-white superellipse heads,
// W/H 1.13, 3.55 skull-heights crown to sole, bean torsos, single-stroke limbs ~0.04 x head width ending in ink-dot
// hands, a thick-thin plum outline (4.8 % of head width, ~2.6x thicker down and away from the light), almost no
// painted shading on faces (the card shader tints by the scene light), pose-to-pose faces (no tweening).
// Arms are posed by HAND TARGETS (final canvas units, from cast.ts projecting world points onto the card), solved
// with a 2-bone rubber-hose IK, so hands land on tank handles, hoses, brushes, keys and binoculars.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#4a3846";
export const SKIN = "#fff4ec";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.985, 0.955, 0.95]; // faces stay flat (A6: |L-R| <= 3 %): a faint far-edge rim only
const SH_CLOTH: C3 = [0.72, 0.74, 0.8];
const SH_FELT: C3 = [0.66, 0.66, 0.74];

export type Build = "adult" | "stout" | "kid";
export type Hat = "m1" | "beret" | "cap" | "fedora" | "beanie" | "hair" | "top" | "bowler" | "bonnet" | "tricorne" | "crown" | "pouf" | "hard" | "scarf" | null;
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: Hat; belt?: string | null; buttons?: string;
  moustache?: string; skin?: string; cap?: string; hair?: string; build?: Build;
  /** M1 helmet colour; band = white helmet band (the guard) */
  helmet?: string; band?: string;
  /** rifle slung on the back (never aimed) */
  sling?: boolean;
  /** canvas leggings on the lower legs */
  leggings?: string;
  /** neckerchief colour (local B) */
  neck?: string;
  /** long coat colour (spy): the torso runs down to the knees */
  coat?: string;
  /** striped jumper (burglar) + eye mask + sack */
  stripes?: string; mask?: boolean; sack?: boolean;
  /** headphones (radio operator) */
  phones?: boolean;
  /** hair colour seen from behind / under hats */
  hairCol?: string;
  /** chest pockets (field jacket) */
  pockets?: boolean;
  /** hat band colour (top hat / bowler / bonnet ribbon) */
  hatBand?: string;
  /** mutton-chop sideburns colour */
  chops?: string;
  /** OTIS r2: waistcoat colour (shows in the open frock coat), shirt sleeves rolled to the elbow (workshop) */
  vest?: string; rolled?: boolean;
  /** MONTGOLFIER: powdered wig colour (side curls + queue, drawn under any hat) */
  wig?: string;
  /** CRYSTAL: spectacles (frame colour), drawn over the eyes */
  glasses?: string;
  /** LAKE: headlamp lens colour on a hard hat; big work gloves (colour) instead of bare hands */
  lamp?: string; gloves?: string;
  /** WHALE: a thin necktie (colour) under the chin; a woollen plaid (line colour) over the jacket */
  tie?: string; plaid?: string;
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

// ---------------- palettes and outfits ----------------
export const OD = "#77784a", KHAKI = "#b4a07a", LEGGING = "#e8dcb8", BOOT = "#6e4526", HELMET = "#5d6438";
/** four skin tones, the first near-white like the references' heads */
export const SKINS = ["#fff4ec", "#fde2c8", "#e7bb92", "#ab744f"];
const HAIRS = ["#4a3426", "#2a201a", "#7a4a2a", "#1e1a1c"];

/** a GI: olive-drab field jacket, khaki trousers, canvas leggings, brown boots, M1 helmet; no rank or unit marks */
export const gi = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { jacket: OD, pants: KHAKI, boots: BOOT, hat: "m1", helmet: HELMET, leggings: LEGGING, belt: "#a6976a",
    buttons: "#4c4d2e", skin: SKINS[v % 4], hairCol: HAIRS[v % 4], pockets: true };
  if (v % 5 === 1) o.moustache = "#4a3426";
  return { ...o, ...extra };
};
export const GUARD = (): Outfit => gi(1, { band: "#f4f2ea", sling: true, moustache: undefined });
export const LOCAL_A: Outfit = { jacket: "#3f70bd", pants: "#4a4038", boots: "#3a2a20", hat: "beret", cap: "#2b2d3c", moustache: "#3a2a20",
  skin: SKINS[0], hairCol: "#3a2a20", buttons: "#2c4e86" };
export const LOCAL_B: Outfit = { jacket: "#9a8461", pants: "#55504a", boots: "#4a3426", hat: "cap", cap: "#6d6352", neck: "#d6382f",
  skin: SKINS[1], hairCol: "#7a4a2a", buttons: "#5e4f37" };
export const SPY: Outfit = { jacket: "#8c8676", pants: "#4d4a48", boots: "#2f2a2a", hat: "fedora", cap: "#80838b", coat: "#8c8676",
  skin: SKINS[0], hairCol: "#2a201a", belt: "#6a6455", buttons: "#4a463c" };
export const OBSERVER = (v = 0): Outfit => ({ jacket: "#323b4c", pants: "#283041", boots: "#1d2230", hat: "m1", helmet: v % 2 ? "#2a3140" : "#2e3546",
  skin: "#3e4759", hairCol: "#262c38", belt: "#262c38" });
export const BURGLAR: Outfit = { jacket: "#2c2f3d", pants: "#2a2a33", boots: "#1f1d22", hat: "beanie", cap: "#2b2b36", stripes: "#f0ece0",
  mask: true, sack: true, skin: SKINS[0], hairCol: "#2a201a" };
export const RADIO_OP = (): Outfit => gi(2, { hat: "hair", hair: "#4a3426", phones: true });
/** template soldier kept for older callers: a GI */
export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => gi(v, extra);

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  /** inverse of P: a final canvas point into the current rotated frame */
  U(q: P2): P2 {
    if (!this.rot) return q;
    const r = this.rot, a = -r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    const x = q[0] - dx, y = q[1] - dy;
    return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM). */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (straps, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

export const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head (A2): W/H 1.13, round crown, slightly fuller jaw, a small bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.885 + 0.05 * (rnd(seed, 1) - 0.5)),
  nTop: 1.95 + 0.25 * (rnd(seed, 2) - 0.5), nBot: 2.25 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.08 + 0.05 * (rnd(seed, 4) - 0.5),
  asym: (0.04 + 0.03 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(6 * (rnd(seed, 7) - 0.5)), noise: 0.007, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick" | "strain" | "think" | "doubt" | "squint" | "wideGrin" | "proud" | "sneak" | "happy" | "focus" | "wink";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral" | "up";
export type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick" | "teethWide" | "bleh";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind; brow2 = the front eye's brows */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK; brow2?: [number, number] }> = {
  neutral: { eye: ["dot", "dot"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
  strain: { eye: ["squeeze", "squeeze"], brow: [5, -2], mouth: "teethWide" },
  think: { eye: ["up", "up"], brow: [-4, -6], mouth: "dash" },
  doubt: { eye: ["lid", "dot"], brow: [4, 0], brow2: [-6, -8], mouth: "frown" },
  squint: { eye: ["dash", "dash"], brow: [4, 2], mouth: "dash" },
  wideGrin: { eye: ["dot", "dot"], brow: [-5, -4], mouth: "teethWide" },
  proud: { eye: ["happy", "happy"], brow: [-2, -3], mouth: "smirk" },
  sneak: { eye: ["lid", "lid"], brow: [4, -2], mouth: "smirk" },
  wink: { eye: ["dot", "happy"], brow: [-3, 2], brow2: [-6, -5], mouth: "grin" },
  happy: { eye: ["dot", "dot"], brow: [-3, -3], mouth: "smileWide" },
  focus: { eye: ["small", "small"], brow: [4, 0], mouth: "dash" },
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" || k === "up" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" && k !== "dash" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, lookY: number, skin: string) => {
  const lx = x + look * 3 * u, ly = ey + lookY * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ly, 3.9 * u, 5.4 * u, INK, 0); break;
    case "up": p.ell(lx + side * 0.5 * u, ey - 4 * u, 3.6 * u, 5 * u, INK, 0); break;
    case "small": p.ell(lx, ly, 3 * u, 4.2 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360); p.stroke([[x - 11 * u, ey], [x + 11 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 2 * u * k, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 8 * u * k, 10 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "teethWide": {
      const w = 19 * u * k, h = 7.5 * u;
      p.poly(rrect(mx - w, my - h, mx + w, my + h, 5 * u), WHITE, 3 * u);
      p.stroke([[mx - w + 1.5 * u, my], [mx + w - 1.5 * u, my]], 1.6 * u);
      for (const j of [-2, -1, 0, 1, 2]) p.stroke([[mx + j * 0.36 * w, my - h + 1.5 * u], [mx + j * 0.36 * w, my + h - 1.5 * u]], 1.5 * u);
      break;
    }
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
    case "bleh": // LAKE: a "yuck" mouth: wide open, the tongue hanging out over the chin
      dmouth(p, mx, my - 2 * u, 12 * u * k, 8 * u, u);
      p.ell(mx + 1 * u, my + 9 * u, 6.5 * u * k, 11 * u, TONGUE, 2.6 * u); p.stroke([[mx + 1 * u, my + 3 * u], [mx + 1 * u, my + 14 * u]], 1.4 * u, "#b84a58");
      break;
  }
};

export type FaceO = { expr: Expr; look?: number; lookY?: number; lid?: number; mouth?: MouthK };
/** front / 3-4 face. u = 1 % of the head width W. Eyes 26u apart, brows ~18u up, mouth 20u down, slid toward the facing side. */
const faceFront = (p: Pen, cx: number, cy: number, W: number, fo: FaceO, facing: number, brim: boolean, o: Outfit) => {
  const u = W / 100, F = FACE[fo.expr], fx = cx + 7 * u * facing, skin = o.skin ?? SKIN, lid = fo.lid ?? 0, look = fo.look ?? 0, lookY = fo.lookY ?? 0;
  const ex = (F.eye[0] === "shock" ? 12 : 13) * u, ey = cy;
  if (o.mask) p.poly(rrect(fx - 31 * u, ey - 9 * u, fx + 31 * u, ey + 8 * u, 7 * u), INK, 0);
  for (const side of [-1, 1]) {
    const x = fx + side * ex, front = facing ? side === facing : side > 0;
    const kind = eyeKind(F.eye[front ? 1 : 0], lid);
    if (o.mask) {
      const big = kind === "shock" || kind === "shockHalf", shut = kind === "dash" || kind === "happy" || kind === "squeeze";
      if (shut) p.stroke([[x - 7 * u, ey], [x + 7 * u, ey]], 3 * u, WHITE);
      else { p.ell(x, ey, (big ? 9 : 7) * u, (big ? 8 : 5.5) * u, WHITE, 0); p.dot(x + look * 2.5 * u, ey + 0.5 * u, (big ? 2.4 : 2.8) * u); }
    } else eye(p, kind, x, ey, u, side, look, lookY, skin);
    const [dI, dO] = front && F.brow2 ? F.brow2 : F.brow, by = ey - (brim ? 15 : 19) * u;
    if (kind === "shock" || kind === "shockHalf") { if (!brim) p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u); }
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u, o.mask ? "#5a5866" : INK);
  }
  if (o.glasses) {
    for (const side of [-1, 1]) p.arc(fx + side * ex, ey, 14.5 * u, 14.5 * u, 0, 360, 3 * u, o.glasses);
    p.stroke([[fx - ex + 14 * u, ey - 1 * u], [fx + ex - 14 * u, ey - 1 * u]], 3 * u, o.glasses);
    for (const side of [-1, 1]) p.stroke([[fx + side * (ex + 14 * u), ey - 2 * u], [fx + side * (ex + 24 * u), ey - 4 * u]], 2.6 * u, o.glasses);
  }
  const mx = cx + 8 * u * facing, my = cy + 21 * u;
  mouth(p, fo.mouth ?? F.mouth, mx, my, u);
  if (o.moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 13 * u], [mx + s * 16 * u, cy + 15.5 * u], 5 * u, 1.6 * u, o.moustache);
  if (fo.expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 14 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge */
const faceSide = (p: Pen, hx: number, hy: number, W: number, fo: FaceO, brim: boolean, o: Outfit) => {
  const u = W / 100, F = FACE[fo.expr], ex = hx + 27 * u, ey = hy, lid = fo.lid ?? 0, skin = o.skin ?? SKIN;
  const kind = eyeKind(F.eye[1], lid);
  if (o.mask) p.poly(rrect(hx + 8 * u, ey - 9 * u, hx + 48 * u, ey + 8 * u, 6 * u), INK, 0);
  if (o.mask && kind !== "dash" && kind !== "happy" && kind !== "squeeze") { p.ell(ex, ey, 6.5 * u, 5.5 * u, WHITE, 0); p.dot(ex + 2 * u, ey + 0.5 * u, 2.6 * u); }
  else eye(p, kind, ex, ey, u, 1, 0.6, fo.lookY ?? 0, skin);
  const by = ey - (brim ? 15 : 19) * u, [dI, dO] = F.brow2 ?? F.brow;
  if (kind === "shock" || kind === "shockHalf") { if (!brim) p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u); }
  else taper(p, [ex + 8 * u, by + dI * u], [ex - 7 * u, by - u + dO * u], 5 * u, 2.5 * u, o.mask ? "#5a5866" : INK);
  if (o.glasses) { p.arc(ex, ey, 13 * u, 13 * u, 0, 360, 3 * u, o.glasses); p.stroke([[ex - 13 * u, ey - 2 * u], [hx - 20 * u, ey - 4 * u]], 2.6 * u, o.glasses); }
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);
  mouth(p, fo.mouth ?? F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
  if (o.moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + 16 * u], 4.5 * u, 1.6 * u, o.moustache);
  if (fo.expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
type HeadView = "front" | "side" | "back";
/** the part of a head contour above `cut`, as one contiguous run, scaled sx about cx and sy about the cut line */
const dome = (hp: P2[], cx: number, cut: number, sx: number, sy: number, dy = 0): P2[] => {
  const keep = (q: P2) => q[1] < cut, n = hp.length;
  const start = Math.max(0, hp.findIndex((q, i) => keep(q) && !keep(hp[(i + n - 1) % n])));
  return [...hp.slice(start), ...hp.slice(0, start)].filter(keep).map(([x, y]) => [cx + (x - cx) * sx, cut + (y - cut) * sy + dy] as P2);
};

const hatOn = (p: Pen, o: Outfit, hp0: P2[], H: Blob, cx: number, hc0: number, light: number, seed: number, facing: number, view: HeadView, lift: number, dx = 0, tilt = 0) => {
  if (!o.hat) return;
  if (dx || tilt) { // OTIS r2: the hat held off the head (waved, swept): shift + turn about its brim centre, in final canvas space
    const [px, py] = p.P(cx, hc0 - H.b + 0.4 * H.b - lift), g = p.g;
    g.save(); g.translate(px + dx, py); g.rotate(rad(tilt)); g.translate(-px, -py);
    hatOn(p, o, hp0, H, cx, hc0, light, seed, facing, view, lift);
    g.restore();
    return;
  }
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, ow = 0.85 * 5 * u, thick = thickAngle(light);
  const hc = hc0 - lift, crown = hc - H.b, hp = lift ? hp0.map(([x, y]) => [x, y - lift] as P2) : hp0;
  const side = view === "side", back = view === "back";
  const a = H.rot, deg = (a * 180) / Math.PI;
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  if (o.hat === "m1") {
    const col = o.helmet ?? HELMET, cut = hc - (back ? 4 : 19) * u;
    const d = dome(hp, cx, cut, 1.1, 1.3, -1.5 * u);
    if (d.length < 3) return;
    p.shadedFill(d, col, mul(col, SH_FELT), light, H.a * 1.1, 0.35);
    if (o.band) p.clip(d, () => p.poly([[cx - W, cut - 12 * u], [cx + W, cut - 12 * u], [cx + W, cut - 4 * u], [cx - W, cut - 4 * u]], o.band!, 0));
    p.inkRing(d, ow * 0.95, thick);
    const rx = Math.max(Math.abs(d[0][0] - cx), Math.abs(d[d.length - 1][0] - cx)) * (side ? 1.12 : 1.05);
    p.ell(cx + (side ? 3 * u : 0), cut, rx, (side ? 3 : 3.6) * u, shade(col, 0.8), ow * 0.7, 0, 360, deg);
    if (view === "front") { // chin strap
      const sx = rx * 0.86, st: P2[] = [...curve([cx - sx, cut + 2 * u], [cx - 0.38 * W, hc + 0.62 * H.b], [cx - 0.12 * W, hc + 0.99 * H.b], 6),
        ...curve([cx + 0.12 * W, hc + 0.99 * H.b], [cx + 0.38 * W, hc + 0.62 * H.b], [cx + sx, cut + 2 * u], 6)];
      p.stroke(st, 3.6 * u, INK); p.stroke(st, 1.8 * u, "#cdbb8e");
    } else if (side) {
      const st = curve([cx - 0.08 * W, cut + 2 * u], [cx - 0.02 * W, hc + 0.6 * H.b], [cx + 0.1 * W, hc + 0.98 * H.b], 6);
      p.stroke(st, 3.6 * u, INK); p.stroke(st, 1.8 * u, "#cdbb8e");
    }
  } else if (o.hat === "hard") {
    // LAKE: a rounded safety helmet: dome with a centre ridge, a rim all round, a short peak in front, optional headlamp (o.lamp)
    const col = o.cap ?? "#f2c230", cut = hc - (back ? 6 : 24) * u;
    const d = dome(hp, cx, cut, 1.1, 1.28, -1.5 * u);
    if (d.length < 3) return;
    p.shadedFill(d, col, mul(col, SH_FELT), light, H.a * 1.1, 0.35);
    const hi = mul(col, [1.16, 1.16, 1.16]), lo = shade(col, 0.7);
    p.clip(d, () => {
      if (side) p.ell(cx - 12 * u, cut - 0.5 * HH, 26 * u, 6 * u, hi, 0, 0, 360, -8);
      else {
        p.poly([[cx - 8 * u, hc - 2 * HH], [cx + 8 * u, hc - 2 * HH], [cx + 8 * u, cut], [cx - 8 * u, cut]], hi, 0);
        p.stroke([[cx - 8 * u, hc - 2 * HH], [cx - 8 * u, cut]], 1.4 * u, lo); p.stroke([[cx + 8 * u, hc - 2 * HH], [cx + 8 * u, cut]], 1.4 * u, lo);
      }
    });
    p.inkRing(d, ow * 0.95, thick);
    const rx = Math.max(Math.abs(d[0][0] - cx), Math.abs(d[d.length - 1][0] - cx)) * (side ? 1.12 : 1.05);
    p.ell(cx + (side ? 3 * u : 0), cut, rx, 4 * u, shade(col, 0.8), ow * 0.7, 0, 360, deg);
    if (!back) {
      if (side) p.poly(R([[cx + 36 * u, cut - 3 * u], [cx + 72 * u, cut + 3 * u], [cx + 38 * u, cut + 6.5 * u]]), shade(col, 0.78), ow * 0.8);
      else p.ell(cx + 4 * u * facing, cut + 4 * u, 27 * u, 3.4 * u, shade(col, 0.72), ow * 0.6, 0, 180, deg);
      if (o.lamp) {
        if (side) { const lx = cx + 40 * u, ly = cut - 14 * u; p.poly(rrect(lx - 8 * u, ly - 7 * u, lx + 10 * u, ly + 7 * u, 3 * u), "#3a3b42", 2 * u); p.ell(lx + 10 * u, ly, 3 * u, 5 * u, o.lamp, 1.4 * u); }
        else { const lx = cx + 3 * u * facing, ly = cut - 17 * u; p.poly(rrect(lx - 11 * u, ly - 8 * u, lx + 11 * u, ly + 8 * u, 3.5 * u), "#3a3b42", 2.2 * u); p.ell(lx, ly, 6.5 * u, 5.5 * u, o.lamp, 1.5 * u); p.dot(lx - 2.2 * u, ly - 2 * u, 1.7 * u, "#ffffff"); }
      }
    }
  } else if (o.hat === "scarf") {
    // WHALE: a simple headscarf: tight cap over the hair, two ties down the cheeks, a small triangle knot with two tails under the chin
    const col = o.cap ?? "#3f8a8a", cut = crown + (back ? 0.6 : 0.22) * HH, d = dome(hp, cx, cut, 1.07, 1.1, -1.5 * u);
    if (d.length < 3) return;
    p.shadedFill(d, col, mul(col, SH_FELT), light, H.a * 1.1, 0.35);
    p.clip(d, () => { p.stroke([[cx - W, cut + 1 * u], [cx + W, cut + 1 * u]], 3 * u, shade(col, 0.78)); });
    p.inkRing(d, ow * 0.95, thick);
    if (view === "front") {
      const ky = hc + 0.98 * H.b;
      for (const s of [-1, 1]) p.band(curve([cx + s * 0.52 * W, cut + 0.04 * HH], [cx + s * 0.56 * W, hc + 0.3 * H.b], [cx + s * 0.08 * W, ky - 2 * u], 8), col, 6.5 * u, 1.3 * u, "round");
      for (const s of [-1, 1]) p.poly([[cx + s * 3 * u, ky], [cx + s * 22 * u, ky + 26 * u], [cx + s * 1 * u, ky + 15 * u]], col, 1.8 * u);
      p.ell(cx, ky, 8.5 * u, 6.5 * u, col, 2 * u);
    } else if (view === "side") {
      const ky = hc + 0.8 * H.b;
      p.poly([[cx - 0.2 * W, ky], [cx - 0.2 * W - 18 * u, ky + 22 * u], [cx - 0.2 * W + 6 * u, ky + 12 * u]], col, 1.8 * u);
      p.ell(cx - 0.18 * W, ky - 2 * u, 8 * u, 6.5 * u, col, 2 * u);
    }
  } else if (o.hat === "beret") {
    const s = side ? -1 : back ? 1 : facing || 1;
    const [bx, by] = R([[cx + s * 0.06 * W, crown + 0.1 * HH]])[0];
    const pts = ellPts(bx, by, 0.6 * W, 0.17 * HH, 0, 360, deg - 8 * s);
    p.shadedFill(pts, o.cap!, mul(o.cap!, SH_FELT), light, 0.6 * W, 0.35);
    p.inkRing(pts, ow * 0.95, thick);
    const [tx, ty] = R([[cx + s * 0.04 * W, crown - 0.05 * HH]])[0];
    p.stroke([[tx, ty + 2 * u], [tx + s * 3 * u, ty - 4 * u]], 3.4 * u);
  } else if (o.hat === "cap" || o.hat === "hair" || o.hat === "beanie") {
    const beanie = o.hat === "beanie", cut = crown + (beanie ? 0.4 : o.hat === "cap" ? 0.32 : 0.42) * HH;
    const d = dome(hp, cx, cut, beanie ? 1.06 : 1.04, beanie ? 1.15 : o.hat === "cap" ? 1.05 : 1.0);
    if (d.length < 3) return;
    if (o.hat === "hair") { // scalloped lower edge
      const [x0, y0] = d[d.length - 1], [x1, y1] = d[0];
      for (let i = 1; i < 6; i++) d.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "hair" ? o.hair! : o.cap!;
    p.shadedFill(d, col, mul(col, SH_FELT), light, H.a, 0.35);
    if (beanie) p.clip(d, () => p.poly([[cx - W, cut - 10 * u], [cx + W, cut - 10 * u], [cx + W, cut + 2 * u], [cx - W, cut + 2 * u]], shade(col, 0.82), 0));
    p.poly(d, null, ow);
    if (beanie) p.stroke([[cx - 0.5 * W, cut - 10 * u], [cx + 0.5 * W, cut - 10 * u]], 1.6 * u);
    if (o.hat === "cap" && !back) {
      if (side) p.poly(R([[cx + 38 * u, cut - 3 * u], [cx + 70 * u, cut + 3 * u], [cx + 38 * u, cut + 5 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 34 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
      }
    }
  } else if (o.hat === "fedora") {
    const col = o.cap!, yb = crown + 0.2 * HH, ht = 0.4 * HH, wb = 0.36 * W, wt = 0.3 * W;
    const body = R([[cx - wb, yb], [cx - wt, yb - ht], [cx - 0.08 * W, yb - ht + 2 * u], [cx, yb - ht + 5 * u], [cx + 0.08 * W, yb - ht + 2 * u], [cx + wt, yb - ht], [cx + wb, yb]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wb, 0.4);
    p.clip(body, () => p.poly(R([[cx - W, yb - 0.13 * HH], [cx + W, yb - 0.13 * HH], [cx + W, yb], [cx - W, yb]]), "#3a3a42", 0));
    p.inkRing(body, ow * 0.9, thick);
    const [bx, by] = R([[cx + (side ? 6 * u : 0), yb + 1 * u]])[0];
    p.ell(bx, by, (side ? 0.66 : 0.6) * W, 0.06 * HH, shade(col, 0.88), ow * 0.9, 0, 360, deg + (side ? 4 : 0));
  } else if (o.hat === "top" || o.hat === "bowler") {
    // OTIS: a tall stovepipe (slightly flared, band, wide curled brim) or a round bowler dome
    const col = o.cap!, top = o.hat === "top", yb = crown + 0.2 * HH, ht = top ? 0.82 * HH : 0.36 * HH;
    const wb = (top ? 0.33 : 0.4) * W, wt = (top ? 0.37 : 0.18) * W;
    const body = top
      ? R([[cx - wb, yb], [cx - wt, yb - ht], [cx - 0.12 * W, yb - ht - 2 * u], [cx + 0.12 * W, yb - ht - 2 * u], [cx + wt, yb - ht], [cx + wb, yb]])
      : R([[cx - wb, yb], ...ellPts(cx, yb, wb, ht, 180, 360, 0).slice(1, -1), [cx + wb, yb]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wb, 0.4);
    p.clip(body, () => p.poly(R([[cx - W, yb - 0.16 * HH], [cx + W, yb - 0.16 * HH], [cx + W, yb - 0.02 * HH], [cx - W, yb - 0.02 * HH]]), o.hatBand ?? "#3a3a42", 0));
    if (top) p.clip(body, () => p.poly(R([[cx - 0.2 * W, yb - ht], [cx - 0.13 * W, yb - ht], [cx - 0.16 * W, yb - 0.2 * HH], [cx - 0.24 * W, yb - 0.2 * HH]]), "rgba(255,255,255,0.18)", 0));
    p.inkRing(body, ow * 0.9, thick);
    const [bx, by] = R([[cx + (side ? 6 * u : 0), yb + 1 * u]])[0];
    p.ell(bx, by, (side ? 0.7 : 0.62) * W, 0.07 * HH, shade(col, 0.82), ow * 0.9, 0, 360, deg + (side ? 4 : 0));
  } else if (o.hat === "bonnet") {
    // OTIS: a poke bonnet framing the face, ribbon bow under the chin
    const col = o.cap!, cut = crown + 0.55 * HH;
    const d = dome(hp, cx, cut, 1.22, 1.18, -2 * u);
    if (d.length < 3) return;
    p.shadedFill(d, col, mul(col, SH_FELT), light, H.a * 1.2, 0.35);
    p.inkRing(d, ow * 0.95, thick);
    if (!back) { p.stroke([[cx - 0.5 * W, cut], [cx - 0.3 * W, hc + 0.85 * H.b], [cx, hc + 1.02 * H.b]], 3.2 * u, o.hatBand ?? "#d6382f"); p.ell(cx + 2 * u, hc + 1.04 * H.b, 7 * u, 4.5 * u, o.hatBand ?? "#d6382f", 2 * u); }
  } else if (o.hat === "tricorne") {
    // MONTGOLFIER: an 18th-century three-cornered hat: two side points and a front point (front view), gold-trimmed brim
    const col = o.cap!, yb = crown + 0.17 * HH, trim = o.hatBand ?? "#d9b24a";
    const s = side ? 1 : 0;                                                              // side view: the front point turns to screen right
    const L: P2 = [cx - (side ? 0.62 : 0.74) * W, yb - 0.14 * HH], Rr: P2 = [cx + (side ? 0.8 : 0.74) * W, yb - (side ? 0.02 : 0.14) * HH];
    const F: P2 = [cx + s * 0.38 * W, yb + 0.07 * HH];
    const top: P2[] = [...curve([Rr[0] - 0.06 * W, Rr[1] - 0.04 * HH], [cx + 0.42 * W, yb - 0.5 * HH], [cx, yb - 0.56 * HH], 8),
      ...curve([cx, yb - 0.56 * HH], [cx - 0.42 * W, yb - 0.5 * HH], [L[0] + 0.06 * W, L[1] - 0.04 * HH], 8).slice(1)];
    const pts = R([Rr, ...top, L, ...curve(L, [cx - 0.36 * W + s * 0.2 * W, yb + 0.02 * HH], F, 6).slice(1), ...curve(F, [cx + 0.36 * W + s * 0.3 * W, yb + 0.02 * HH], Rr, 6).slice(1, -1)]);
    p.shadedFill(pts, col, mul(col, SH_FELT), light, 0.7 * W, 0.4);
    if (!back) p.stroke(R([L, ...curve(L, [cx - 0.36 * W + s * 0.2 * W, yb + 0.02 * HH], F, 6).slice(1), ...curve(F, [cx + 0.36 * W + s * 0.3 * W, yb + 0.02 * HH], Rr, 6).slice(1)]), 4.2 * u, trim);
    p.inkRing(pts, ow * 0.9, thick);
    if (!back) { const [bx, by] = R([[cx + s * 0.1 * W - (side ? 0 : 0.28 * W), yb - 0.08 * HH]])[0]; p.ell(bx, by, 5 * u, 5 * u, o.hatBand ?? "#d9b24a", 1.8 * u); } // cockade
  } else if (o.hat === "crown") {
    // MONTGOLFIER: a gold crown with five points and jewels over a red velvet cap
    const yb = crown + 0.14 * HH, hb = 0.2 * HH, wb = 0.4 * W, gold = o.cap ?? "#e8b830";
    const cap = R(ellPts(cx, yb - hb, 0.36 * W, 0.26 * HH, 180, 360, 0));
    p.shadedFill(cap, "#b8283a", "#7a1a2a", light, 0.36 * W, 0.35); p.inkRing(cap, ow * 0.8, thick);
    const band: P2[] = [[cx - wb, yb]];
    for (let i = 0; i <= 4; i++) { const x = cx - wb + (i * 2 * wb) / 4; band.push([x, yb - hb - 0.16 * HH]); if (i < 4) band.push([x + wb / 4, yb - hb + 0.02 * HH]); }
    band.push([cx + wb, yb]);
    const bp = R(band);
    p.shadedFill(bp, gold, mul(gold, [0.78, 0.66, 0.5]), light, wb, 0.35); p.inkRing(bp, ow * 0.85, thick);
    for (let i = 0; i <= 4; i++) { const [jx, jy] = R([[cx - wb + (i * 2 * wb) / 4, yb - hb - 0.16 * HH]])[0]; p.ell(jx, jy, 4.5 * u, 4.5 * u, "#fff2c0", 1.8 * u); }
    for (const [dx, c] of [[-0.22, "#d6382f"], [0, "#3f70bd"], [0.22, "#3f9a5a"]] as [number, string][]) { const [jx, jy] = R([[cx + dx * W, yb - 0.08 * HH]])[0]; p.ell(jx, jy, 5 * u, 6 * u, c, 1.8 * u); }
  } else if (o.hat === "pouf") {
    // MONTGOLFIER: the queen's tall powdered pouf with curl rolls, a ribbon and a feather
    const col = o.wig ?? "#f1ece4", yb = crown + 0.3 * HH, ht = 1.15 * HH, w0 = 0.5 * W;
    const pts = R([[cx - w0, yb], ...curve([cx - w0, yb], [cx - 0.56 * W, yb - 0.6 * ht], [cx - 0.24 * W, yb - ht], 8).slice(1),
      ...curve([cx - 0.24 * W, yb - ht], [cx, yb - 1.08 * ht], [cx + 0.24 * W, yb - ht], 6).slice(1),
      ...curve([cx + 0.24 * W, yb - ht], [cx + 0.56 * W, yb - 0.6 * ht], [cx + w0, yb], 8).slice(1)]);
    p.shadedFill(pts, col, mul(col, [0.86, 0.85, 0.92]), light, 0.6 * W, 0.4);
    p.clip(pts, () => { for (let i = 1; i < 4; i++) p.arc(cx, yb - (i * ht) / 4, 0.42 * W, 0.06 * HH, 20, 160, 2.4 * u, mul(col, [0.78, 0.76, 0.84])); });
    p.inkRing(pts, ow * 0.9, thick);
    const rb = o.hatBand ?? "#e86e9a", [rx, ry] = R([[cx + 0.3 * W, yb - 0.55 * ht]])[0];
    p.ell(rx - 9 * u, ry, 10 * u, 7 * u, rb, 2 * u, 0, 360, -20); p.ell(rx + 9 * u, ry, 10 * u, 7 * u, rb, 2 * u, 0, 360, 20); p.ell(rx, ry, 4.5 * u, 4.5 * u, rb, 2 * u);
    const [fx0, fy0] = R([[cx - 0.1 * W, yb - ht]])[0];
    p.poly([[fx0, fy0], [fx0 - 14 * u, fy0 - 40 * u], [fx0 - 2 * u, fy0 - 52 * u], [fx0 + 8 * u, fy0 - 24 * u]], "#f7f4ee", 2.2 * u);
  }
};

/** MONTGOLFIER: a powdered 18th-century wig: top dome, two stacked side curls over each ear, a queue with a black bow behind */
const wigOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, view: HeadView) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, col = o.wig!, sh = mul(col, [0.84, 0.83, 0.9]), thick = thickAngle(light), crown = hc - H.b;
  const d = dome(hp, cx, crown + (view === "back" ? 0.62 : 0.3) * HH, 1.05, 1.04);
  if (d.length >= 3) { p.shadedFill(d, col, sh, light, H.a, 0.35); p.inkRing(d, 4.2 * u, thick); }
  const roll = (x: number, y: number) => { const e = ellPts(x, y, 11 * u, 8 * u); p.shadedFill(e, col, sh, light, 11 * u, 0.3); p.inkRing(e, 3.4 * u, thick); };
  if (view === "front") for (const s of [-1, 1]) { roll(cx + s * 0.53 * W, hc - 0.02 * H.b); roll(cx + s * 0.55 * W, hc + 0.26 * H.b); }
  else if (view === "side") { roll(cx - 0.3 * W, hc - 0.02 * H.b); roll(cx - 0.32 * W, hc + 0.26 * H.b); }
  if (view !== "front") { // queue + bow at the nape
    const qx = view === "side" ? cx - 0.5 * W : cx, qy = hc + 0.55 * H.b;
    p.band([[qx, qy], [qx - (view === "side" ? 6 : 0) * u, qy + 28 * u]], col, 9 * u, 1.6 * u, "round");
    p.ell(qx - 9 * u, qy, 9 * u, 6 * u, "#26232b", 1.6 * u); p.ell(qx + 9 * u, qy, 9 * u, 6 * u, "#26232b", 1.6 * u);
  }
  void HH;
};

/** headphones over the head */
const phones = (p: Pen, cx: number, hc: number, H: Blob, view: HeadView) => {
  const W = 2 * H.a, u = W / 100;
  p.arc(cx, hc - 0.05 * H.b, 0.55 * W, 1.12 * H.b, 195, 345, 7 * u);
  p.arc(cx, hc - 0.05 * H.b, 0.55 * W, 1.12 * H.b, 195, 345, 3.5 * u, "#5b5d62");
  if (view === "side") p.ell(cx - 4 * u, hc + 2 * u, 9 * u, 12 * u, "#3a3b40", 2.6 * u);
  else for (const s of [-1, 1]) p.ell(cx + s * 0.5 * W, hc + 3 * u, 7 * u, 12 * u, "#3a3b40", 2.6 * u);
};

/** OTIS: one mutton-chop sideburn (sx = -1 left, +1 right) as a rounded wedge down the cheek */
const R2 = (cx: number, hc: number, sx: number, W: number, hb: number): P2[] => [
  [cx + sx * 0.47 * W, hc - 0.22 * hb], [cx + sx * 0.5 * W, hc + 0.25 * hb], [cx + sx * 0.4 * W, hc + 0.62 * hb], [cx + sx * 0.27 * W, hc + 0.66 * hb], [cx + sx * 0.33 * W, hc + 0.2 * hb], [cx + sx * 0.38 * W, hc - 0.22 * hb]];
/** a whole head: skin, ring, hair seen from behind, hat, face */
const drawHead = (p: Pen, o: Outfit, cx: number, hc: number, H: Blob, light: number, seed: number, view: HeadView, facing: number,
  fo: FaceO, hatLift = 0, hatDx = 0, hatTilt = 0) => {
  const W = 2 * H.a, u = W / 100, ow = 5 * u, thick = thickAngle(light), skin = o.skin ?? SKIN;
  const hp = blobPts(cx, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  if (view === "back") p.clip(hp, () => p.poly([[cx - W, hc - 2 * H.b], [cx + W, hc - 2 * H.b], [cx + W, hc + 0.42 * H.b], [cx - W, hc + 0.5 * H.b]], o.hairCol ?? "#4a3426", 0));
  else if (view === "side" && o.hat !== "hair") p.clip(hp, () => p.poly([[cx - W, hc - 2 * H.b], [cx - 0.12 * W, hc - 2 * H.b], [cx - 0.2 * W, hc + 0.1 * H.b], [cx - W, hc + 0.4 * H.b]], o.hairCol ?? "#4a3426", 0));
  p.inkRing(hp, ow, thick);
  if (view === "side") p.ell(cx - 0.06 * W, hc + 0.05 * H.b, 7 * u, 9 * u, mul(skin, [0.95, 0.88, 0.86]), 2.6 * u); // ear
  if (o.wig) wigOn(p, o, hp, H, cx, hc, light, view);
  if (!hatDx && !hatTilt) hatOn(p, o, hp, H, cx, hc, light, seed, facing, view, hatLift);
  const brim = o.hat === "m1" || o.hat === "fedora" || o.hat === "top" || o.hat === "bowler" || o.hat === "tricorne" || o.hat === "hard";
  if (o.chops && view !== "back") for (const sx of view === "side" ? [-1] : [-1, 1]) p.poly(R2(cx, hc, sx, W, H.b), o.chops, 2.4 * (W / 100));
  if (view === "front") faceFront(p, cx, hc, W, fo, facing, brim, o);
  else if (view === "side") faceSide(p, cx, hc, W, fo, brim, o);
  if (o.phones) phones(p, cx, hc - hatLift, H, view);
  if (hatDx || hatTilt) hatOn(p, o, hp, H, cx, hc, light, seed, facing, view, hatLift, hatDx, hatTilt); // held hat: over the face
};

// ---------------- hands and held items ----------------
export type Item = "brush" | "pencil" | "palette" | "binos" | "pad" | "flag" | "twig" | "thumb" | "nozzle" | "oar" | "patch" | "key" | "blade" | "hammer" | "cane" | "scissors" | "letter" | "finger" | "paper" | "stamp" | "clip"
  | "shovel" | "bundle" | "mic" | "box" | "filmcam" | "crate" | "thumbup" | null;
/** a hand target in FINAL canvas units. front: drawn over the torso (true) or over the head ("over"); bend: elbow side;
 *  ang: item direction in degrees (0 = screen right, -90 = up); flex: bicep bump */
export type Hand = { at: P2; front?: boolean | "over"; item?: Item; ang?: number; bend?: number; flex?: boolean; flag?: number; open?: number;
  /** r2: rubber-hose stretch limit as a multiple of the arm length (default 1.45): a hat held high, a long point */
  reach?: number;
  /** CRYSTAL: keep the elbow bent even when the arm is stretched (0 = off, 1 = a clear bulge): arms hoisted high */
  slack?: number };

/** 2-bone rubber-hose arm from shoulder S to target T: elbow off the S-T line by `bend` side; stretches up to 1.45 L */
const armIK = (S: P2, T: P2, L: number, bend: number, reach = 1.45, slack = 0): [P2, P2, P2] => {
  const dx = T[0] - S[0], dy = T[1] - S[1], d = Math.hypot(dx, dy) || 1, maxD = reach * L;
  const H: P2 = d > maxD ? [S[0] + (dx / d) * maxD, S[1] + (dy / d) * maxD] : T, dd = Math.min(d, maxD);
  const h0 = dd >= L * 0.98 ? 0 : Math.sqrt(Math.max(0, (L / 2) ** 2 - (dd / 2) ** 2)) * 0.8, h = slack ? Math.max(h0, slack * dd * 0.3) : h0;
  const nx = -dy / d, ny = dx / d;
  return [S, [(S[0] + H[0]) / 2 + nx * h * bend, (S[1] + H[1]) / 2 + ny * h * bend], H];
};

const FLAGS = [["#e8c23a", "#d6382f"], ["#f4f2ea", "#3f70bd"], ["#d6382f", "#f4f2ea"]];
const drawItem = (p: Pen, it: Item, h: P2, ang: number, u: number, flag = 0, open = 0.5, skin = SKIN) => {
  if (!it) return;
  const R = (pts: P2[]) => rotPts(pts, rad(ang), h[0], h[1]);
  const at = (dx: number, dy: number) => R([[h[0] + dx, h[1] + dy]])[0];
  switch (it) {
    case "brush":
      p.band(R([[h[0] - 10 * u, h[1]], [h[0] + 30 * u, h[1]]]), "#b5763f", 3.2 * u, 1.1 * u, "round");
      p.band(R([[h[0] + 30 * u, h[1]], [h[0] + 37 * u, h[1]]]), "#b8bcc2", 4 * u, 1.1 * u);
      p.poly(R([[h[0] + 37 * u, h[1] - 3 * u], [h[0] + 46 * u, h[1] - 1 * u], [h[0] + 48 * u, h[1]], [h[0] + 46 * u, h[1] + 1 * u], [h[0] + 37 * u, h[1] + 3 * u]]), "#f6f4ee", 1.4 * u);
      break;
    case "pencil":
      p.band(R([[h[0] - 6 * u, h[1]], [h[0] + 20 * u, h[1]]]), "#efc23a", 3 * u, 1 * u);
      p.poly(R([[h[0] + 20 * u, h[1] - 2.5 * u], [h[0] + 27 * u, h[1]], [h[0] + 20 * u, h[1] + 2.5 * u]]), "#e9c79a", 1 * u);
      break;
    case "palette": {
      const [x, y] = at(14 * u, 0);
      p.ell(x, y, 22 * u, 14 * u, "#d9b07a", 2.4 * u, 0, 360, ang);
      [["#d6382f", -9, -4], ["#3f70bd", 0, -7], ["#f4f2ea", 9, -3], ["#e8c23a", 8, 6]].forEach(([c, dx, dy]) => { const q = at((14 + (dx as number)) * u, (dy as number) * u); p.ell(q[0], q[1], 3.4 * u, 3 * u, c as string, 1.2 * u); });
      break;
    }
    case "pad": {
      const pts = R([[h[0] - 4 * u, h[1] - 22 * u], [h[0] + 20 * u, h[1] - 22 * u], [h[0] + 20 * u, h[1] + 8 * u], [h[0] - 4 * u, h[1] + 8 * u]]);
      p.poly(pts, "#fbf7ea", 2 * u);
      for (let i = 0; i < 3; i++) p.stroke(R([[h[0], h[1] - 14 * u + i * 7 * u], [h[0] + 16 * u, h[1] - 14 * u + i * 7 * u]]), 1.2 * u, "#9a9aa8");
      break;
    }
    case "flag": {
      const top = at(0, -72 * u), wv = Math.sin(flag) * 6 * u, [c1, c2] = FLAGS[Math.floor(Math.abs(flag) / 100) % FLAGS.length];
      p.band([at(0, 12 * u), top], "#8a5a34", 2.6 * u, 1 * u, "round");
      const cloth: P2[] = [top, [top[0] + 34 * u, top[1] + 3 * u + wv], [top[0] + 32 * u, top[1] + 25 * u - wv], [top[0], top[1] + 22 * u]];
      p.poly(cloth, c1, 0);
      p.poly([top, [top[0] + 34 * u, top[1] + 3 * u + wv], [top[0] + 32 * u, top[1] + 25 * u - wv]], c2, 0);
      p.poly(cloth, null, 2 * u);
      break;
    }
    case "twig":
      p.stroke(R([[h[0], h[1]], [h[0] + 34 * u, h[1] - 4 * u]]), 3 * u, "#6a4a2a");
      for (const [dx, dy, r] of [[14, -6, 25], [24, 2, -30], [32, -9, 15]]) { const q = at(dx * u, dy * u); p.ell(q[0], q[1], 6 * u, 3.4 * u, "#5aa83e", 1.4 * u, 0, 360, ang + r); }
      break;
    case "thumb":
      p.stroke([[h[0], h[1]], [h[0] - 1 * u, h[1] - 10 * u]], 4.6 * u);
      break;
    case "nozzle":
      p.band(R([[h[0] - 4 * u, h[1]], [h[0] + 22 * u, h[1]]]), "#9aa0a8", 4 * u, 1.2 * u);
      p.line(curve([h[0] - 4 * u, h[1]], [h[0] - 20 * u, h[1] + 30 * u], [h[0] - 26 * u, h[1] + 90 * u]), "#2c2a2e", 4 * u, false);
      break;
    case "oar":
      p.band(R([[h[0] - 50 * u, h[1]], [h[0] + 60 * u, h[1]]]), "#a8744a", 3 * u, 1 * u, "round");
      p.poly(R([[h[0] + 60 * u, h[1] - 6 * u], [h[0] + 92 * u, h[1] - 7 * u], [h[0] + 92 * u, h[1] + 7 * u], [h[0] + 60 * u, h[1] + 6 * u]]), "#a8744a", 1.6 * u);
      break;
    case "patch": {
      const pts = R([[h[0] + 2 * u, h[1] - 12 * u], [h[0] + 24 * u, h[1] - 12 * u], [h[0] + 24 * u, h[1] + 10 * u], [h[0] + 2 * u, h[1] + 10 * u]]);
      p.poly(pts, "#c9a35a", 2 * u);
      break;
    }
    case "blade": // OTIS: a long plain blade (no axe head): wooden grip, brass guard, long straight steel
      p.band(R([[h[0] - 14 * u, h[1]], [h[0] + 8 * u, h[1]]]), "#7a4a2a", 4.2 * u, 1.2 * u, "round");
      p.band(R([[h[0] + 8 * u, h[1] - 7 * u], [h[0] + 8 * u, h[1] + 7 * u]]), "#d1a24a", 3 * u, 1.2 * u);
      p.poly(R([[h[0] + 9 * u, h[1] - 4.5 * u], [h[0] + 120 * u, h[1] - 4 * u], [h[0] + 132 * u, h[1] + 1 * u], [h[0] + 120 * u, h[1] + 4.5 * u], [h[0] + 9 * u, h[1] + 4.5 * u]]), "#dfe6ee", 2 * u);
      p.stroke(R([[h[0] + 14 * u, h[1] - 1.5 * u], [h[0] + 112 * u, h[1] - 1.5 * u]]), 1.6 * u, "#ffffff");
      break;
    case "hammer": // r2: bigger so the taps read in the workshop medium shot
      p.band(R([[h[0] - 10 * u, h[1]], [h[0] + 44 * u, h[1]]]), "#a8743f", 5 * u, 1.3 * u, "round");
      p.poly(R([[h[0] + 38 * u, h[1] - 15 * u], [h[0] + 52 * u, h[1] - 15 * u], [h[0] + 52 * u, h[1] + 12 * u], [h[0] + 38 * u, h[1] + 12 * u]]), "#6a7484", 2 * u);
      p.stroke(R([[h[0] + 41 * u, h[1] - 12 * u], [h[0] + 41 * u, h[1] + 8 * u]]), 1.6 * u, "#c9d0da");
      break;
    case "cane":
      p.band(R([[h[0] - 6 * u, h[1]], [h[0] + 120 * u, h[1]]]), "#4a3022", 3 * u, 1 * u, "round");
      p.ell(h[0], h[1], 5 * u, 5 * u, "#d1a24a", 1.4 * u);
      break;
    case "scissors": { // r2: big shears, blades open by `open` (0 = shut on the snip)
      const sp = 4 + 22 * open, piv = at(6 * u, 0);
      for (const s of [-1, 1]) {
        const tip = rotAbout([piv[0] + 46 * u, piv[1]], rad(ang + s * sp / 2), piv), back = rotAbout([piv[0] - 14 * u, piv[1]], rad(ang - s * sp / 2), piv);
        p.band([back, piv, tip], "#dfe6ee", 3.2 * u, 1.1 * u);
        p.ell(back[0], back[1] + s * 2 * u, 6 * u, 4.5 * u, null, 2.2 * u);
      }
      p.dot(piv[0], piv[1], 2 * u, "#5a6270");
      break;
    }
    case "finger": // a pointing index finger (ink) along ang
      p.stroke([h, at(13 * u, 0)], 3.4 * u);
      break;
    case "letter": {
      const pts = R([[h[0] - 4 * u, h[1] - 10 * u], [h[0] + 22 * u, h[1] - 10 * u], [h[0] + 22 * u, h[1] + 6 * u], [h[0] - 4 * u, h[1] + 6 * u]]);
      p.poly(pts, "#fbf7ea", 1.6 * u); p.stroke(R([[h[0] - 4 * u, h[1] - 10 * u], [h[0] + 9 * u, h[1] - 1 * u], [h[0] + 22 * u, h[1] - 10 * u]]), 1.2 * u, "#9a9aa8");
      break;
    }
    case "paper": { // CRYSTAL: a big newspaper held by its bottom edge; flag = front-page picture (0 brick pile, 1 glass hall, 2 text only)
      const hw = 36 * u, l = 100 * u + 8 * u * Math.sin(open * 6.28);
      paperPage(p, R, h[0], h[1], l, hw, u, Math.round(flag));
      break;
    }
    case "stamp": // CRYSTAL: a rubber stamp: wooden knob at the hand, shaft, block, red pad at the far end (ang 90 = pad down)
      p.ell(h[0] + 2 * u, h[1], 8 * u, 9 * u, "#a8744a", 2 * u, 0, 360, ang);
      p.band(R([[h[0] + 6 * u, h[1]], [h[0] + 26 * u, h[1]]]), "#a8744a", 5 * u, 1.3 * u, "round");
      p.poly(R(rrect(h[0] + 26 * u, h[1] - 21 * u, h[0] + 38 * u, h[1] + 21 * u, 3 * u)), "#7a4a2a", 2 * u);
      p.poly(R(rrect(h[0] + 38 * u, h[1] - 19 * u, h[0] + 43 * u, h[1] + 19 * u, 2 * u)), "#c0392b", 1.6 * u);
      break;
    case "clip": { // LAKE: a clipboard held by its edge: board, clip, a sheet with ticks
      const pts = R([[h[0] - 2 * u, h[1] - 26 * u], [h[0] + 30 * u, h[1] - 26 * u], [h[0] + 30 * u, h[1] + 14 * u], [h[0] - 2 * u, h[1] + 14 * u]]);
      p.poly(pts, "#a8744a", 2 * u);
      p.poly(R([[h[0] + 1 * u, h[1] - 22 * u], [h[0] + 27 * u, h[1] - 22 * u], [h[0] + 27 * u, h[1] + 11 * u], [h[0] + 1 * u, h[1] + 11 * u]]), "#fbf7ea", 1.4 * u);
      p.poly(R([[h[0] + 9 * u, h[1] - 29 * u], [h[0] + 19 * u, h[1] - 29 * u], [h[0] + 19 * u, h[1] - 23 * u], [h[0] + 9 * u, h[1] - 23 * u]]), "#8a929c", 1.4 * u);
      for (let i = 0; i < 3; i++) p.stroke(R([[h[0] + 4 * u, h[1] - 14 * u + i * 8 * u], [h[0] + 22 * u, h[1] - 14 * u + i * 8 * u]]), 1.1 * u, "#6a7484");
      break;
    }
    case "shovel": { // WHALE: a long-handled shovel along ang from the hand (flag = handle length to the blade, design units): D-grip, steel blade
      const L = flag > 0 ? flag : 380;
      p.band(R([[h[0] - 16 * u, h[1]], [h[0] + L, h[1]]]), "#a8744a", 3.4 * u, 1.1 * u, "round");
      p.band(R([[h[0] - 16 * u, h[1] - 6 * u], [h[0] - 16 * u, h[1] + 6 * u]]), "#a8744a", 3.2 * u, 1.1 * u, "round");
      p.poly(R([[h[0] + L - 6 * u, h[1] - 10 * u], [h[0] + L + 34 * u, h[1] - 14 * u], [h[0] + L + 54 * u, h[1]], [h[0] + L + 34 * u, h[1] + 14 * u], [h[0] + L - 6 * u, h[1] + 10 * u]]), "#9aa3ad", 1.9 * u);
      p.stroke(R([[h[0] + L + 2 * u, h[1] - 3 * u], [h[0] + L + 40 * u, h[1] - 3 * u]]), 1.4 * u, "#c9d0da");
      break;
    }
    case "bundle": { // WHALE: a small bundle of seven red sticks tied with string, a short fuse (along ang; ang -90 = sticks up)
      const n = 7;
      for (let i = 0; i < n; i++) { const o2 = (i - (n - 1) / 2) * 4.4 * u; p.band(R([[h[0] - 8 * u, h[1] + o2], [h[0] + 46 * u, h[1] + o2]]), i % 2 ? "#d6382f" : "#e5503c", 3.6 * u, 0.9 * u, "round"); }
      p.band(R([[h[0] + 20 * u, h[1] - 17 * u], [h[0] + 20 * u, h[1] + 17 * u]]), "#c9b98a", 2.2 * u, 0.8 * u);
      p.stroke(R([[h[0] + 48 * u, h[1]], [h[0] + 56 * u, h[1] - 7 * u], [h[0] + 62 * u, h[1] - 4 * u]]), 1.5 * u);
      break;
    }
    case "mic": { // WHALE: a reporter's hand microphone along ang
      const q = at(36 * u, 0);
      p.band(R([[h[0] - 8 * u, h[1]], [h[0] + 30 * u, h[1]]]), "#3a3b42", 3.6 * u, 1 * u, "round");
      p.ell(q[0], q[1], 9.5 * u, 9.5 * u, "#8a929c", 2 * u);
      p.stroke([[q[0] - 4 * u, q[1] - 5 * u], [q[0] + 4 * u, q[1] - 5 * u]], 1.1 * u, "#cfd5dc");
      break;
    }
    case "box": { // WHALE: a blasting box, upright (ang ignored): wooden case, two brass posts, a T-crank turned by `open` (0..1 = a full turn), a wire
      const w = 32 * u, top = h[1] + 4 * u, bot = top + 38 * u, a = open * Math.PI * 2, hx = Math.cos(a) * 15 * u;
      p.poly(rrect(h[0] - w, top, h[0] + w, bot, 3.5 * u), "#a8744a", 2.2 * u);
      p.stroke([[h[0] - w + 3 * u, top + 12 * u], [h[0] + w - 3 * u, top + 12 * u]], 1.4 * u, "#7a4a2a");
      for (const s of [-1, 1]) { p.dot(h[0] + s * 15 * u, top + 25 * u, 5 * u); p.dot(h[0] + s * 15 * u, top + 25 * u, 3.4 * u, "#d1a24a"); }
      p.band([[h[0], top], [h[0], top - 9 * u]], "#6a7484", 3 * u, 1 * u);
      p.band([[h[0] - hx, top - 9 * u], [h[0] + hx, top - 9 * u]], "#6a7484", 3.4 * u, 1 * u, "round");
      p.dot(h[0] + hx, top - 9 * u, 4.6 * u, "#d6382f");
      p.line(curve([h[0] + 15 * u, top + 25 * u], [h[0] + 50 * u, bot + 36 * u], [h[0] + 110 * u, bot + 80 * u]), "#2c2a2e", 2.4 * u, false);
      break;
    }
    case "filmcam": { // WHALE: a shoulder-held film camera along ang (0 = lens to the right): body, lens, two reels
      p.poly(R(rrect(h[0] - 30 * u, h[1] - 30 * u, h[0] + 26 * u, h[1] + 8 * u, 4 * u)), "#4a4f5a", 2.2 * u);
      p.poly(R(rrect(h[0] + 26 * u, h[1] - 24 * u, h[0] + 58 * u, h[1] + 2 * u, 3 * u)), "#2a2b30", 2 * u);
      const l = at(58 * u, -11 * u);
      p.ell(l[0], l[1], 5 * u, 11 * u, "#5d7aa0", 1.6 * u, 0, 360, ang);
      for (const dx of [-14, 10]) { const q = at(dx * u, -44 * u); p.ell(q[0], q[1], 13 * u, 13 * u, "#8a929c", 2 * u); p.dot(q[0], q[1], 3.4 * u); }
      break;
    }
    case "crate": { // WHALE: a plain slatted crate (flag = how many stacked, 1-3) sitting on the hands: spans h.x - 5u .. h.x + 63u, rises from h.y
      const n = Math.max(1, Math.min(3, Math.round(flag || 1)));
      for (let i = 0; i < n; i++) {
        const y0 = h[1] - (i + 1) * 27 * u, y1 = y0 + 27 * u;
        p.poly(rrect(h[0] - 5 * u, y0, h[0] + 63 * u, y1, 2 * u), "#b98a52", 2 * u);
        for (const sy of [0.33, 0.66]) p.stroke([[h[0] - 4 * u, y0 + sy * 27 * u], [h[0] + 62 * u, y0 + sy * 27 * u]], 1.2 * u, "#8a5a34");
        for (const sx of [12, 46]) p.stroke([[h[0] + sx * u, y0 + 3 * u], [h[0] + sx * u, y1 - 3 * u]], 1.2 * u, "#8a5a34");
      }
      break;
    }
    case "thumbup": { // WHALE: a thumbs-up: a skin thumb standing up out of the fist (along ang; ang -90 = up), a knuckle line across the fist
      p.band(R([[h[0] + 3 * u, h[1]], [h[0] + 21 * u, h[1] + 2 * u]]), skin, 6.4 * u, 1.4 * u, "round");
      p.stroke(R([[h[0] - 4 * u, h[1] + 2 * u], [h[0] + 3 * u, h[1] + 4 * u]]), 1.2 * u, shade(skin, 0.7));
      break;
    }
    case "binos": case "key": break;
  }
};

/** binoculars held to the eyes: front view = two barrels end-on with lenses; side = a short barrel forward */
const binos = (p: Pen, x: number, y: number, u: number, view: HeadView, glint = false) => {
  if (view === "side") {
    p.poly(rrect(x - 4 * u, y - 7 * u, x + 26 * u, y + 7 * u, 3 * u), "#3a3b42", 2.4 * u);
    p.poly(rrect(x + 22 * u, y - 9 * u, x + 30 * u, y + 9 * u, 2 * u), "#2a2b30", 2 * u);
    return;
  }
  p.poly(rrect(x - 4 * u, y - 4 * u, x + 4 * u, y + 4 * u, 1.5 * u), "#2a2b30", 1.6 * u);
  for (const s of [-1, 1]) {
    p.ell(x + s * 12 * u, y, 11 * u, 11 * u, "#3a3b42", 2.6 * u);
    p.ell(x + s * 12 * u, y, 7.5 * u, 7.5 * u, "#5d7aa0", 1.6 * u);
    p.ell(x + s * 12 * u - 2.5 * u, y - 2.5 * u, 2.4 * u, 2.4 * u, WHITE, 0);
  }
  if (glint) for (const s of [-1, 1]) {
    const cx = x + s * 12 * u - 2.5 * u, cy = y - 2.5 * u;
    p.poly([[cx, cy - 12 * u], [cx + 2.2 * u, cy - 2.2 * u], [cx + 12 * u, cy], [cx + 2.2 * u, cy + 2.2 * u], [cx, cy + 12 * u], [cx - 2.2 * u, cy + 2.2 * u], [cx - 12 * u, cy], [cx - 2.2 * u, cy - 2.2 * u]], "#fffbe0", 1.2 * u);
  }
};

// ---------------- bodies ----------------
const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.08, legs: 1.42, tw: 0.78 },
  stout: { a: 118, torso: 1.12, legs: 1.32, tw: 0.9 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
};
/** limb strokes (A2: ~0.04 x head width), hand dots */
const LIMB = 4.3, LEG = 4.6, HANDR = 4.8;
/** r2: arms read as ink-rimmed sleeves (total 5 u = A2 0.05 of the head width) so a pose reads against a dark coat;
 *  rolled sleeves: skin forearm from the elbow with a cream cuff */
const sleeve = (p: Pen, a: [P2, P2, P2], u: number, col: string, o: Outfit) => {
  const pts = curve(a[0], a[1], a[2]);
  p.stroke(pts, 5 * u, INK); p.stroke(pts, 3 * u, col);
  if (o.rolled) {
    const n = pts.length, fore = pts.slice(Math.floor(n / 2));
    p.stroke(fore, 5 * u, INK); p.stroke(fore, 3 * u, o.skin ?? SKIN);
    const c = fore[0], d = fore[Math.min(2, fore.length - 1)], l = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1, nx = -(d[1] - c[1]) / l, ny = (d[0] - c[0]) / l;
    p.band([[c[0] + nx * 4 * u, c[1] + ny * 4 * u], [c[0] - nx * 4 * u, c[1] - ny * 4 * u]], "#f1e6c8", 3.6 * u, 1 * u, "round");
  }
};
/** r2: the hand: an ink-ringed mitten dot (skin), readable on dark coats and dark backgrounds */
const hand = (p: Pen, h: P2, u: number, o: Outfit) => {
  const g = o.gloves ? 1.3 : 1;
  p.dot(h[0], h[1], HANDR * u * 1.15 * g); p.dot(h[0], h[1], HANDR * u * 0.8 * g, o.gloves ?? o.skin ?? SKIN);
  if (o.gloves) p.stroke([[h[0] - 3.4 * u, h[1] - 0.2 * u], [h[0] + 3.4 * u, h[1] - 0.2 * u]], 1.1 * u, shade(o.gloves, 0.7));
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "run"; look?: number; lookY?: number; blink?: boolean | number; lift?: number;
  tilt?: number; headTilt?: number; wave?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
  /** seen from behind: no face */
  back?: boolean;
  /** 0..1 knees bent (lifting) */
  crouch?: number;
  /** [screen-left arm, screen-right arm] targets; undefined/null = default hanging arm */
  hands?: (Hand | null | undefined)[];
  mouth?: MouthK; hatLift?: number; hatJit?: number;
  /** r2: hat held off the head: shift (design units) and turn (deg) about the brim centre */
  hatDx?: number; hatTilt?: number;
  /** r2: a bow toward the viewer (deg): the chest folds, head and shoulders drop */
  bow?: number;
  /** seated on a stool this high (design units above the soles) */
  seat?: number;
  /** brush tucked behind the ear */
  ear?: boolean;
  /** binoculars at the eyes (glint) */
  binos?: boolean | "glint";
  /** CRYSTAL: seated without the little wooden stool (the set has its own bench or chair) */
  noStool?: boolean;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};
const leggings = (p: Pen, o: Outfit, pts: P2[], w: number, u: number) => {
  if (!o.leggings) return;
  const n = pts.length, a = pts[Math.floor(n * 0.62)], b = pts[n - 1];
  p.band([a, lerp2(a, b, 0.93)], o.leggings, w * 1.55, 0.9 * u, "round");
};

/** r2: where things sit on a standing front-view card (design units): head, brim of an unlifted hat, shoulders.
 *  cast.ts aims hands at a held hat with it. */
export const figure = (o: Outfit, seed: number) => {
  const Bd = BUILD[o.build ?? "adult"], H = headBlob(seed, Bd.a, 0), W = 2 * H.a, HH = 2 * H.b;
  const torsoBot = 975 - Bd.legs * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b;
  const Ta = ((Bd.tw / 2) * W) / 1.06;
  return { W, HH, chin, hc, crown, brim: crown + 0.2 * H.b * 2, shoulder: (side: number): P2 => [300 + side * 0.82 * Ta, chin + 0.13 * HH] };
};

/** the front (or back) view: legs, torso bean, arms, head, items */
export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, lookY = 0, blink = false, lift = 60, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1, back = false, crouch = 0, hands = [], seat = 0 } = opts;
  const Bd = BUILD[o.build ?? "adult"], two = Math.PI * 2, lid = lidOf(blink);
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  const moving = mode === "march" || mode === "stroll" || mode === "run";
  // body bob (A13: 3-4 % of the height peak to peak), lowest at contact (phase 0 and 0.5)
  const bob = moving ? (mode === "run" ? 0.022 : 0.017) * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - seat : sole - Bd.legs * HH + bob + crouch * 0.24 * HH;
  const bowD = Math.sin(rad(opts.bow ?? 0)) * 1.4 * HH;
  const chin = torsoBot - Bd.torso * HH + bowD, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.42), armCol = mix(o.jacket, INK, 0.45), footCol = o.boots;
  const legW = LEG * u, footW = 7.2 * u;
  // ---- legs + feet (not rotated) ----
  p.rot = null;
  if (mode === "sit") {
    if (!opts.noStool) p.poly(rrect(300 - 34 * u, sole - seat + 2 * u, 300 + 34 * u, sole - seat + 12 * u, 3 * u), "#8a5a34", 2.4 * u);
    if (!opts.noStool) for (const s of [-1, 1]) p.stroke([[300 + s * 26 * u, sole - seat + 12 * u], [300 + s * 30 * u, sole]], 4 * u, "#6a4426");
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 13 * u, hipY + 4 * u], k: P2 = [300 + side * 30 * u, hipY + 0.08 * HH], f: P2 = [300 + side * 30 * u, sole - 4 * u];
      const pts = [...curve(h, lerp2(h, k, 0.5), k, 4), ...curve(k, lerp2(k, f, 0.5), f, 6)];
      p.stroke(pts, legW, legCol); leggings(p, o, pts, legW, u);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 11 * u, f[1] + 0.5 * u], footW, footCol);
    }
  } else if (o.coat) {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 12 * u, fy = sole - 4 * u;
      p.stroke([[fx, sole - 0.6 * HH], [fx + side * u, fy]], legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol);
    }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "run" ? lift * 1.6 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * 13 * u, fx = 300 + side * (20 + 10 * crouch) * u, fy = sole - 4 * u - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16 + crouch * 16 * u), (hipY + fy) / 2 - up * 0.08];
      const pts = curve([hx, hipY], k, [fx, fy]);
      p.stroke(pts, legW, legCol); leggings(p, o, pts, legW, u);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + 0.5 * u], footW, footCol);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = moving ? 1.4 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: 0.12,
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const sh = (side: number): P2 => [tcx + side * 0.82 * T.a, chin + 0.13 * HH];
  const aL = 0.95 * HH;
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.02 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = moving ? Math.sin(two * phase) * (mode === "run" ? 1.6 : 1) : 0;
  type Arm = { pts: [P2, P2, P2]; front: boolean | "over"; hd?: Hand };
  const arms: Arm[] = [];
  for (const [i, side] of [[0, -1], [1, 1]] as const) {
    const hd = hands[i];
    if (hd) arms.push({ pts: armIK(sh(side), p.U(hd.at), aL, hd.bend ?? -side, hd.reach, hd.slack), front: hd.front ?? false, hd });
    else if (mode === "sit") arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.0 * T.a + 6 * u), torsoBot + 0.04 * HH]], front: false });
    else if (side === 1 && wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.1 * T.a + 12 * u + 3 * u * wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 18 * u + 14 * u * wave, S[1] - 0.62 * HH]], front: false });
    } else arms.push({ pts: hang(side, side * sw * -1), front: false });
  }
  const drawArm = (a: Arm) => {
    const pts = curve(a.pts[0], a.pts[1], a.pts[2]);
    if (a.hd?.flex) { const m = lerp2(a.pts[0], a.pts[1], 0.75), d = a.pts[1][0] < a.pts[0][0] ? -1 : 1; p.ell(m[0] + d * u, m[1] - 5 * u, 9 * u, 7.5 * u, o.jacket, 2.4 * u); }
    sleeve(p, a.pts, u, armCol, o);
    if (a.hd?.item) drawItem(p, a.hd.item, a.pts[2], a.hd.ang ?? -90, u, a.hd.flag ?? 0, a.hd.open, o.gloves ?? o.skin ?? SKIN);
    hand(p, a.pts[2], u, o);
  };
  // behind the body: slung rifle, sack, arms
  const rifleBack = () => {
    const r0: P2 = [tcx - 0.75 * T.a, torsoBot + 0.08 * HH], r1: P2 = [tcx + 1.05 * T.a, chin - 0.62 * HH];
    p.band([r0, r1], "#7a4b2a", 5 * u, 1.4 * u, "round");
    p.band([lerp2(r0, r1, 0.62), r1], "#8d949c", 2.4 * u, 1.1 * u, "round");
  };
  if (o.sling && !back) rifleBack();
  if (o.sack) p.ell(tcx - 0.9 * T.a, chin + 0.05 * HH, 0.42 * HH, 0.36 * HH, "#b08a5a", 2.6 * u);
  for (const a of arms) if (a.front === false) drawArm(a);
  // torso / coat: shaded fill -> clothing clipped to it -> thick-thin ink ring
  let body = tp;
  if (o.coat) {
    const D: Blob = { a: 0.5 * W * 0.82 * (1 + 0.6 * bowD / HH), b: 0.5 * ((sole - 0.55 * HH) - (chin - 0.2 * HH)), nTop: 2.2, nBot: 3.0, egg: 0.18, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    body = blobPts(300, sole - 0.55 * HH - D.b, D);
  }
  p.gradFill(body, o.coat ?? o.jacket, mul(o.coat ?? o.jacket, SH_CLOTH), light);
  p.clip(body, () => {
    if (o.stripes) for (let y = chin - 0.1 * HH; y < torsoBot; y += 0.16 * HH) p.poly([[tcx - W, y], [tcx + W, y], [tcx + W, y + 0.07 * HH], [tcx - W, y + 0.07 * HH]], o.stripes, 0);
    if (back) { p.stroke([[tcx, chin + 0.1 * HH], [tcx, torsoBot]], 1.4 * u, shade(o.coat ?? o.jacket, 0.75)); }
    if (o.plaid) { // WHALE: woollen plaid: dark bands both ways, a thin light check between
      const gg = p.g, a0 = gg.globalAlpha;
      gg.globalAlpha = 0.55;
      for (let x = -1.3; x <= 1.31; x += 0.36) p.stroke([[tcx + x * T.a, chin], [tcx + x * T.a, torsoBot]], 3.4 * u, o.plaid);
      for (let y = chin + 0.1 * HH; y < torsoBot; y += 0.24 * HH) p.stroke([[tcx - W, y], [tcx + W, y]], 3.4 * u, o.plaid);
      gg.globalAlpha = 0.3;
      for (let x = -1.12; x <= 1.13; x += 0.36) p.stroke([[tcx + x * T.a, chin], [tcx + x * T.a, torsoBot]], 1.2 * u, "#e9e4d8");
      gg.globalAlpha = a0;
    }
    if (o.belt) {
      const by = o.coat ? torsoBot - 0.05 * HH : torsoBot - 0.2 * HH;
      p.band([[tcx - 1.3 * T.a, by], [tcx + 1.3 * T.a, by]], o.belt, 5 * u, 1.3 * u);
      if (!back) p.poly(rrect(tcx - 5 * u, by - 4.5 * u, tcx + 5 * u, by + 4.5 * u, 1.5 * u), "#c9b98a", 1.3 * u);
    }
    if (!back && o.pockets) for (const s of [-1, 1]) {
      const px = tcx + s * 0.45 * T.a, py = chin + 0.32 * HH;
      p.poly([[px - 8 * u, py], [px + 8 * u, py], [px + 7 * u, py + 6 * u], [px, py + 8 * u], [px - 7 * u, py + 6 * u]], shade(o.jacket, 0.9), 1.3 * u);
    }
    if (!back && o.vest) { // waistcoat in the open coat front, pointed hem
      const vy0 = chin - 0.05 * HH, vy1 = torsoBot - 0.02 * HH, a0 = 0.36 * T.a, a1 = 0.48 * T.a;
      p.poly([[tcx - a0, vy0], [tcx + a0, vy0], [tcx + a1, vy1 - 0.06 * HH], [tcx + 0.12 * T.a, vy1 + 0.04 * HH], [tcx, vy1 - 0.02 * HH], [tcx - 0.12 * T.a, vy1 + 0.04 * HH], [tcx - a1, vy1 - 0.06 * HH]], o.vest, 1.8 * u);
    }
    if (!back && !o.stripes) for (let i = 0; i < (o.coat ? 4 : 3); i++) {
      const y = chin + 0.16 * HH + i * 0.22 * HH;
      p.dot(tcx + 2 * u * facing, y, 2.8 * u, INK); p.dot(tcx + 2 * u * facing, y, 2 * u, o.buttons ?? shade(o.jacket, 0.7));
    }
    if (o.sling && !back) p.band([[tcx + 0.95 * T.a, chin - 0.02 * HH], [tcx - 0.95 * T.a, torsoBot - 0.02 * HH]], "#8e7d50", 3.2 * u, 1 * u);
  });
  p.inkRing(body, ow, thick);
  if (o.coat && !back) p.poly([[tcx - 0.42 * T.a, chin - 0.04 * HH], [tcx, chin + 0.22 * HH], [tcx + 0.42 * T.a, chin - 0.04 * HH], [tcx + 0.3 * T.a, chin + 0.04 * HH], [tcx, chin + 0.12 * HH], [tcx - 0.3 * T.a, chin + 0.04 * HH]], shade(o.coat, 0.85), 1.6 * u);
  if (o.neck && !back) p.poly([[tcx - 0.42 * T.a, chin + 0.01 * HH], [tcx + 0.42 * T.a, chin + 0.01 * HH], [tcx + 2 * u, chin + 0.2 * HH]], o.neck, 1.8 * u);
  if (o.tie && !back) { // WHALE: shirt collar wings + a thin tie with a knot
    const kx = tcx + 2 * u * facing, ky = chin + 0.07 * HH;
    for (const s of [-1, 1]) p.poly([[kx + s * 11 * u, ky - 2 * u], [kx + s * 2.6 * u, ky - 1 * u], [kx + s * 1.4 * u, ky + 8 * u]], shade(o.jacket, 1.25), 1.4 * u);
    p.poly([[kx - 3.2 * u, ky], [kx + 3.2 * u, ky], [kx + 2.6 * u, ky + 5 * u], [kx - 2.6 * u, ky + 5 * u]], o.tie, 1.4 * u);
    p.poly([[kx - 2.6 * u, ky + 5 * u], [kx + 2.6 * u, ky + 5 * u], [kx + 4 * u, ky + 0.46 * HH], [kx, ky + 0.54 * HH], [kx - 4 * u, ky + 0.46 * HH]], o.tie, 1.6 * u);
  }
  if (o.sling && back) rifleBack();
  for (const a of arms) if (a.front === true) drawArm(a);
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  const jit = opts.hatJit ?? 0;
  if (jit) p.rot = [rad(Ah + jit), 300, chin, cpx - 300, cpy - chin];
  drawHead(p, o, 300, hc, H, light, seed, back ? "back" : "front", facing, { expr, look, lookY, lid, mouth: opts.mouth }, opts.hatLift ?? 0, opts.hatDx ?? 0, opts.hatTilt ?? 0);
  if (opts.ear) drawItem(p, "brush", [300 + 0.42 * W, hc - 0.35 * H.b], -62, u);
  if (opts.binos && !back) binos(p, 300 + 7 * u * facing, hc + 1 * u, u, "front", opts.binos === "glint");
  p.rot = null;
  for (const a of arms) if (a.front === "over") drawArm(a);
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "run" | "tiptoe"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** [far arm, near arm] targets in final canvas units */
  hands?: (Hand | null | undefined)[];
  /** extra lean in degrees (+ = forward) */
  lean?: number; mouth?: MouthK; lookY?: number; hatLift?: number;
  /** face turned 3/4 toward the viewer instead of the profile */
  face3q?: boolean;
  binos?: boolean; ear?: boolean;
  /** final2 (chicago): 0..1 knees bent forward when standing (a crouch: the hip drops, the body follows) */
  crouch?: number;
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** side view facing screen-right; footfalls at phase 0 (near) and 0.5 (far). The stance foot is planted: it slides
 *  back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, stride = 1, light = DEF_LIGHT, seed = 1, hands = [] } = opts;
  const Bd = BUILD[o.build ?? "adult"], two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.1, rot: rad(2 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 5 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.42), farCol = mix(o.pants, INK, 0.66), footCol = o.boots;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  const walking = mode === "march" || mode === "run" || mode === "tiptoe";
  if (walking) {
    const S = 370 * stride, liftH = mode === "tiptoe" ? 70 : mode === "run" ? 60 : Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - (mode === "tiptoe" ? 0.06 : 0.035) * Math.sin(Math.PI * stance.s)) + (mode === "tiptoe" ? 10 * u : 0);
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h - (mode === "tiptoe" && L.stance ? 9 * u : 0)],
        pitch: mode === "tiptoe" ? rad(L.stance ? 52 : 40) : L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = mode === "tiptoe" ? 10 : mode === "run" ? 12 : 4 + 2 * Math.cos(2 * two * phase);
    nearFwd = nL.x / (S / 2);
  } else {
    const cr = clamp(opts.crouch ?? 0, 0, 1);
    hipY = ankY - legLen * 0.995 * (1 - 0.34 * cr);
    legs.push({ ank: [300 - (4 + 14 * cr) * u, ankY], pitch: 0, near: false }, { ank: [300 + (4 + 10 * cr) * u, ankY], pitch: 0, near: true });
  }
  lean += opts.lean ?? 0;
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    p.stroke([hp0, knee, L.ank], LEG * u, L.near ? nearCol : farCol);
    leggings(p, o, [knee, lerp2(knee, L.ank, 0.3), L.ank], LEG * u, u);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 12 * u * c, L.ank[1] + 12 * u * s + 0.5 * u],
      7.2 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b;
  let tp = blobPts(tcx, tcy, T);
  if (o.coat) tp = blobPts(tcx, (chin - 0.2 * HH + sole - 0.55 * HH) / 2, { ...T, a: T.a * 1.08, b: 0.5 * ((sole - 0.55 * HH) - (chin - 0.2 * HH)), egg: 0.16 });
  const armCol = mix(o.jacket, INK, 0.45), farArm = mix(o.jacket, INK, 0.62);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const k = mode === "run" ? 1.8 : 1;
  const armOf = (i: number, dflt: [P2, P2, P2]): { pts: [P2, P2, P2]; hd?: Hand } => {
    const hd = hands[i];
    return hd ? { pts: armIK(S, p.U(hd.at), aLen, hd.bend ?? 1, hd.reach, hd.slack), hd } : { pts: dflt };
  };
  const far = armOf(0, swingArm(rad(30 * k) * nearFwd)), near = armOf(1, swingArm(rad(-30 * k) * nearFwd));
  const drawArm = (a: { pts: [P2, P2, P2]; hd?: Hand }, col: string) => {
    if (a.hd?.flex) { const m = lerp2(a.pts[0], a.pts[1], 0.75); p.ell(m[0], m[1] - 5 * u, 9 * u, 7.5 * u, o.jacket, 2.4 * u); }
    sleeve(p, a.pts, u, col, o);
    if (a.hd?.item) drawItem(p, a.hd.item, a.pts[2], a.hd.ang ?? 0, u, a.hd.flag ?? 0, a.hd.open, o.gloves ?? o.skin ?? SKIN);
    hand(p, a.pts[2], u, o);
  };
  if (o.sack) p.ell(tcx - 1.15 * T.a, chin + 0.12 * HH, 0.42 * HH, 0.38 * HH, "#b08a5a", 2.6 * u);
  if (o.sling) { const r0: P2 = [tcx - 1.0 * T.a, torsoBot], r1: P2 = [tcx - 0.2 * T.a, chin - 0.6 * HH]; p.band([r0, r1], "#7a4b2a", 5 * u, 1.4 * u, "round"); p.band([lerp2(r0, r1, 0.62), r1], "#8d949c", 2.4 * u, 1.1 * u, "round"); }
  drawArm(far, farArm);
  p.gradFill(tp, o.coat ?? o.jacket, mul(o.coat ?? o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    if (o.stripes) for (let y = chin - 0.1 * HH; y < torsoBot; y += 0.16 * HH) p.poly([[tcx - W, y], [tcx + W, y], [tcx + W, y + 0.07 * HH], [tcx - W, y + 0.07 * HH]], o.stripes, 0);
    if (o.belt) p.band([[tcx - 1.3 * T.a, torsoBot - 0.2 * HH], [tcx + 1.3 * T.a, torsoBot - 0.2 * HH]], o.belt, 5 * u, 1.3 * u);
    if (o.pockets) { const px = tcx + 0.45 * T.a, py = chin + 0.32 * HH; p.poly([[px - 7 * u, py], [px + 7 * u, py], [px + 6 * u, py + 6 * u], [px - 6 * u, py + 6 * u]], shade(o.jacket, 0.9), 1.3 * u); }
    if (o.vest) p.poly([[tcx + 0.5 * T.a, chin - 0.05 * HH], [tcx + 1.4 * T.a, chin - 0.05 * HH], [tcx + 1.4 * T.a, torsoBot - 0.02 * HH], [tcx + 0.62 * T.a, torsoBot - 0.02 * HH]], o.vest, 1.8 * u);
    if (!o.stripes) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.22 * HH; p.dot(tcx + 0.82 * T.a, y, 2.8 * u, INK); p.dot(tcx + 0.82 * T.a, y, 2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
    if (o.sling) p.band([[tcx - 0.6 * T.a, chin - 0.02 * HH], [tcx + 0.9 * T.a, torsoBot - 0.05 * HH]], "#8e7d50", 3.2 * u, 1 * u);
  });
  p.inkRing(tp, ow, thick);
  if (o.neck) p.poly([[tcx - 0.2 * T.a, chin], [tcx + 0.9 * T.a, chin], [tcx + 0.95 * T.a, chin + 0.16 * HH]], o.neck, 1.8 * u);
  const nearOver = near.hd?.front === "over";
  if (!nearOver) drawArm(near, armCol);
  // ---- head ----
  const hx = 300 + 4 * u;
  const fo: FaceO = { expr, lid, mouth: opts.mouth, lookY: opts.lookY ?? 0 };
  if (opts.face3q) drawHead(p, o, hx, hc, { ...H, asym: 0.05 }, light, seed, "front", 1, fo, opts.hatLift ?? 0);
  else drawHead(p, o, hx, hc, H, light, seed, "side", 1, fo, opts.hatLift ?? 0);
  if (opts.ear) drawItem(p, "brush", [hx - 0.05 * W, hc - 0.4 * H.b], -70, u);
  if (opts.binos) binos(p, hx + 0.36 * W, hc, u, "side");
  if (nearOver) drawArm(near, armCol);
  p.rot = null;
};

// ---------------- cyclists ----------------
/** a bicycle and its rider in one drawing, in PERSON units (1 unit = SU m) shrunk by 1 / CYCLE_S into the card, so the
 *  card can be placed at scale CYCLE_S. view: side (fs = foreshortening of the side view, 3/4 bikes), front or back. */
export const CYCLE_S = 1.3;
export type CycleOpts = {
  view: "side" | "front" | "back"; fs?: number; crank?: number; wheel?: number; brake?: number; stopped?: boolean;
  expr?: Expr; blink?: number; face3q?: boolean; light?: number; seed?: number; frame?: string;
  /** baguette in the basket: 0 = in, > 0 = flying up by this many person units, < 0 = no basket */
  baguette?: number; hatLift?: number; look?: number; mouth?: MouthK;
  /** front view: the catching hand reaches up */
  catchUp?: number;
};
export const cycleCard = (p: Pen, o: Outfit, c: CycleOpts) => {
  const g = p.g;
  g.save(); g.translate(300, 975); g.scale(1 / CYCLE_S, 1 / CYCLE_S); g.translate(-300, -975);
  if (c.view === "side") cycleSide(p, o, c); else cycleFront(p, o, c);
  g.restore();
};

const WHEEL_R = 118;
const wheelSide = (p: Pen, cx: number, cy: number, fs: number, spin: number, u: number) => {
  for (let i = 0; i < 6; i++) { const a = spin + (i * Math.PI) / 3; p.stroke([[cx, cy], [cx + Math.cos(a) * WHEEL_R * 0.92 * fs, cy + Math.sin(a) * WHEEL_R * 0.92]], 1.4 * u, "#8a8590"); }
  p.ell(cx, cy, WHEEL_R * fs, WHEEL_R, null, 9 * u);
  p.ell(cx, cy, WHEEL_R * fs - 3 * u, WHEEL_R - 3 * u, null, 1.6 * u);
  p.ell(cx, cy, 6 * u * fs + 2, 6 * u, "#c9ccd2", 1.6 * u);
};

const cycleSide = (p: Pen, o: Outfit, c: CycleOpts) => {
  const fs = Math.max(0.3, c.fs ?? 1), seed = c.seed ?? 1, light = c.light ?? DEF_LIGHT, u = 2.36, frame = c.frame ?? "#3d6b55";
  const X = (dx: number) => 300 + dx * fs, gy = 975, wy = gy - WHEEL_R;
  const brake = c.brake ?? 0, pitch = -rad(5) * brake;
  p.rot = pitch ? [pitch, X(200), gy] : null;
  const rearC: P2 = [X(-190), wy], frontC: P2 = [X(190), wy], BB: P2 = [X(-20), gy - 108], seatP: P2 = [X(-78), gy - 300], headT: P2 = [X(140), gy - 285];
  const bar: P2 = [X(150), gy - 335], crank = c.crank ?? 0, CR = 50;
  const pedal = (a: number): P2 => [BB[0] + Math.cos(a) * CR * fs, BB[1] + Math.sin(a) * CR];
  // far leg first (behind the bike), wheels, frame, near leg, rider
  const Bd = BUILD.adult, H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.08 }, HH = 2 * H.b, legLen = (Bd.legs + 0.12) * HH - 4 * u;
  const hip: P2 = [seatP[0] + 4, seatP[1] - 14];
  const legTo = (ank: P2, col: string) => {
    const knee = ik(hip, ank, legLen / 2, legLen / 2);
    p.stroke([hip, knee, ank], LEG * u, col);
    leggings(p, o, [knee, lerp2(knee, ank, 0.3), ank], LEG * u, u);
    footStroke(p, [ank[0] - 4 * u, ank[1]], [ank[0] + 11 * u, ank[1] + u], 7.2 * u, o.boots);
  };
  const stopped = !!c.stopped;
  legTo(pedal(crank + Math.PI), mix(o.pants, INK, 0.66));
  wheelSide(p, rearC[0], rearC[1], fs, c.wheel ?? 0, u);
  wheelSide(p, frontC[0], frontC[1], fs, (c.wheel ?? 0) + 0.4, u);
  const tube = (a: P2, b: P2) => p.band([a, b], frame, 5 * u, 1.2 * u, "round");
  tube(rearC, BB); tube(rearC, [seatP[0] + 6, seatP[1] + 30]); tube(BB, [seatP[0] + 4, seatP[1] + 20]); tube(BB, [headT[0], headT[1] + 18]);
  tube([seatP[0] + 6, seatP[1] + 26], headT); tube(headT, frontC); tube(headT, [bar[0] - 6, bar[1] + 6]);
  p.band([[bar[0] - 22 * fs, bar[1] + 4], [bar[0] + 10 * fs, bar[1] - 2]], "#3a3b42", 3.2 * u, 1 * u, "round");
  p.poly(rrect(seatP[0] - 26 * fs, seatP[1] - 8, seatP[0] + 22 * fs, seatP[1] + 6, 6), "#3a2c28", 1.6 * u);
  p.stroke([pedal(crank), pedal(crank + Math.PI)], 3 * u, "#5a5560");
  p.ell(BB[0], BB[1], 9 * fs + 3, 9, "#c9ccd2", 1.6 * u);
  if ((c.baguette ?? -1) >= 0) { // basket over the front wheel, baguette
    const bx = frontC[0] - 4, by = bar[1] + 18;
    const bg = c.baguette ?? 0, fl = bg > 0;
    const b0: P2 = [bx - 10 * fs, by + 6 - bg], b1: P2 = [bx + 34 * fs, by - 74 - bg];
    const brot = fl ? rad(30) * Math.min(1, bg / 80) : 0;
    const [q0, q1] = rotPts([b0, b1], brot, (b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2);
    if (!fl) p.band([q0, q1], "#d9a35a", 11 * u, 1.4 * u, "round");
    p.poly(rrect(bx - 40 * fs, by, bx + 40 * fs, by + 50, 8), "#b98a4e", 2.2 * u);
    for (let i = 1; i < 4; i++) p.stroke([[bx - 40 * fs + i * 20 * fs, by + 4], [bx - 40 * fs + i * 20 * fs, by + 46]], 1.2 * u, "#7d5a30");
    if (fl) p.band([q0, q1], "#d9a35a", 11 * u, 1.4 * u, "round");
  }
  // near leg: on the pedal, or the foot down on the ground when stopped
  legTo(stopped ? [X(-10) + 30, gy - 4 * u] : pedal(crank), mix(o.pants, INK, 0.42));
  // rider torso leaning toward the bars, arms to the grip
  const leanA = rad(stopped ? 12 : 22);
  const chin: P2 = [hip[0] + Math.sin(leanA) * (Bd.torso * HH + 0.12 * HH), hip[1] - Math.cos(leanA) * (Bd.torso * HH + 0.12 * HH)];
  const T: Blob = { a: 0.31 * 2 * H.a, b: 0.5 * Bd.torso * HH * 1.1, nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06, rot: leanA, noise: 0.006, seed: seed + 7 };
  const tc = lerp2(hip, chin, 0.47), tp = blobPts(tc[0], tc[1], T);
  const S = lerp2(hip, chin, 0.86), grip: P2 = [bar[0] - 14 * fs, bar[1] + 2], aLen = 0.95 * HH;
  const farArm = armIK(S, grip, aLen, 1);
  p.stroke(curve(...farArm), LIMB * u, mix(o.jacket, INK, 0.62));
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => { for (let i = 0; i < 3; i++) { const q = lerp2(hip, chin, 0.3 + 0.2 * i); p.dot(q[0] + 0.8 * T.a * Math.cos(leanA), q[1] + 0.8 * T.a * Math.sin(leanA), 2.4 * u, o.buttons ?? shade(o.jacket, 0.7)); } });
  p.inkRing(tp, 5 * u, thickAngle(light));
  if (o.neck) p.poly([[chin[0] - 14, chin[1] + 4], [chin[0] + 30, chin[1] + 2], [chin[0] + 26, chin[1] + 34]], o.neck, 1.8 * u);
  const nearArm = armIK(S, [grip[0] + 4, grip[1] + 4], aLen, 1);
  p.stroke(curve(...nearArm), LIMB * u, mix(o.jacket, INK, 0.45));
  p.dot(nearArm[2][0], nearArm[2][1], HANDR * u);
  const hc = chin[1] - H.b, hx = chin[0] + 6;
  const fo: FaceO = { expr: c.expr ?? "neutral", lid: c.blink ?? 0, look: c.look ?? 0, mouth: c.mouth };
  if (c.face3q) drawHead(p, o, hx, hc, { ...H, asym: 0.05 }, light, seed, "front", 1, fo, c.hatLift ?? 0);
  else drawHead(p, o, hx, hc, H, light, seed, "side", 1, fo, c.hatLift ?? 0);
  p.rot = null;
};

const cycleFront = (p: Pen, o: Outfit, c: CycleOpts) => {
  const back = c.view === "back", seed = c.seed ?? 1, light = c.light ?? DEF_LIGHT, u = 2.36, frame = c.frame ?? "#3d6b55";
  const gy = 975, brake = c.brake ?? 0, dip = 14 * brake, crank = c.crank ?? 0;
  const Bd = BUILD.adult, H = headBlob(seed, Bd.a, 0), HH = 2 * H.b, W = 2 * H.a;
  // wheel (end-on), fork / mudguard
  const wy = gy - WHEEL_R;
  p.poly(rrect(300 - 13, wy - WHEEL_R + dip * 0.3, 300 + 13, gy, 12), "#2a2530", 2 * u);
  p.band([[300 - 16, wy + dip * 0.3], [300 - 10, gy - 300 + dip]], frame, 4 * u, 1.1 * u);
  p.band([[300 + 16, wy + dip * 0.3], [300 + 10, gy - 300 + dip]], frame, 4 * u, 1.1 * u);
  if (back) p.poly(rrect(300 - 22, wy - WHEEL_R - 14, 300 + 22, wy - WHEEL_R + 30, 10), frame, 2 * u);
  const hipY = gy - 300 + dip, bar = gy - 352 + dip;
  // legs: knees out, feet on the pedals going up and down (or one foot on the ground)
  const pedY = (a: number) => gy - 108 + Math.sin(a) * 46 + dip * 0.5;
  for (const [side, a] of [[-1, crank], [1, crank + Math.PI]] as const) {
    const foot: P2 = c.stopped && side === 1 ? [300 + 96, gy - 4 * u] : [300 + side * 46, pedY(a)];
    const hp: P2 = [300 + side * 14 * u, hipY], kn: P2 = [300 + side * (52 + 0.5 * Math.max(0, gy - 108 - foot[1])), (hipY + foot[1]) / 2 - 24];
    const pts = curve(hp, kn, foot);
    p.stroke(pts, LEG * u, mix(o.pants, INK, 0.42)); leggings(p, o, pts, LEG * u, u);
    footStroke(p, [foot[0] - 7 * u, foot[1]], [foot[0] + 7 * u, foot[1]], 7.2 * u, o.boots);
  }
  // handlebar (drawn behind the rider when seen from behind) + basket
  const handlebar = () => {
    p.band([[300 - 150, bar + 6], [300 - 60, bar - 4], [300 + 60, bar - 4], [300 + 150, bar + 6]], "#3a3b42", 3.4 * u, 1.1 * u, "round");
    for (const s of [-1, 1]) p.band([[300 + s * 150, bar + 6], [300 + s * 172, bar + 10]], "#2a2530", 6 * u, 1.1 * u, "round");
    p.ell(300, bar + 30, 16, 12, "#d6d8dc", 2 * u); // lamp
  };
  const basket = () => {
    if ((c.baguette ?? -1) < 0 || back) return;
    const bg = c.baguette ?? 0, by = bar + 26;
    if (bg <= 0) p.band([[300 + 16, by + 10], [300 + 44, by - 92]], "#d9a35a", 11 * u, 1.4 * u, "round");
    p.poly(rrect(300 - 64, by, 300 + 64, by + 70, 10), "#b98a4e", 2.2 * u);
    for (let i = 1; i < 6; i++) p.stroke([[300 - 64 + i * 21, by + 4], [300 - 64 + i * 21, by + 66]], 1.2 * u, "#7d5a30");
    if (bg > 0) { const t = bg; p.band(rotPts([[300 + 10, by - 10 - t], [300 + 70, by - 90 - t]], rad(25 + t * 0.3), 300 + 40, by - 50 - t), "#d9a35a", 11 * u, 1.4 * u, "round"); }
  };
  if (back) handlebar();
  // torso
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b;
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: 0.12, asym: 0, rot: 0, noise: 0.006, seed: seed + 7 };
  const tp = blobPts(300, torsoBot - T.b, T), aLen = 0.95 * HH;
  const armC = mix(o.jacket, INK, 0.45);
  const arms: [P2, P2, P2][] = [-1, 1].map((s) => {
    const S: P2 = [300 + s * 0.82 * T.a, chin + 0.13 * HH];
    const tgt: P2 = s === 1 && (c.catchUp ?? 0) > 0 ? [300 + 70, chin - (c.catchUp ?? 0)] : [300 + s * 140, bar + 4];
    return armIK(S, tgt, aLen, -s);
  });
  if (back) for (const a of arms) p.stroke(curve(...a), LIMB * u, armC);
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => { if (!back) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.22 * HH; p.dot(300, y, 2.8 * u, INK); p.dot(300, y, 2 * u, o.buttons ?? shade(o.jacket, 0.7)); } });
  p.inkRing(tp, 5 * u, thickAngle(light));
  if (o.neck && !back) p.poly([[300 - 0.42 * T.a, chin + 2], [300 + 0.42 * T.a, chin + 2], [300 + 4, chin + 0.2 * HH]], o.neck, 1.8 * u);
  if (!back) { handlebar(); basket(); for (const a of arms) { p.stroke(curve(...a), LIMB * u, armC); p.dot(a[2][0], a[2][1], HANDR * u); } }
  drawHead(p, o, 300, hc, H, light, seed, back ? "back" : "front", 0, { expr: c.expr ?? "neutral", lid: c.blink ?? 0, look: c.look ?? 0, mouth: c.mouth }, c.hatLift ?? 0);
};

// ---------------- animals and set cards (600 x 1000 design, placed as lit cards) ----------------
/** a cow, side view facing screen-right, standing on y = 975; jump 0..1 splays the legs; shock = eye pop */
export const cowCard = (p: Pen, jump: number, shock: boolean, light = DEF_LIGHT) => {
  const u = 2.2, legY = 975, bodyY = 760 - 30 * jump, thick = thickAngle(light);
  const legs: [number, number][] = [[-150, -1], [-110, -1], [130, 1], [165, 1]];
  for (const [x, s] of legs) {
    const top: P2 = [300 + x * 0.9, bodyY + 60], foot: P2 = [300 + x * 0.9 + s * 40 * jump, legY - 40 * jump];
    p.stroke([top, foot], 22, INK); p.stroke([top, foot], 15, "#f4f0ea");
    p.poly(rrect(foot[0] - 11, foot[1] - 6, foot[0] + 11, foot[1] + 6, 4), "#3a2e2a", 2 * u);
  }
  const body = blobPts(300, bodyY, { a: 205, b: 105, nTop: 2.6, nBot: 2.8, egg: 0, asym: 0, rot: 0, noise: 0.01, seed: 4 });
  p.shadedFill(body, "#f7f3ee", "#ddd6dc", light, 205);
  p.clip(body, () => { for (const [x, y, r] of [[-110, -40, 55], [40, 30, 62], [140, -50, 40], [-30, -95, 38]]) p.ell(300 + x, bodyY + y, r, r * 0.8, "#2e2628", 0); });
  p.inkRing(body, 10, thick);
  p.line([[300 - 200, bodyY - 40], [300 - 232, bodyY + 30 - 40 * jump], [300 - 236, bodyY + 70 - 60 * jump]], "#f4f0ea", 6, true);
  p.ell(300 - 236, bodyY + 78 - 60 * jump, 10, 14, "#2e2628", 2 * u);
  const hx = 300 + 220, hy = bodyY - 70 - 20 * jump;
  p.ell(hx - 30, hy - 52, 22, 10, "#f7f3ee", 2.2 * u, 0, 360, -30);
  p.ell(hx + 34, hy - 52, 22, 10, "#f7f3ee", 2.2 * u, 0, 360, 30);
  for (const s of [-1, 1]) p.stroke([[hx + s * 14, hy - 56], [hx + s * 20, hy - 82]], 7, "#efe6c8");
  const hd = blobPts(hx, hy, { a: 62, b: 66, nTop: 2.4, nBot: 2.2, egg: 0.1, asym: 0, rot: 0, noise: 0.01, seed: 7 });
  p.shadedFill(hd, "#f7f3ee", "#ddd6dc", light, 62);
  p.inkRing(hd, 9, thick);
  p.poly(rrect(hx - 50, hy + 18, hx + 50, hy + 66, 22), "#f1a9b6", 2.2 * u);
  for (const s of [-1, 1]) p.ell(hx + s * 20, hy + 40, 6, 8, "#7a3a48", 0);
  for (const s of [-1, 1]) {
    if (shock) { p.ell(hx + s * 24, hy - 12, 15, 15, WHITE, 2.4 * u); p.dot(hx + s * 24, hy - 10, 5); }
    else p.ell(hx + s * 22, hy - 10, 6, 8, INK, 0);
  }
  if (shock) p.ell(hx, hy + 76, 16, 12, MOUTH, 2 * u);
};

export type BirdPose = "up" | "down" | "sit" | "peck";
/** a small round bird, side view facing screen-right, feet on y = 975 (the card is placed at a small scale) */
export const birdCard = (p: Pen, pose: BirdPose, light = DEF_LIGHT) => {
  const thick = thickAngle(light), peck = pose === "peck";
  p.rot = peck ? [rad(28), 300, 940] : null;
  if (pose === "sit" || peck) for (const dx of [-20, 20]) p.stroke([[300 + dx, 900], [300 + dx + 6, 970]], 10, "#e2903a");
  const body = blobPts(300, 790, { a: 170, b: 130, nTop: 2.2, nBot: 2.2, egg: 0.08, asym: 0.05, rot: rad(-8), noise: 0.006, seed: 3 });
  if (pose === "up") p.poly([[260, 760], [180, 520], [380, 700]], "#46597f", 14);
  p.shadedFill(body, "#5d73a3", "#44577f", light, 170);
  p.clip(body, () => p.ell(340, 860, 120, 80, "#f3eee6", 0));
  p.inkRing(body, 22, thick);
  p.poly([[130, 760], [40, 720], [60, 800]], "#46597f", 12);
  if (pose === "down") p.poly([[250, 790], [170, 1000 - 40], [380, 820]], "#46597f", 14);
  else if (pose !== "up") p.ell(260, 800, 95, 55, "#4c6190", 12, 0, 360, -12);
  p.poly([[455, 735], [540, 760], [455, 785]], "#f0a23a", 10);
  p.dot(420, 730, 16);
  p.rot = null;
};

// ---------------- MONTGOLFIER: farm animals with the cast's faces (same Expr table, 3/4 two-eye faces) ----------------
export type AnimalO = { expr: Expr; blink?: number; look?: number; lookY?: number; mouth?: MouthK; light?: number;
  /** sheep: back-leg kick 0..1, chewing phase, grass in the mouth, rosette; duck/rooster: wing angle (deg, + = up), beak open 0..1, hurt wing */
  kick?: number; chew?: number; grass?: boolean; rosette?: boolean; wing?: number; wing2?: number; beak?: number; hurt?: boolean; puff?: number; walk?: number; tear?: boolean;
  /** LAKE: duck colours ("mallard" green head, "rubber" bath duck) and afloat (no legs) */
  palette?: "mallard" | "rubber"; swim?: boolean };
const animalFace = (p: Pen, cx: number, cy: number, u: number, o: AnimalO, skin: string, sep = 30) => {
  const F = FACE[o.expr], lid = o.blink ?? 0;
  for (const side of [-1, 1]) {
    const x = cx + side * (sep / 2) * u, kind = eyeKind(F.eye[side > 0 ? 1 : 0], lid);
    eye(p, kind, x, cy, u, side, o.look ?? 0.6, o.lookY ?? 0, skin);
    const [dI, dO] = side > 0 && F.brow2 ? F.brow2 : F.brow, by = cy - 17 * u;
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
    else taper(p, [x - side * 8 * u, by + dI * u], [x + side * 8 * u, by + dO * u], 5 * u, 2.5 * u);
  }
  return F;
};
const OPEN_M = new Set<MouthK>(["O", "grin", "laugh", "teethWide", "teeth"]);

/** a sheep, side view facing screen-right, hooves on y = 975; wool cloud body, beige face, two-eye 3/4 face */
export const sheepCard = (p: Pen, o: AnimalO) => {
  const light = o.light ?? DEF_LIGHT, thick = thickAngle(light), k = o.kick ?? 0, bob = 6 * Math.sin((o.walk ?? 0) * Math.PI * 2);
  const by = 740 - 10 * k + bob, bx = 270 + 18 * k, leg = "#5a4f5a";
  // legs (front pair stands, back pair: one kicks back on `kick`)
  const legs: [number, number, number][] = [[175, 0, 1], [215, 0, 0], [330, 0, 0], [370, 0, 0]];
  for (const [x, , kicks] of legs) {
    const top: P2 = [bx + x - 270, by + 90];
    const sw = 22 * Math.sin((o.walk ?? 0) * Math.PI * 2 + x);
    const foot: P2 = kicks ? [top[0] - 230 * k + sw * (1 - k), 975 - 150 * k] : [top[0] + sw, 975];
    p.stroke([top, foot], 34, INK); p.stroke([top, foot], 22, leg);
    p.ell(foot[0], foot[1] - 4, 15, 9, "#2e2630", 0);
  }
  // wool: a scalloped cloud
  const body: P2[] = [];
  for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2, r = 1 + 0.075 * Math.abs(Math.cos(7 * a)); body.push([bx + 175 * r * Math.cos(a), by + 125 * r * Math.sin(a)]); }
  p.shadedFill(body, "#faf6ee", "#d8d2dc", light, 175);
  p.clip(body, () => { for (const [dx, dy] of [[-90, -40], [-20, 20], [60, -50], [-110, 50], [90, 40], [10, -80]]) p.arc(bx + dx, by + dy, 26, 18, 200, 340, 4, "#d9d1cf"); });
  p.inkRing(body, 11, thick);
  // tail tuft
  p.ell(bx - 182, by - 30, 26, 22, "#faf6ee", 8);
  // head: beige face with a wool cap and floppy ears
  const hx = bx + 205, hy = by - 95 + 10 * k, hb = blobPts(hx, hy, { a: 72, b: 84, nTop: 2.3, nBot: 2.0, egg: -0.12, asym: 0, rot: rad(-14), noise: 0.006, seed: 11 });
  p.ell(hx - 62, hy - 30, 38, 15, "#cdb9a6", 7, 0, 360, -24 - 10 * k);                 // back ear
  p.shadedFill(hb, "#e2d2c0", "#c9b4a2", light, 72); p.inkRing(hb, 10, thick);
  p.ell(hx + 62, hy - 34, 36, 14, "#e2d2c0", 7, 0, 360, 22 + 10 * k);                  // front ear
  const cap: P2[] = []; for (let i = 0; i <= 30; i++) { const a = Math.PI + (i / 30) * Math.PI, r = 1 + 0.12 * Math.abs(Math.cos(5 * a)); cap.push([hx - 6 + 60 * r * Math.cos(a), hy - 56 + 34 * r * Math.sin(a)]); }
  p.poly(cap, "#faf6ee", 8);
  const F = animalFace(p, hx + 6, hy - 6, 2.1, o, "#e2d2c0", 32);
  // muzzle: nose + mouth (chewing shifts the jaw)
  const ch = o.chew !== undefined ? Math.sin(o.chew) : 0, mk = o.mouth ?? F.mouth;
  p.ell(hx + 18, hy + 38, 6, 4, INK, 0); p.ell(hx + 40, hy + 36, 6, 4, INK, 0);
  mouth(p, o.chew !== undefined ? (ch > 0 ? "smile" : "dash") : mk, hx + 28 + 4 * ch, hy + 58 + 3 * ch, 2.0, 0.8);
  if (o.grass) for (const [dx, a] of [[0, -30], [8, -10], [-6, -50]]) p.stroke([[hx + 30 + dx, hy + 60], [hx + 30 + dx + 40 * Math.cos(rad(a)), hy + 60 + 40 * Math.sin(rad(a)) - 4 * ch]], 6, "#4f9a3c");
  if (o.rosette) { // the name rosette at the neck
    const rx = hx - 40, ry = hy + 80;
    p.poly([[rx - 8, ry + 10], [rx - 26, ry + 78], [rx - 10, ry + 66], [rx + 2, ry + 82], [rx + 6, ry + 12]], "#3f70bd", 5);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; p.ell(rx + 26 * Math.cos(a), ry + 26 * Math.sin(a), 14, 14, i % 2 ? "#3f70bd" : "#5b8ad6", 4); }
    p.ell(rx, ry, 17, 17, "#e8b830", 5);
  }
  if (o.tear) p.ell(hx - 20, hy + 20, 5, 8, "#9fd4ff", 3);
  if (o.expr === "nervous") p.ell(hx - 66, hy - 40, 7, 11, "#9fd4ff", 4);
};

/** a white duck (or palette "mallard" / "rubber" bath duck), side view facing screen-right, feet on y = 975; wing angle in degrees (+ = raised),
 *  beak 0..1 open; swim = no legs (afloat) */
export const duckCard = (p: Pen, o: AnimalO) => {
  const light = o.light ?? DEF_LIGHT, thick = thickAngle(light), bob = 5 * Math.sin((o.walk ?? 0) * Math.PI * 2), OR = "#f29a2a";
  const mal = o.palette === "mallard", rub = o.palette === "rubber";
  const BODY = mal ? "#b9ad9a" : rub ? "#ffd531" : "#fbfaf5", BODY_S = mal ? "#8d8472" : rub ? "#e0a512" : "#dcdce6";
  const HEAD = mal ? "#3b9a62" : BODY, HEAD_S = mal ? "#26774a" : BODY_S;
  const WING = mal ? "#a79b88" : rub ? "#ffcb1c" : "#f4f3ee", WING_S = mal ? "#84796a" : rub ? "#dea013" : "#cfd0dc";
  const BILL = mal ? "#e8c42f" : rub ? "#f58a1f" : OR;
  const by = 815 + bob;
  if (!o.swim) for (const [x, ph] of [[255, 0], [315, Math.PI]] as [number, number][]) {           // legs + webbed feet
    const sw = 16 * Math.sin((o.walk ?? 0) * Math.PI * 2 + ph), top: P2 = [x, by + 80], foot: P2 = [x + sw, 966];
    p.stroke([top, foot], 18, INK); p.stroke([top, foot], 10, OR);
    p.poly([[foot[0] - 14, foot[1] + 6], [foot[0] + 34, foot[1] + 2], [foot[0] + 30, foot[1] + 12], [foot[0] - 14, foot[1] + 12]], OR, 5);
  }
  const body = blobPts(285, by, { a: 165, b: 100, nTop: 2.3, nBot: 2.1, egg: 0.1, asym: 0.12, rot: rad(-6), noise: 0.005, seed: 21 });
  body.push([100, by - 70], [80, by - 92], [118, by - 60]);                              // tail flick (appended to the contour)
  const hx = 420 + 4 * (o.puff ?? 0), hy = 610 + bob;
  p.line([[365, by - 40], [hx - 10, hy + 40]], HEAD, 70);                                 // neck
  p.shadedFill(body, BODY, BODY_S, light, 165);
  if (mal) p.clip(body, () => { p.ell(405, by + 10, 70, 105, "#8a5a3a", 0); p.ell(150, by - 8, 70, 40, "#6f6a60", 0); });
  p.inkRing(body, 11, thick);
  if (mal) p.band([[363, by - 116], [427, by - 82]], "#fbfaf5", 12, 3);                // white neck ring
  const hd = blobPts(hx, hy, { a: 78, b: 74, nTop: 2.1, nBot: 2.1, egg: 0, asym: 0, rot: 0, noise: 0.004, seed: 22 });
  p.shadedFill(hd, HEAD, HEAD_S, light, 78); p.inkRing(hd, 10, thick);
  const b = (o.beak ?? 0) * 26;                                                           // bill: upper + lower
  p.poly([[hx + 50, hy + 8], [hx + 132, hy + 16 - b * 0.3], [hx + 128, hy + 30 - b * 0.3], [hx + 52, hy + 30]], BILL, 7);
  p.poly([[hx + 52, hy + 30], [hx + 120, hy + 34 + b], [hx + 112, hy + 46 + b], [hx + 50, hy + 42]], mul(BILL, [0.9, 0.8, 0.8]), 7);
  animalFace(p, hx + 8, hy - 12, 2.2, { ...o, mouth: undefined }, HEAD, 34);
  // wing about the shoulder
  const wa = rad(-(o.wing ?? 0)), sx = 340, sy = by - 40;
  const wing = rotPts([[sx, sy], [sx - 70, sy - 26], [sx - 190, sy + 6], [sx - 210, sy + 30], [sx - 170, sy + 36], [sx - 185, sy + 52], [sx - 120, sy + 58], [sx - 30, sy + 50]], wa, sx, sy);
  p.shadedFill(wing, WING, WING_S, light, 110);
  if (mal) p.clip(wing, () => p.ell(sx - 110, sy + 36, 46, 11, "#3f6fbf", 0));
  p.inkRing(wing, 9, thick);
  if (o.tear) p.ell(hx - 18, hy + 10, 5, 8, "#9fd4ff", 3);
};

export type EgretPose = "stand" | "up" | "mid" | "down";
/** LAKE: a great egret, side view facing screen-right, feet on y = 975 (standing ~ 780 units tall, wings out ~ 700 wide in flight).
 *  stand = on the bank; up / mid / down = the wing-beat of a take-off (neck folded, legs trailing). shock = big startled eye. */
export const egretCard = (p: Pen, pose: EgretPose, o: { expr?: Expr; blink?: number; light?: number; beak?: number } = {}) => {
  const light = o.light ?? DEF_LIGHT, thick = thickAngle(light), WH = "#fbfaf7", SH = "#d5d9e6", YL = "#f2b72a", LEG = "#3a3438", fly = pose !== "stand";
  const bx = 300, by = fly ? 640 : 700;                                                    // body centre
  const body = blobPts(bx, by, { a: 150, b: 92, nTop: 2.2, nBot: 2.3, egg: 0.1, asym: 0.1, rot: rad(fly ? -18 : -8), noise: 0.005, seed: 51 });
  body.push([bx - 150, by + 10], [bx - 205, by + 36], [bx - 150, by + 46]);                // tail
  const hx = fly ? 440 : 440, hy = fly ? 570 : 190;
  // legs
  if (fly) for (const [dy, c] of [[0, "#2c2629"], [20, LEG]] as [number, string][]) {
    p.stroke([[bx - 130, by + 40 + dy], [bx - 230, by + 100 + dy], [bx - 290, by + 126 + dy]], 14, INK); p.stroke([[bx - 130, by + 40 + dy], [bx - 230, by + 100 + dy], [bx - 290, by + 126 + dy]], 7, c);
  } else for (const x of [bx - 20, bx + 40]) {
    p.stroke([[x, by + 60], [x + 4, 880], [x + 2, 960]], 15, INK); p.stroke([[x, by + 60], [x + 4, 880], [x + 2, 960]], 8, LEG);
    p.stroke([[x - 6, 968], [x + 36, 972]], 14, INK); p.stroke([[x - 6, 968], [x + 36, 972]], 8, LEG);
  }
  // far wing (behind the body)
  const wing = (ang: number, far: boolean) => {
    const sx = bx + 30, sy = by - 40, sc = far ? 0.92 : 1;
    const base: P2[] = [[sx, sy], [sx - 70, sy - 46], [sx - 200, sy - 40], [sx - 330, sy - 6], [sx - 305, sy + 28], [sx - 332, sy + 52], [sx - 256, sy + 66], [sx - 270, sy + 92], [sx - 170, sy + 84], [sx - 30, sy + 58]];
    const pts = rotPts(base.map(([x, y]) => [sx + (x - sx) * sc, sy + (y - sy) * sc] as P2), rad(ang), sx, sy);
    p.shadedFill(pts, far ? SH : WH, "#c3c8da", light, 120); p.inkRing(pts, 9, thick);
    for (let k = 1; k <= 3; k++) { const a = rotPts([[sx - 90 - 55 * k, sy - 10], [sx - 120 - 60 * k, sy + 66 - 6 * k]], rad(ang), sx, sy); p.stroke(a, 3.5, "#aeb4c8"); }
  };
  const wa = pose === "up" ? 62 : pose === "mid" ? 14 : -26;
  if (fly) wing(wa - 14, true);
  // neck (S-curve standing; folded back in flight)
  const neck: P2[] = fly ? curve([bx + 110, by - 20], [bx + 140, by - 70], [hx - 10, hy + 30], 8)
    : curve([bx + 100, by - 30], [bx + 200, by - 330], [hx - 6, hy + 50], 12).map(([x, y], i, a) => [x + 26 * Math.sin((i / (a.length - 1)) * Math.PI * 2), y] as P2);
  p.band(neck, WH, fly ? 46 : 38, 6, "round");
  p.shadedFill(body, WH, SH, light, 150); p.inkRing(body, 11, thick);
  if (fly) wing(wa, false);
  // head + bill + eye
  const hd = blobPts(hx, hy, { a: fly ? 52 : 46, b: fly ? 46 : 42, nTop: 2.1, nBot: 2.1, egg: 0, asym: 0, rot: 0, noise: 0.004, seed: 52 });
  p.shadedFill(hd, WH, SH, light, 50); p.inkRing(hd, 9, thick);
  const bk = (o.beak ?? 0) * 18;
  p.poly([[hx + 34, hy - 8], [hx + 138, hy + 8 - bk * 0.3], [hx + 34, hy + 14]], YL, 6);
  p.poly([[hx + 34, hy + 14], [hx + 110, hy + 14 + bk], [hx + 34, hy + 24]], mul(YL, [0.9, 0.8, 0.7]), 6);
  const F = FACE[o.expr ?? "neutral"], lid = o.blink ?? 0, u = 1.9;
  eye(p, eyeKind(F.eye[1], lid), hx + 12, hy - 8, u, 1, 0.6, 0, WH);
  const [dI, dO] = F.brow2 ?? F.brow;
  if (F.eye[1] !== "shock") taper(p, [hx + 22, hy - 24 + dI * u * 0.6], [hx - 2, hy - 26 + dO * u * 0.6], 5, 2.5);
};

/** a rooster, side view facing screen-right, feet on y = 975: comb, wattle, sickle tail; hurt = a drooping bandaged wing */
export const roosterCard = (p: Pen, o: AnimalO) => {
  const light = o.light ?? DEF_LIGHT, thick = thickAngle(light), bob = 5 * Math.sin((o.walk ?? 0) * Math.PI * 2), YL = "#f2c230", pf = o.puff ?? 0;
  const by = 790 + bob;
  for (const [x, ph] of [[255, 0], [320, Math.PI]] as [number, number][]) {
    const sw = 16 * Math.sin((o.walk ?? 0) * Math.PI * 2 + ph), top: P2 = [x, by + 100], foot: P2 = [x + sw, 970];
    p.stroke([top, foot], 18, INK); p.stroke([top, foot], 10, YL);
    for (const a of [-20, 0, 25]) p.stroke([foot, [foot[0] + 34 * Math.cos(rad(a)) * (a < 0 ? -0.7 : 1), foot[1] + 6]], 8, YL);
  }
  // sickle tail: three dark green plumes + a red one
  for (const [dx, dy, c] of [[-10, -230, "#2c4a3e"], [-60, -200, "#24443a"], [-110, -150, "#2c4a3e"], [-130, -90, "#b8442a"]] as [number, number, string][]) {
    const base: P2 = [175, by - 10], tip: P2 = [175 + dx - 40, by + dy];
    const pl = [...curve(base, [base[0] - 30 + dx * 0.4, by + dy * 0.6 - 30], tip, 10), ...curve(tip, [base[0] + 10 + dx * 0.3, by + dy * 0.5], [base[0] + 30, by + 10], 10).slice(1)];
    p.poly(pl, c, 8);
  }
  const body = blobPts(290, by, { a: 145 * (1 + 0.08 * pf), b: 120 * (1 + 0.1 * pf), nTop: 2.2, nBot: 2.2, egg: 0.14, asym: 0.1, rot: rad(-14), noise: 0.006 + 0.02 * pf, seed: 31 });
  const hx = 420, hy = 600 + bob - 10 * pf;
  p.line([[370, by - 60], [hx - 6, hy + 40]], "#e3843a", 76);                             // neck hackles
  p.shadedFill(body, "#d9692e", "#9a3c26", light, 145); p.inkRing(body, 11, thick);
  // comb + wattle
  p.poly([[hx - 40, hy - 52], [hx - 34, hy - 100], [hx - 12, hy - 70], [hx + 4, hy - 112], [hx + 20, hy - 72], [hx + 42, hy - 100], [hx + 44, hy - 46]], "#e0352c", 8);
  const hd = blobPts(hx, hy, { a: 68, b: 68, nTop: 2.1, nBot: 2.0, egg: 0, asym: 0, rot: 0, noise: 0.004, seed: 32 });
  p.shadedFill(hd, "#ec9a48", "#c8723a", light, 68); p.inkRing(hd, 10, thick);
  const b = (o.beak ?? 0) * 26;
  p.poly([[hx + 50, hy - 4], [hx + 108, hy + 10 - b * 0.4], [hx + 52, hy + 20]], YL, 7);
  p.poly([[hx + 52, hy + 20], [hx + 98, hy + 18 + b], [hx + 50, hy + 32]], mul(YL, [0.92, 0.82, 0.7]), 7);
  p.ell(hx + 46, hy + 54, 13, 20, "#e0352c", 6);
  animalFace(p, hx + 6, hy - 10, 2.0, { ...o, mouth: undefined }, "#ec9a48", 32);
  // wing: folded / flapping / hurt (droops, white bandage + sling over the neck)
  const sx = 335, sy = by - 46;
  if (o.hurt) {
    const wing = rotPts([[sx, sy], [sx + 30, sy + 40], [sx + 10, sy + 150], [sx - 30, sy + 175], [sx - 50, sy + 140], [sx - 40, sy + 30]], rad(10), sx, sy);
    p.shadedFill(wing, "#b8502c", "#8a3a24", light, 90); p.inkRing(wing, 9, thick);
    for (const t of [0.35, 0.6]) { const y = sy + t * 170; p.poly([[sx - 52, y - 12], [sx + 28, y - 18], [sx + 26, y + 12], [sx - 50, y + 16]], "#f7f4ee", 6); }
    p.band([[sx - 20, sy + 100], [hx - 40, hy + 50], [hx - 10, hy + 70]], "#f7f4ee", 18, 5, "round");
  } else {
    const wa = rad(-(o.wing ?? 0));
    const wing = rotPts([[sx, sy], [sx - 60, sy - 30], [sx - 170, sy], [sx - 200, sy + 40], [sx - 150, sy + 46], [sx - 160, sy + 70], [sx - 90, sy + 72], [sx - 10, sy + 50]], wa, sx, sy);
    p.shadedFill(wing, "#b8502c", "#8a3a24", light, 110); p.inkRing(wing, 9, thick);
  }
  if (o.tear) p.ell(hx - 14, hy + 14, 5, 9, "#9fd4ff", 3);
  if (o.expr === "nervous" || o.expr === "pained") p.ell(hx - 64, hy - 30, 7, 11, "#9fd4ff", 4);
};

/** a swaddled baby (front), centred at x 300, bottom on y = 975 */
export const babyCard = (p: Pen, expr: Expr, light = DEF_LIGHT, blink = 0) => {
  const thick = thickAngle(light);
  const sw = blobPts(300, 820, { a: 150, b: 150, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: 41 });
  p.shadedFill(sw, "#f2e8f5", "#c9bcd6", light, 150); p.inkRing(sw, 10, thick);
  p.arc(300, 760, 110, 40, 20, 160, 7, "#c9bcd6");
  const hd = blobPts(300, 600, { a: 120, b: 112, nTop: 2.1, nBot: 2.1, egg: 0, asym: 0, rot: 0, noise: 0.004, seed: 42 });
  p.shadedFill(hd, "#fde2c8", mul("#fde2c8", SH_SKIN), light, 120); p.inkRing(hd, 10, thick);
  p.stroke(curve([300, 492], [326, 470], [312, 450], 6), 8);                            // one curl
  animalFace(p, 300, 600, 2.4, { expr, blink }, "#fde2c8", 34);
  const F = FACE[expr]; mouth(p, F.mouth, 300, 650, 2.4, 0.8);
  for (const s of [-1, 1]) p.ell(300 + s * 62, 632, 16, 10, "rgba(240,120,130,0.35)", 0);
};

/** a feathered wing for the would-be flyer (fx card, 400 x 300, shoulder at (40, 150), tip to the right) */
export const fxWing = (p: Pen) => {
  const pts: P2[] = [[40, 130], [140, 60], [260, 50], [370, 80], [330, 120], [370, 150], [320, 175], [350, 210], [280, 220], [290, 250], [200, 240], [40, 180]];
  p.poly(pts, "#f5efe0", 9);
  for (const [a, b] of [[[120, 120], [330, 125]], [[120, 150], [310, 180]], [[110, 175], [250, 215]]] as [P2, P2][]) p.stroke([a, b], 4, "#c9bfa8");
};
/** a flame, 200 x 300, base at the bottom centre; k = flicker variant 0..3 */
export const fxFlame = (p: Pen, k: number) => {
  const s = [1, 0.9, 1.08, 0.95][k % 4], w = [0, 12, -10, 6][k % 4];
  p.poly([[100, 290], [30, 200], [60, 120], [90 + w, 20 / s], [120, 110], [160, 90 + w], [170, 210]], "#f07a2a", 8);
  p.poly([[100, 286], [60, 220], [84, 150], [104 - w, 80], [126, 160], [140, 230]], "#ffc23a", 0);
  p.poly([[100, 282], [84, 240], [100, 190], [116, 240]], "#fff2b0", 0);
};
/** a feather (fx, 120 x 200) */
export const fxFeather = (p: Pen, col: string) => {
  p.poly([[60, 10], [92, 60], [88, 130], [60, 190], [32, 130], [28, 60]], col, 6);
  p.stroke([[60, 20], [60, 196]], 4);
};
/** a dark storm cloud with an angry face (fx, 600 x 360) */
export const fxStorm = (p: Pen, angry: number) => {
  const pts: P2[] = [];
  for (let i = 0; i < 80; i++) { const a = (i / 80) * Math.PI * 2, r = 1 + 0.12 * Math.abs(Math.cos(5 * a)); pts.push([300 + 260 * r * Math.cos(a), 190 + 130 * r * Math.sin(a) * (Math.sin(a) > 0 ? 0.6 : 1)]); }
  p.poly(pts, angry > 0.5 ? "#5a5470" : "#8a86a0", 10);
  const u = 3.2;
  for (const s of [-1, 1]) {
    p.ell(300 + s * 60, 190, 14, 14, "#ffffff", 4); p.dot(300 + s * 56, 194, 7);
    taper(p, [300 + s * 26, 150 + 10 * angry], [300 + s * 96, 140 - 12 * angry], 5 * u, 2.5 * u);
  }
  p.arc(300, 262, 34, 16, 200, 340, 4 * u);
};
/** an equals sign card (fx, 300 x 200) */
export const fxEquals = (p: Pen, col = "#f4f1ea") => { p.poly(rrect(30, 40, 270, 85, 18), col, 10); p.poly(rrect(30, 115, 270, 160, 18), col, 10); };
/** a question mark (fx, 200 x 300) */
export const fxQuestion = (p: Pen, col = "#f4f1ea") => {
  p.line(curve([50, 90], [100, 10], [150, 90], 10), col, 34); p.line([[150, 90], [100, 150], [100, 190]], col, 34); p.ell(100, 260, 22, 22, col, 9);
};

/** the sketcher's easel: tripod, canvas with a tank drawing (strokes appear with `draw` 0..1), paint box */
export const easelCard = (p: Pen, draw: number, light = DEF_LIGHT) => {
  const thick = thickAngle(light);
  p.stroke([[300, 250], [300, 940]], 16, INK); p.stroke([[300, 250], [300, 940]], 9, "#8a5c33");
  for (const s of [-1, 1]) { p.stroke([[300, 230], [300 + s * 150, 975]], 18, INK); p.stroke([[300, 230], [300 + s * 150, 975]], 11, "#a8723f"); }
  p.poly(rrect(150, 560, 450, 582, 4), "#a8723f", 7);
  const cv = rrect(150, 255, 450, 562, 6, 2);
  p.gradFill(cv, "#f8f3e6", "#e6dccb", light, 0.5);
  p.inkRing(cv, 10, thick, 0.4);
  // tank sketch, revealed stroke by stroke
  const strokes: P2[][] = [
    [[185, 470], [415, 470], [400, 510], [200, 510], [185, 470]],      // tracks
    [[200, 470], [215, 430], [385, 430], [400, 470]],                  // hull
    [[250, 430], [262, 385], [338, 385], [350, 430]],                  // turret
    [[338, 400], [430, 392]],                                          // barrel
    [[215, 490], [245, 490]], [[270, 490], [300, 490]], [[325, 490], [355, 490]], // wheels
  ];
  const n = Math.floor(clamp(draw, 0, 1) * strokes.length + 1e-6);
  strokes.slice(0, n).forEach((s) => p.stroke(s, 6, "#4a3f52"));
  if (draw >= 1) { p.ell(300, 452, 13, 13, null, 4); }
};

/** the spy's notepad. tally = marks counted (0..5), boxes = drawings shown, ticks 0..3, underline 0..2. With hand: the
 *  spy's gloved thumb + coat sleeve from the lower left (held card in the foreground). Pad centred at x 300. */
export type PadState = { tally: number; boxes: boolean; ticks: number; underline: number; hand?: boolean; light?: number };
export const padCard = (p: Pen, s: PadState) => {
  const thick = thickAngle(s.light ?? DEF_LIGHT), x0 = 110, x1 = 490, y0 = 380, y1 = 935;
  const pad = rrect(x0, y0, x1, y1, 14, 3);
  if (s.hand) { p.poly([[0, 1000], [0, 760], [95, 800], [160, 1000]], "#7f796a", 9); }
  p.gradFill(pad, "#fbf8ee", "#e9e2d0", s.light ?? DEF_LIGHT, 0.4);
  p.inkRing(pad, 12, thick, 0.4);
  p.stroke([[x0 + 40, y0 + 30], [x0 + 40, y1 - 14]], 3, "#e48a8a");
  for (let i = 0; i < 9; i++) p.stroke([[x0 + 16, y0 + 70 + i * 54], [x1 - 16, y0 + 70 + i * 54]], 2.5, "#b9c3d6");
  for (let i = 0; i < 7; i++) { p.ell(x0 + 40 + i * 50, y0 - 2, 10, 18, null, 6); }
  // tally marks (one group of five)
  for (let i = 0; i < Math.min(4, s.tally); i++) p.stroke([[x0 + 70 + i * 22, y0 + 40], [x0 + 66 + i * 22, y0 + 100]], 7, "#3a3346");
  if (s.tally >= 5) p.stroke([[x0 + 56, y0 + 90], [x0 + 150, y0 + 48]], 7, "#3a3346");
  if (s.boxes) {
    const bx = x0 + 70, bw = 120, bh = 100;
    for (let k = 0; k < 3; k++) {
      const by = y0 + 130 + k * 128;
      p.poly(rrect(bx, by, bx + bw, by + bh, 6, 2), null, 6);
      const cx = bx + bw / 2, cy = by + bh / 2;
      if (k === 0) { p.stroke([[cx - 42, cy + 18], [cx + 42, cy + 18], [cx + 34, cy + 2], [cx - 34, cy + 2], [cx - 42, cy + 18]], 5, "#3a3346"); p.stroke([[cx - 16, cy + 2], [cx - 12, cy - 16], [cx + 14, cy - 16], [cx + 18, cy + 2]], 5, "#3a3346"); p.stroke([[cx + 14, cy - 10], [cx + 44, cy - 14]], 5, "#3a3346"); }
      if (k === 1) { const w: P2[] = []; for (let i = 0; i <= 20; i++) w.push([cx - 45 + i * 4.5, cy + 22 * Math.sin(i * 1.1) * (1 - Math.abs(i - 10) / 12)]); p.stroke(w, 5, "#3a3346"); }
      if (k === 2) { p.stroke([[cx - 20, cy + 40], [cx, cy - 34], [cx + 20, cy + 40]], 5, "#3a3346"); p.stroke([[cx - 12, cy + 10], [cx + 12, cy + 10]], 4, "#3a3346"); p.arc(cx, cy - 34, 16, 12, 200, 340, 4, "#3a3346"); p.arc(cx, cy - 34, 28, 22, 200, 340, 4, "#3a3346"); }
      if (s.ticks > k) p.stroke([[bx + bw + 20, by + 50], [bx + bw + 44, by + 82], [bx + bw + 104, by + 8]], 13, "#cf2f2f");
    }
    for (let i = 0; i < s.underline; i++) p.stroke([[bx - 10, y0 + 520 + i * 18], [bx + 270, y0 + 514 + i * 18]], 8, "#cf2f2f");
  }
  if (s.hand) { p.ell(x0 + 8, 820, 30, 46, "#7f796a", 9, 0, 360, -20); p.ell(x0 + 22, 790, 16, 34, "#fff1e4", 8, 0, 360, -10); }
};

/** a GI's arm coming in from the right edge of the card to a hand at (hx, hy) holding a patch; sleeve olive */
export const patchArmCard = (p: Pen, hx: number, hy: number, slap: boolean) => {
  const S: P2 = [620, hy - 60];
  p.line(curve(S, [(S[0] + hx) / 2, hy - 70], [hx + 30, hy]), mix(OD, INK, 0.45), 11, false);
  p.poly(rrect(560, hy - 110, 640, hy - 10, 30), OD, 10);
  if (!slap) drawItem(p, "patch", [hx - 22, hy], 0, 2.4);
  p.dot(hx + 30, hy, 12);
};
/** the patch left on the tank (a lit card turned to the plate) */
export const patchCard = (p: Pen) => {
  p.poly(rrect(160, 640, 440, 940, 18, 3), "#c9a35a", 16);
  p.stroke([[190, 670], [410, 910]], 7, "#a8813e"); p.stroke([[410, 670], [190, 910]], 7, "#a8813e");
};

/** a clump of hedge leaves (foreground for the spy's hiding place), 600 x 1000 design, ground at 975 */
export const leafClumpCard = (p: Pen, seed: number, light = DEF_LIGHT) => {
  const thick = thickAngle(light);
  for (let i = 0; i < 16; i++) {
    const x = 60 + 480 * rnd(seed, i), y = 520 + 420 * rnd(seed, i + 40), r = 70 + 50 * rnd(seed, i + 80);
    const pts = blobPts(x, y, { a: r, b: r * 0.85, nTop: 2, nBot: 2, egg: 0, asym: 0, rot: 0, noise: 0.06, seed: seed + i });
    p.shadedFill(pts, i % 3 ? "#4f9a3c" : "#5daa45", "#2f6a2e", light, r);
    p.inkRing(pts, 7, thick, 0.5);
    for (let k = 0; k < 3; k++) { const a = rnd(seed, i * 7 + k) * 6.28; p.stroke([[x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3], [x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55 - 6]], 4, "#2f6a2e"); }
  }
};

// ---------------- effects (unlit cards) ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number, rgb = "238,225,205") => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(${rgb},${(1 - t).toFixed(3)})`, 0);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** sweat drop on a 120 x 160 canvas */
export const fxSweat = (p: Pen) => {
  p.poly([[60, 14], [92, 92], [88, 118], [60, 140], [32, 118], [28, 92]], "#a9dcff", 8);
  p.ell(48, 100, 8, 14, WHITE, 0, 0, 360, 20);
};

/** a sound ring (an ellipse outline) on a 400 x 400 canvas: the card is stretched by the caller to the ring's view */
export const fxHornRing = (p: Pen, col = "#fff6d8") => {
  const g = p.g;
  g.beginPath(); g.ellipse(200, 200, 176, 176, 0, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 34; g.stroke();
  g.beginPath(); g.ellipse(200, 200, 176, 176, 0, 0, Math.PI * 2); g.strokeStyle = col; g.lineWidth = 20; g.stroke();
};

/** a leaf on a 120 x 120 canvas (v = colour variant) */
export const fxLeaf = (p: Pen, v: number) => {
  const cols = ["#5aa83e", "#7cbc47", "#c9a43a", "#4a8f36"];
  p.poly([[14, 60], [40, 26], [80, 20], [106, 60], [80, 96], [40, 94]], cols[v % 4], 7);
  p.stroke([[20, 60], [100, 60]], 4, "#2f5a26");
};

/** zig-zag radio wave on a 300 x 300 canvas: a chevron-ish lightning arc */
export const fxZig = (p: Pen, col = "#ffe35a") => {
  const pts: P2[] = [];
  for (let i = 0; i <= 8; i++) { const a = rad(200 + i * 17.5), r = 120 + (i % 2 ? 22 : -10); pts.push([150 + r * Math.cos(a), 220 + r * Math.sin(a)]); }
  p.stroke(pts, 26, INK); p.stroke(pts, 14, col);
};

/** horizontal speed lines on a 400 x 200 canvas */
export const fxSpeed = (p: Pen) => {
  for (const [y, x0, x1] of [[40, 60, 380], [90, 20, 360], [140, 90, 390], [170, 150, 340]]) p.stroke([[x0, y], [x1, y]], 9, "#f4f2ea");
};

/** 4-point glint star on a 200 x 200 canvas */
export const fxGlint = (p: Pen) => {
  p.poly([[100, 6], [116, 84], [194, 100], [116, 116], [100, 194], [84, 116], [6, 100], [84, 84]], "#fffbe0", 6);
};

/** a butterfly on a 200 x 160 canvas; open 0..1 */
export const fxButterfly = (p: Pen, open: number) => {
  const w = 30 + 60 * open;
  for (const s of [-1, 1]) { p.ell(100 + s * w * 0.6, 60, w * 0.6, 42, "#f2b8d8", 6); p.ell(100 + s * w * 0.45, 110, w * 0.45, 30, "#e88cc0", 6); }
  p.stroke([[100, 40], [100, 130]], 10);
};

/** valve cap flying off: a small dark cylinder on a 160 x 160 canvas */
export const fxCap = (p: Pen) => { p.poly(rrect(40, 50, 120, 110, 12), "#3a3b42", 7); p.ell(80, 50, 40, 12, "#6a6c74", 6); };

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

// ---------------- CRYSTAL: The Leaf That Beat the Architects (additive cards; nothing above changes) ----------------
/** a newspaper page seen along its length: (ox, oy) = the hand end, the page runs `l` along +x and `hw` to each side, rotated by R.
 *  kind 0: front-page cartoon of a lumpy brick pile with a dome, 1: the glass hall, 2: text only */
export const paperPage = (p: Pen, R: (pts: P2[]) => P2[], ox: number, oy: number, l: number, hw: number, u: number, kind: number) => {
  const A = (t: number) => ox + l * t, B = (s: number) => oy + hw * s;
  const box = (t0: number, s0: number, t1: number, s1: number): P2[] => [[A(t0), B(s0)], [A(t1), B(s0)], [A(t1), B(s1)], [A(t0), B(s1)]];
  p.poly(R(box(-0.04, -1, 1, 1)), "#f6f1e2", 2.4 * u);
  p.poly(R(box(0.88, -0.82, 0.97, 0.82)), "#5a4a5a", 0);
  p.stroke(R([[A(0.8), B(-0.8)], [A(0.8), B(0.6)]]), 3.4 * u, "#6a6672");
  p.stroke(R([[A(0.745), B(-0.8)], [A(0.745), B(0.1)]]), 2.4 * u, "#6a6672");
  if (kind < 2) {
    p.poly(R(box(0.3, -0.82, 0.7, 0.82)), "#dcebf4", 1.8 * u);
    p.clip(R(box(0.3, -0.82, 0.7, 0.82)), () => {
      p.poly(R(box(0.3, -0.82, 0.37, 0.82)), kind ? "#8fb86a" : "#9ab070", 0);
      const lump = (t: number, s: number, rt: number, rs: number, col: string) => p.poly(R(ellPts(A(t), B(s), l * rt, hw * rs)), col, 1.4 * u);
      if (kind === 0) {
        p.poly(R(box(0.36, -0.62, 0.52, 0.62)), "#b4553a", 1.6 * u);
        lump(0.54, -0.4, 0.07, 0.32, "#a64a32"); lump(0.55, 0.05, 0.08, 0.28, "#b85c3e"); lump(0.53, 0.46, 0.06, 0.24, "#a64a32");
        lump(0.62, 0, 0.09, 0.3, "#8f4430");
        for (const s of [-0.4, 0, 0.4]) p.poly(R(box(0.41, s - 0.08, 0.47, s + 0.08)), "#6a3a2a", 0);
      } else {
        p.poly(R(box(0.36, -0.7, 0.5, 0.7)), "#c6ecf0", 1.6 * u);
        p.poly(R(ellPts(A(0.5), B(0), l * 0.14, hw * 0.34, 180, 360)), "#d4f2f4", 1.6 * u);
        for (let i = -3; i <= 3; i++) p.stroke(R([[A(0.36), B(i * 0.2)], [A(0.5), B(i * 0.2)]]), 1.2 * u, "#6a7480");
        p.stroke(R([[A(0.5), B(0)], [A(0.62), B(0)]]), 1.2 * u, "#6a7480");
      }
    });
    p.poly(R(box(0.3, -0.82, 0.7, 0.82)), null, 1.8 * u);
  }
  for (let t = kind < 2 ? 0.24 : 0.68; t > 0.05; t -= 0.065) p.stroke(R([[A(t), B(-0.8)], [A(t), B(kind < 2 ? 0.8 - 0.25 * ((t * 40) % 3) / 3 : 0.8)]]), 1.5 * u, "#9a96a2");
};
/** a newspaper as an upright card on a 300 x 400 canvas */
export const paperCard = (p: Pen, kind: number) => {
  const cx = 150, cy = 380, R = (pts: P2[]) => rotPts(pts, rad(-90), cx, cy);
  paperPage(p, R, cx, cy, 340, 130, 3.6, kind);
};

/** a giant lily leaf on the 600 x 1000 design (centre 300, 500): top side green with pale veins, or the underside purple-red with
 *  thick ribs; kx < 1 squashes it for the flip about its vertical axis */
export const leafCard = (p: Pen, under: boolean, kx = 1) => {
  const cx = 300, cy = 500, rx = Math.max(10, 290 * kx), ry = 218;
  const shape = (s: number): P2[] => {
    const pts: P2[] = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2, da = Math.atan2(Math.sin(a - 0.95), Math.cos(a - 0.95));
      const r = s * (1 - 0.2 * Math.exp(-((da / 0.07) ** 2)));
      pts.push([cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)]);
    }
    return pts;
  };
  const base = under ? "#9a3258" : "#4c9a3c", rim = under ? "#b84a70" : "#79bf50", kk = Math.max(0.5, kx);
  p.poly(shape(1), rim, 13);
  p.poly(shape(0.9), base, 0);
  if (under) {
    for (let k = 1; k <= 3; k++) { const pts = shape(0.28 * k + 0.08); p.stroke(pts.concat([pts[0]]), 11, "#c25a7c"); }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.12, ex = cx + rx * 0.9 * Math.cos(a), ey = cy + ry * 0.9 * Math.sin(a), mx = cx + rx * 0.55 * Math.cos(a), my = cy + ry * 0.55 * Math.sin(a);
      p.line([[cx, cy], [ex, ey]], "#c25a7c", 24 * kk, true);
      for (const d of [-0.16, 0.16]) p.stroke([[mx, my], [cx + rx * 0.9 * Math.cos(a + d), cy + ry * 0.9 * Math.sin(a + d)]], 11 * kk, "#b84a70");
    }
    p.ell(cx, cy, 34 * Math.max(0.4, kx), 26, "#d87a98", 7);
  } else {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      p.stroke([[cx, cy], [cx + rx * 0.84 * Math.cos(a), cy + ry * 0.84 * Math.sin(a)]], 7, "#8fd06a");
    }
    p.ell(cx, cy, 22 * Math.max(0.4, kx), 16, "#8fd06a", 5);
  }
  p.poly(shape(1), null, 13);
};

/** a plain wooden door on the 600 x 1000 design: 394 wide (103..497), 926 tall, soles at 975; four panels, brass knob */
export const doorCard = (p: Pen) => {
  p.poly(rrect(98, 44, 502, 975, 10), "#8a5a34", 14);
  p.poly(rrect(120, 66, 480, 975, 6), "#b2733f", 8);
  for (const [y0, y1] of [[100, 440], [480, 900]]) for (const x0 of [140, 306]) p.poly(rrect(x0, y0, x0 + 154, y1, 8), "#9b6232", 8);
  p.ell(446, 540, 19, 19, "#e8b830", 8);
  for (const y of [170, 800]) p.poly(rrect(112, y, 134, y + 40, 4), "#c9a24a", 5);
};

/** the empty plot's sign on the 600 x 1000 design: wooden post, cream board, a big red "?" */
export const signCard = (p: Pen) => {
  p.poly(rrect(268, 430, 332, 975, 8), "#8a5a34", 12);
  p.poly(rrect(110, 110, 490, 470, 22), "#f6efd8", 14);
  p.poly(rrect(134, 134, 466, 446, 14), null, 5);
  p.g.save(); p.g.translate(196, 128); fxQuestion(p, "#d6382f"); p.g.restore();
};

/** a pocket watch on a 400 x 400 canvas; minute and second hands at angles (rad, 0 = twelve) */
export const watchCard = (p: Pen, minA: number, secA: number) => {
  const c = 200, cy = 224;
  p.poly(rrect(176, 20, 224, 70, 8), "#e8c23a", 9);
  p.ell(c, 52, 34, 34, null, 9);
  p.ell(c, cy, 168, 168, "#e8c23a", 12);
  p.ell(c, cy, 140, 140, "#fbf7ea", 8);
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, r0 = i % 3 ? 112 : 100; p.stroke([[c + r0 * Math.sin(a), cy - r0 * Math.cos(a)], [c + 126 * Math.sin(a), cy - 126 * Math.cos(a)]], i % 3 ? 6 : 11); }
  const hand = (a: number, len: number, w: number, col = INK) => p.stroke([[c, cy], [c + len * Math.sin(a), cy - len * Math.cos(a)]], w, col);
  hand(minA / 12 + 0.6, 70, 12); hand(minA, 108, 8); hand(secA, 120, 4, "#d6382f");
  p.dot(c, cy, 12);
};

/** a design sheet on a 160 x 200 canvas (seed varies the scribble); torn = 1 left half, 2 right half of a sheet ripped on a jagged line */
export const sheetCard = (p: Pen, seed: number, torn = 0) => {
  const jag = (y: number) => 80 + 10 * Math.sin(y * 0.19 + 1) + 7 * Math.sin(y * 0.53);
  const pts: P2[] = [];
  if (!torn) pts.push([14, 10], [146, 10], [146, 190], [14, 190]);
  else {
    const e: P2[] = []; for (let y = 10; y <= 190; y += 12) e.push([jag(y), y]);
    if (torn === 1) pts.push([14, 10], ...e, [14, 190]); else pts.push(...e, [146, 190], [146, 10]);
  }
  p.poly(pts, "#fbf7ea", 6);
  const s = (k: number) => 0.5 + 0.5 * Math.sin(seed * 12.9 + k * 4.1);
  for (let k = 0; k < 4; k++) p.stroke([[30, 40 + k * 14], [30 + 50 + 50 * s(k), 40 + k * 14]], 3, "#9a96a2");
  const x0 = 34, y0 = 120 + 8 * s(9), w = 70 + 30 * s(7);
  p.stroke([[x0, 176], [x0, y0], [x0 + w * 0.5, y0 - 28 - 10 * s(5)], [x0 + w, y0], [x0 + w, 176], [x0, 176]], 4, "#5a5568");
};

/** a pop-up flag on a 200 x 140 canvas (wave = phase), v = one of eight simple nations' colours */
export const flagCard = (p: Pen, v: number, wave: number) => {
  const C: [string, string, string, number][] = [["#3f70bd", "#f4f2ea", "#d6382f", 0], ["#3f9a5a", "#f4f2ea", "#d6382f", 0], ["#d6382f", "#f4f2ea", "#3f70bd", 1], ["#f4f2ea", "#3f70bd", "#d6382f", 1],
    ["#d6382f", "#f4f2ea", "#d6382f", 1], ["#3f70bd", "#e8c23a", "#3f70bd", 2], ["#d6382f", "#f4f2ea", "#d6382f", 2], ["#e8c23a", "#d6382f", "#3a3a40", 1]];
  const [a, b, c, mode] = C[v % 8];
  const top = 22, h = 82, x0 = 22, w = 150, pole = 135;
  const edge = (x: number) => Math.sin(wave + x * 0.045) * 7;
  p.stroke([[x0 - 4, 8], [x0 - 4, pole]], 8, "#8a5a34");
  for (let i = 0; i < 12; i++) {
    const t = i / 12, xa = x0 + w * t, xb = x0 + w * (t + 1 / 12) + 1.5;
    const quad = (fill: string, t0 = 0, t1 = 1) => p.poly([[xa, top + edge(xa) + h * t0], [xb, top + edge(xb) + h * t0], [xb, top + edge(xb) + h * t1], [xa, top + edge(xa) + h * t1]], fill, 0);
    if (mode === 0) quad(t < 1 / 3 ? a : t < 2 / 3 ? b : c);
    else if (mode === 1) { quad(a, 0, 1 / 3); quad(b, 1 / 3, 2 / 3); quad(c, 2 / 3, 1); } else { quad(a); if (Math.abs(t + 0.04 - 0.36) < 0.07) quad(b); quad(b, 0.4, 0.58); }
  }
  p.poly([[x0, top + edge(x0)], [x0 + w, top + edge(x0 + w)], [x0 + w, top + edge(x0 + w) + h], [x0, top + edge(x0) + h]], null, 6);
};

/** a calendar leaf on a 300 x 400 canvas with a big day number; bindings at the top; stack = leaves left behind it */
export const calendarCard = (p: Pen, day: number, stack: number) => {
  for (let k = stack; k >= 1; k--) p.poly(rrect(24 + k * 3, 52 + k * 3, 276 + k * 3, 380 + k * 3, 10), "#e8dfc8", 6);
  p.poly(rrect(24, 52, 276, 380, 10), "#fbf7ea", 9);
  p.poly(rrect(24, 52, 276, 120, 10), "#c0392b", 9);
  for (const x of [80, 150, 220]) p.ell(x, 52, 10, 14, "#e0d6bc", 5);
  const g = p.g;
  g.font = "bold 190px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = 12; g.strokeStyle = INK; g.strokeText(String(day), 150, 258);
  g.fillStyle = "#3a3744"; g.fillText(String(day), 150, 258);
};

/** a sheet lying on the table seen from above on a 300 x 220 canvas; stamped = red YES mark in a box */
export const stampSheet = (p: Pen, stamped: boolean) => {
  p.poly(rrect(10, 10, 290, 210, 6), "#fbf7ea", 7);
  for (let k = 0; k < 4; k++) p.stroke([[34, 36 + k * 16], [150 + 20 * (k % 2), 36 + k * 16]], 3, "#9a96a2");
  if (stamped) {
    const g = p.g;
    g.save(); g.translate(170, 140); g.rotate(-0.16);
    g.lineWidth = 10; g.strokeStyle = "#c0392b"; g.strokeRect(-96, -44, 192, 88);
    g.font = "bold 82px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#c0392b"; g.fillText("YES", 0, 4);
    g.restore();
  }
};
/** a big cartoon "YES!" word on a 300 x 160 canvas */
export const fxYes = (p: Pen) => {
  const g = p.g;
  g.font = "bold 110px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = 22; g.strokeStyle = INK; g.strokeText("YES!", 150, 84);
  g.fillStyle = "#e8c23a"; g.fillText("YES!", 150, 84);
};

/** a cathedral silhouette on an 800 x 600 canvas: pale blue, long nave with arcades, a big dome with lantern, two west towers */
export const cathedralCard = (p: Pen, body = "#b4cfee", shade2 = "#9fbde0", win = "#e2eefa") => {
  p.poly(rrect(60, 380, 740, 570, 8), body, 10);
  for (const x of [170, 650]) { p.poly(rrect(x - 44, 250, x + 44, 380, 6), body, 10); p.poly([[x - 52, 250], [x, 180], [x + 52, 250]], shade2, 10); p.stroke([[x, 180], [x, 150]], 8); }
  p.poly(rrect(320, 280, 480, 380, 6), body, 10);
  p.poly(ellPts(400, 280, 118, 124, 180, 360), shade2, 10);
  p.poly(rrect(386, 140, 414, 170, 4), body, 8);
  p.stroke([[400, 140], [400, 100]], 8); p.stroke([[382, 116], [418, 116]], 8);
  for (let i = 0; i < 9; i++) { const x = 100 + i * 75; if (x > 330 && x < 470) continue; p.poly([[x - 16, 540], [x - 16, 450], [x, 424], [x + 16, 450], [x + 16, 540]], win, 6); }
  for (let i = 0; i < 7; i++) p.stroke([[352 + i * 16, 296], [352 + i * 16, 372]], 5, shade2);
};

/** a hat flying through the air on a 160 x 160 canvas: 0 top hat, 1 bonnet, 2 bowler, 3 flat cap */
export const hatCard = (p: Pen, kind: number, col: string, band: string) => {
  if (kind === 0) { p.poly([[48, 40], [112, 40], [118, 110], [42, 110]], col, 8); p.poly([[44, 96], [116, 96], [118, 110], [42, 110]], band, 0); p.ell(80, 112, 66, 16, col, 8); }
  else if (kind === 1) { p.ell(80, 90, 62, 46, col, 8, 180, 360); p.stroke([[24, 92], [24, 118]], 7, band); p.ell(80, 100, 58, 16, null, 7); }
  else if (kind === 2) { p.ell(80, 100, 46, 50, col, 8, 180, 360); p.ell(80, 102, 68, 14, col, 8); }
  else { p.ell(80, 96, 52, 34, col, 8, 180, 360); p.ell(108, 100, 40, 11, col, 8); }
};

/** a double-headed width bar on a 400 x 90 canvas */
export const fxBar = (p: Pen, col: string) => {
  p.poly([[10, 45], [62, 6], [62, 28], [338, 28], [338, 6], [390, 45], [338, 84], [338, 62], [62, 62], [62, 84]], col, 9);
};

/** the blotting-paper doodle on a 450 x 320 canvas: a ridge-and-furrow glasshouse that draws itself (t 0..1); blotterTip = the pen */
const BLOT: P2[][] = (() => {
  const L: P2[][] = [[[40, 262], [410, 262]], [[62, 262], [62, 172]]];
  const roof: P2[] = [[62, 172]]; for (let i = 0; i < 6; i++) { roof.push([62 + 55 * i + 27.5, 118], [62 + 55 * (i + 1), 172]); }
  L.push(roof, [[392, 172], [392, 262]]);
  for (let i = 1; i < 6; i++) L.push([[62 + 55 * i, 172], [62 + 55 * i, 262]]);
  L.push([[62, 216], [392, 216]]);
  for (let i = 0; i < 6; i++) L.push([[62 + 55 * i + 27.5, 118], [62 + 55 * i + 27.5, 172]]);
  L.push([[170, 262], [170, 236], [210, 236], [210, 262]]);
  return L;
})();
const BLOT_LEN = BLOT.map((s) => s.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - s[i][0], q[1] - s[i][1]), 0));
const BLOT_ALL = BLOT_LEN.reduce((a, b) => a + b, 0);
/** the pen tip on the 450 x 320 blotter canvas after a fraction t of the doodle */
export const blotterTip = (t: number): P2 => {
  let d = Math.min(1, Math.max(0, t)) * BLOT_ALL;
  for (let k = 0; k < BLOT.length; k++) {
    if (d > BLOT_LEN[k]) { d -= BLOT_LEN[k]; continue; }
    const s = BLOT[k];
    for (let i = 1; i < s.length; i++) {
      const seg = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
      if (d <= seg) return [s[i - 1][0] + ((s[i][0] - s[i - 1][0]) * d) / seg, s[i - 1][1] + ((s[i][1] - s[i - 1][1]) * d) / seg];
      d -= seg;
    }
  }
  const last = BLOT[BLOT.length - 1];
  return last[last.length - 1];
};
export const blotterCard = (p: Pen, t: number) => {
  p.poly(rrect(8, 8, 442, 312, 14), "#f3dfe0", 7);
  p.poly(rrect(24, 24, 426, 296, 8), null, 3);
  let d = Math.min(1, Math.max(0, t)) * BLOT_ALL;
  for (let k = 0; k < BLOT.length && d > 0; k++) {
    const s = BLOT[k], len = BLOT_LEN[k];
    if (d >= len) { p.stroke(s, 5, "#2c2b46"); d -= len; continue; }
    const out: P2[] = [s[0]]; let r = d;
    for (let i = 1; i < s.length; i++) {
      const seg = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
      if (r >= seg) { out.push(s[i]); r -= seg; } else { out.push([s[i - 1][0] + ((s[i][0] - s[i - 1][0]) * r) / seg, s[i - 1][1] + ((s[i][1] - s[i - 1][1]) * r) / seg]); break; }
    }
    p.stroke(out, 5, "#2c2b46"); d = 0;
  }
};

// ---------------- WHALE: gulls and pigeons ----------------
export type GullPose = "stand" | "fly" | "peck" | "back" | "shake" | "tilt";
/** head: peck = 0..1 how far the head is down; tilt = -1..1 head roll (+ = clockwise); shake = -1..1 head turn; back = -1..1 head turned
 *  over the shoulder (0 = facing away). flap: 0..1 wing-beat phase (fly). bib: a checked napkin tucked under the chin.
 *  Side poses face screen-right (mirror the card to face left); every pose stands on y = 975. */
export type GullO = { expr?: Expr; blink?: number; light?: number; beak?: number; bib?: boolean; flap?: number; head?: number; look?: number; lookY?: number };
const GL_W = "#e9e4d8", GL_S = "#bdb9b8", GL_G = "#9aa3ad", GL_GS = "#76808c", GL_K = "#3c3f48", GL_Y = "#f2c230", GL_L = "#e8a63a", GL_R = "#d6382f";
const napkin = (p: Pen, cx: number, cy: number, s: number) => {
  const pts: P2[] = [[cx - 48 * s, cy - 8 * s], [cx + 48 * s, cy - 8 * s], [cx + 34 * s, cy + 54 * s], [cx, cy + 76 * s], [cx - 34 * s, cy + 54 * s]];
  p.poly(pts, GL_W, 0);
  p.clip(pts, () => {
    for (let i = -2; i <= 2; i++) p.stroke([[cx + i * 24 * s, cy - 10 * s], [cx + i * 24 * s, cy + 80 * s]], 9 * s, "#d6584a");
    for (let j = 0; j < 4; j++) p.stroke([[cx - 60 * s, cy + (4 + j * 22) * s], [cx + 60 * s, cy + (4 + j * 22) * s]], 9 * s, "#d6584a");
  });
  p.poly(pts, null, 6 * s);
};
const gullEyeSide = (p: Pen, hx: number, hy: number, o: GullO, s = 1, u = 2.6) => {
  const F = FACE[o.expr ?? "neutral"], kind = eyeKind(F.eye[1], o.blink ?? 0), ex = hx + 14 * s, ey = hy - 8;
  eye(p, kind, ex, ey, u, s, o.look ?? 0.6, o.lookY ?? 0, GL_W);
  const [dI, dO] = F.brow2 ?? F.brow;
  if (kind !== "shock" && kind !== "shockHalf") taper(p, [ex + 8 * s * u * 0.6, ey - 14 * u * 0.9 + dI * u * 0.5], [ex - 7 * s * u * 0.6, ey - 15 * u * 0.9 + dO * u * 0.5], 5.5, 2.8);
};
/** WHALE: a seagull (white-grey body, grey wings with black tips, yellow beak with a red spot, napkin bib optional) */
export const gullCard = (p: Pen, pose: GullPose, o: GullO = {}) => {
  const light = o.light ?? DEF_LIGHT, thick = thickAngle(light), bk = (o.beak ?? 0) * 22, F = o.expr ?? "neutral";
  const blobAt = (cx: number, cy: number, a: number, b: number, rot: number, seed: number) =>
    blobPts(cx, cy, { a, b, nTop: 2.2, nBot: 2.1, egg: 0.08, asym: 0.05, rot: rad(rot), noise: 0.005, seed });
  const leg = (x: number, dx = 0) => {
    const a: P2 = [x, 905], b: P2 = [x + dx, 963], t: P2[] = [[b[0] - 4, 968], [b[0] + 34, 969]];
    p.stroke([a, b], 15, INK); p.stroke([a, b], 8, GL_L); p.stroke(t, 14, INK); p.stroke(t, 8, GL_L);
  };
  const bill = (hx: number, hy: number, s = 1, len = 88) => {
    p.poly([[hx + s * 46, hy - 2], [hx + s * (46 + len), hy + 8 - bk * 0.3], [hx + s * (42 + len), hy + 24 - bk * 0.3], [hx + s * 48, hy + 24]], GL_Y, 7);
    p.poly([[hx + s * 48, hy + 24], [hx + s * (34 + len), hy + 26 + bk], [hx + s * (26 + len), hy + 40 + bk], [hx + s * 46, hy + 38]], mul(GL_Y, [0.92, 0.82, 0.7]), 7);
    p.dot(hx + s * (30 + len), hy + 33 + bk, 5, GL_R);
  };
  if (pose === "stand" || pose === "peck") {
    const pk = pose === "peck" ? (o.head ?? 1) : 0;
    const sx = -70 * pk;
    leg(282 + sx); leg(334 + sx, 6);
    p.rot = pk ? [rad(44 * pk), 330, 900, sx, 0] : null;
    p.band(curve([384, 804], [420, 752], [446, 712], 8), GL_W, 64, 6, "round");
    p.poly([[150, 812], [64, 806], [78, 846], [60, 872], [158, 866]], GL_W, 9);
    const b = blobAt(300, 826, 172, 100, -12, 61);
    p.shadedFill(b, GL_W, GL_S, light, 172); p.inkRing(b, 11, thick);
    const wing: P2[] = [[392, 772], [320, 748], [220, 766], [124, 806], [60, 844], [150, 856], [250, 862], [350, 846]];
    p.shadedFill(wing, GL_G, GL_GS, light, 150, 0.4);
    p.clip(wing, () => p.poly([[40, 780], [150, 780], [150, 880], [40, 880]], GL_K, 0));
    p.inkRing(wing, 8, thick);
    if (o.bib) napkin(p, 430, 736, 0.85);
    const hx = 450, hy = 686, hd = blobAt(hx, hy, 56, 52, 0, 62);
    p.shadedFill(hd, GL_W, GL_S, light, 56); p.inkRing(hd, 10, thick);
    bill(hx, hy);
    gullEyeSide(p, hx, hy, o);
    p.rot = null;
    return;
  }
  if (pose === "fly") {
    const a0 = 58 * Math.sin((o.flap ?? 0) * Math.PI * 2) - 8, sx = 330, sy = 610;
    const wing = (a: number, far: boolean) => {
      const base: P2[] = [[sx, sy], [sx - 70, sy - 40], [sx - 200, sy - 36], [sx - 330, sy - 6], [sx - 308, sy + 26], [sx - 336, sy + 50], [sx - 262, sy + 62], [sx - 274, sy + 88], [sx - 170, sy + 78], [sx - 30, sy + 52]];
      const pts = rotPts(base, rad(a), sx, sy);
      p.shadedFill(pts, far ? GL_GS : GL_G, far ? "#5c6672" : GL_GS, light, 130, 0.4);
      p.clip(pts, () => p.poly(rotPts([[sx - 240, sy - 120], [sx - 380, sy - 120], [sx - 380, sy + 130], [sx - 240, sy + 130]], rad(a), sx, sy), GL_K, 0));
      p.inkRing(pts, 9, thick);
    };
    wing(a0 - 14, true);
    for (const dy of [0, 16]) { const l: P2[] = [[300, 700 + dy], [252, 738 + dy], [200, 744 + dy]]; p.stroke(l, 13, INK); p.stroke(l, 7, GL_L); }
    p.band(curve([410, 628], [440, 606], [470, 588], 6), GL_W, 52, 6, "round");
    p.poly([[166, 638], [78, 622], [84, 666], [172, 670]], GL_W, 9);
    const b = blobAt(300, 640, 152, 76, -10, 67);
    p.shadedFill(b, GL_W, GL_S, light, 152); p.inkRing(b, 11, thick);
    wing(a0, false);
    if (o.bib) napkin(p, 440, 628, 0.7);
    const hx = 486, hy = 578, hd = blobAt(hx, hy, 48, 44, 0, 68);
    p.shadedFill(hd, GL_W, GL_S, light, 48); p.inkRing(hd, 9, thick);
    bill(hx, hy, 1, 70);
    gullEyeSide(p, hx, hy, o, 1, 2.2);
    return;
  }
  if (pose === "back") {
    const hv = o.head ?? 0, s = hv >= 0 ? 1 : -1, hh = Math.abs(hv);
    leg(264); leg(336);
    p.poly([[262, 900], [338, 900], [350, 962], [300, 976], [250, 962]], GL_W, 8);
    const b = blobAt(300, 790, 120, 150, 0, 65);
    p.shadedFill(b, GL_W, GL_S, light, 150); p.inkRing(b, 11, thick);
    const mant: P2[] = [[236, 704], [300, 686], [364, 704], [386, 780], [374, 880], [300, 938], [226, 880], [214, 780]];
    p.shadedFill(mant, GL_G, GL_GS, light, 120, 0.4);
    p.clip(mant, () => p.poly([[200, 872], [400, 872], [400, 960], [200, 960]], GL_K, 0));
    p.stroke([[300, 700], [300, 930]], 3.4, "#6b7480");
    p.inkRing(mant, 8, thick);
    const hx = 300 + s * 26 * hh, hy = 612, hd = blobAt(hx, hy, 64, 58, 0, 66);
    p.shadedFill(hd, GL_W, GL_S, light, 52); p.inkRing(hd, 10, thick);
    if (hh > 0.12) {
      bill(hx, hy, s, 18 + 62 * hh);
      eye(p, eyeKind(FACE[F].eye[1], o.blink ?? 0), hx + s * (6 + 18 * hh), hy - 8, 2.4, s, o.look ?? 0.6, o.lookY ?? 0, GL_W);
    }
    return;
  }
  // tilt / shake: the front view, head rolled or turned
  const hv = o.head ?? 0, roll = pose === "tilt" ? hv * 22 : 0, yaw = pose === "shake" ? hv * 34 : 0;
  leg(250); leg(350);
  const body = blobAt(300, 830, 132, 122, 0, 63);
  p.shadedFill(body, GL_W, GL_S, light, 132); p.inkRing(body, 11, thick);
  for (const sd of [-1, 1]) {
    const w: P2[] = [[300 + sd * 98, 742], [300 + sd * 160, 800], [300 + sd * 168, 920], [300 + sd * 134, 966], [300 + sd * 96, 900], [300 + sd * 84, 790]];
    p.shadedFill(w, GL_G, GL_GS, light, 100, 0.4);
    p.clip(w, () => p.poly([[100, 900], [500, 900], [500, 990], [100, 990]], GL_K, 0));
    p.inkRing(w, 7, thick);
  }
  if (o.bib) napkin(p, 300, 744, 1.0);
  p.rot = roll ? [rad(roll), 300, 770] : null;
  const cx = 300 + yaw, hy = 640, hd = blobAt(cx, hy, 80, 70, 0, 64);
  p.shadedFill(hd, GL_W, GL_S, light, 66); p.inkRing(hd, 10, thick);
  animalFace(p, cx + yaw * 0.5, hy - 8, 2.8, { expr: F, blink: o.blink, look: o.look ?? 0, lookY: o.lookY ?? 0 }, GL_W, 46);
  const bx = cx + yaw * 1.6, tip = bx + yaw * 0.4;
  p.poly([[bx - 24, hy + 20], [bx + 24, hy + 20], [tip, hy + 70]], GL_Y, 7);
  p.dot(tip, hy + 62, 5, GL_R);
  p.rot = null;
};

export type PigeonPose = "stand" | "peck" | "hop";
/** WHALE: a town pigeon, side view facing screen-right, feet on y = 975 (drawn ~ 520 units long: place at scale ~0.45) */
export const pigeonCard = (p: Pen, pose: PigeonPose, o: { blink?: number; light?: number; head?: number } = {}) => {
  const light = o.light ?? DEF_LIGHT, thick = thickAngle(light), BG = "#8a93a8", BS = "#656e86", LEGC = "#d8665a", hop = pose === "hop";
  for (const [x, dx] of [[290, 0], [338, 6]] as [number, number][]) {
    const a: P2 = [x, 884], b: P2 = hop ? [x + dx - 22, 930] : [x + dx, 964], t: P2[] = [[b[0] - 4, hop ? 934 : 968], [b[0] + 28, hop ? 940 : 969]];
    p.stroke([a, b], 12, INK); p.stroke([a, b], 6, LEGC); p.stroke(t, 11, INK); p.stroke(t, 5.5, LEGC);
  }
  const pk = pose === "peck" ? (o.head ?? 1) : 0;
  p.rot = pk ? [rad(40 * pk), 330, 880] : null;
  p.poly([[190, 806], [96, 836], [110, 868], [204, 848]], "#4a5066", 8);
  const body = blobPts(300, 810, { a: 135, b: 86, nTop: 2.2, nBot: 2.1, egg: 0.08, asym: 0.05, rot: rad(-8), noise: 0.005, seed: 71 });
  p.shadedFill(body, BG, BS, light, 135); p.inkRing(body, 10, thick);
  const wing = ellPts(hop ? 262 : 276, hop ? 780 : 806, 98, 52, 0, 360, hop ? -34 : -12);
  p.shadedFill(wing, "#7c85a0", "#5b6480", light, 98, 0.4);
  p.clip(wing, () => { for (const k of [0, 1]) p.stroke([[190 + 26 * k, 740], [230 + 26 * k, 860]], 8, "#2e3144"); });
  p.inkRing(wing, 7, thick);
  p.band(curve([388, 790], [418, 745], [430, 714], 6), BG, 54, 5, "round");
  p.ell(404, 764, 38, 28, "#6f9a78", 0, 0, 360, -30); p.ell(414, 774, 26, 16, "#8a6aa0", 0, 0, 360, -30);
  const hx = 440, hy = 700, hd = blobPts(hx, hy, { a: 40, b: 37, nTop: 2.1, nBot: 2.1, egg: 0, asym: 0, rot: 0, noise: 0.004, seed: 72 });
  p.shadedFill(hd, BG, BS, light, 40); p.inkRing(hd, 8, thick);
  p.poly([[hx + 32, hy - 4], [hx + 74, hy + 8], [hx + 32, hy + 18]], "#5a5560", 6);
  p.dot(hx + 40, hy - 1, 5, "#efe9de");
  if ((o.blink ?? 0) >= 1) p.stroke([[hx + 4, hy - 8], [hx + 22, hy - 8]], 4);
  else { p.ell(hx + 13, hy - 8, 9, 9, "#e8742a", 2.4); p.dot(hx + 15, hy - 8, 4.2); }
  p.rot = null;
};
