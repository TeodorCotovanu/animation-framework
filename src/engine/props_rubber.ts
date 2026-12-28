// PROPS core: welded smooth meshes that deform on the CPU (Soft), pillowy rounded boxes (rbox), the rubber deform
// (barrel bend, finger dent, deflate/sag, blanket drape, inflate from a flat heap) and the three rubber dummies:
// the M4-style tank, the 2.5 t truck and the towed cannon, with their painted textures (seams, wrinkles, star, wheels).
import * as THREE from "three";
import { ctex } from "./paint";
import { lam } from "./materials";
import { V3 } from "./types";

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// ---------------- welded deformable geometry ----------------
export type Piece = { geo: THREE.BufferGeometry; tag?: number; slots?: number[]; slot?: number };
const key3 = (x: number, y: number, z: number) => `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)}`;

/** pieces -> one indexed render geometry with material groups (by slot); every piece is welded by position for
 *  smooth normals and deformation (render vertices keep their own UVs, so face textures stay sharp at seams) */
export class Soft {
  geo = new THREE.BufferGeometry();
  base: Float32Array; cur: Float32Array; tag: Uint8Array;
  private tri: Uint32Array; private rmap: Uint32Array; private un: Float32Array;
  private pos: Float32Array; private nrm: Float32Array; private last = "#";
  constructor(pieces: Piece[], nSlots: number) {
    const base: number[] = [], tags: number[] = [], rmap: number[] = [], uv: number[] = [];
    const buckets: number[][] = Array.from({ length: nSlots }, () => []);
    for (const pc of pieces) {
      const g = pc.geo, P = g.attributes.position, U = g.attributes.uv;
      const weld = new Map<string, number>(), r0 = rmap.length;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = key3(x, y, z);
        let u = weld.get(k);
        if (u === undefined) { u = base.length / 3; weld.set(k, u); base.push(x, y, z); tags.push(pc.tag ?? 0); }
        rmap.push(u);
        uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      }
      const idx: number[] = g.index ? Array.from(g.index.array as ArrayLike<number>) : Array.from({ length: P.count }, (_, i) => i);
      const groups = g.groups.length ? g.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
      for (const gr of groups) {
        const mi = gr.materialIndex ?? 0;
        const slot = pc.slots ? (pc.slots[mi] ?? pc.slots[0]) : (pc.slot ?? 0);
        const b = buckets[Math.min(slot, nSlots - 1)];
        for (let i = gr.start; i < Math.min(idx.length, gr.start + gr.count); i++) b.push(r0 + idx[i]);
      }
    }
    const index: number[] = [];
    buckets.forEach((b, s) => { if (b.length) { this.geo.addGroup(index.length, b.length, s); for (const v of b) index.push(v); } });
    this.base = new Float32Array(base); this.cur = new Float32Array(base); this.tag = new Uint8Array(tags);
    this.rmap = new Uint32Array(rmap); this.un = new Float32Array(base.length);
    this.tri = new Uint32Array(index.map((i) => rmap[i]));
    this.pos = new Float32Array(rmap.length * 3); this.nrm = new Float32Array(rmap.length * 3);
    this.geo.setIndex(index);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute("normal", new THREE.BufferAttribute(this.nrm, 3));
    this.geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    for (const pc of pieces) pc.geo.dispose();
    this.pose(null, "rest");
    this.geo.computeBoundingSphere();
    this.geo.boundingSphere!.radius *= 1.35; // room for inflation / sag spread
    this.geo.computeBoundingBox();
  }
  /** re-pose: copy the rest shape, apply fn (in place on cur), rebuild smooth normals. Skipped when key is unchanged. */
  pose(fn: ((p: Float32Array, tag: Uint8Array) => void) | null, key = "") {
    if (key && key === this.last) return;
    this.last = key;
    const c = this.cur, n = this.un, t = this.tri;
    c.set(this.base);
    if (fn) fn(c, this.tag);
    n.fill(0);
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, d = t[i + 2] * 3;
      const e1x = c[b] - c[a], e1y = c[b + 1] - c[a + 1], e1z = c[b + 2] - c[a + 2];
      const e2x = c[d] - c[a], e2y = c[d + 1] - c[a + 1], e2z = c[d + 2] - c[a + 2];
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[d] += nx; n[d + 1] += ny; n[d + 2] += nz;
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    const r = this.rmap, P = this.pos, N = this.nrm;
    for (let i = 0; i < r.length; i++) { const u = r[i] * 3, o = i * 3; P[o] = c[u]; P[o + 1] = c[u + 1]; P[o + 2] = c[u + 2]; N[o] = n[u]; N[o + 1] = n[u + 1]; N[o + 2] = n[u + 2]; }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
  }
}

// ---------------- pillowy rounded box ----------------
export type UVMode = "fit" | number; // "fit" = 0..1 across the face, number = tile size in metres
export type RBox = { r?: number; bulge?: number; seg?: number; uv?: UVMode | UVMode[]; at?: V3; shape?: (p: THREE.Vector3) => void };
// face order of THREE.BoxGeometry groups: +x, -x, +y, -y, +z, -z. [u axis, u sign, v axis, v sign] as seen from outside
const FACE_UV: [number, number, number, number][] = [[2, -1, 1, 1], [2, 1, 1, 1], [0, 1, 2, -1], [0, 1, 2, 1], [0, 1, 1, 1], [0, -1, 1, 1]];
/** rounded box sx*sy*sz (edge radius r, 4 segments per 45 deg of arc), faces bulged outward by `bulge` metres at their
 *  centre (inflatable), optional shape(p) applied after the translation `at`. Groups 0..5 = +x -x +y -y +z -z. */
export const rbox = (sx: number, sy: number, sz: number, o: RBox = {}) => {
  const h = [sx / 2, sy / 2, sz / 2], r = Math.max(0.005, Math.min(o.r ?? 0.08, ...h.map((v) => v * 0.98)));
  const inner = h.map((v) => v - r), spm = o.seg ?? 5;
  const n = inner.map((v) => Math.max(2, 2 * Math.ceil((v * 2 * spm) / 2)) + 8);
  const a = n.map((ni) => 1 - 8 / ni);
  const g = new THREE.BoxGeometry(2, 2, 2, n[0], n[1], n[2]);
  const P = g.attributes.position, UV = g.attributes.uv, at = o.at ?? [0, 0, 0];
  const uvm = Array.isArray(o.uv) ? o.uv : Array(6).fill(o.uv ?? "fit");
  const p = new THREE.Vector3(), s = [0, 0, 0], q = [0, 0, 0], idx = g.index!.array;
  const face = new Int8Array(P.count);
  for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) face[idx[i]] = gr.materialIndex!;
  for (let i = 0; i < P.count; i++) {
    const u = [P.getX(i), P.getY(i), P.getZ(i)];
    let fa = -1;
    for (let k = 0; k < 3; k++) {
      const t = Math.abs(u[k]), sg = u[k] < 0 ? -1 : 1;
      q[k] = sg * Math.min(t / a[k], 1) * inner[k];
      s[k] = t <= a[k] ? 0 : sg * Math.tan((((t - a[k]) / (1 - a[k])) * Math.PI) / 4);
      if (t > 0.9999 && fa < 0) fa = k;
    }
    const L = Math.hypot(s[0], s[1], s[2]) || 1;
    let w = 1;
    for (let k = 0; k < 3; k++) if (k !== fa) w *= Math.max(0, 1 - (Math.abs(u[k]) / a[k]) ** 2);
    const b = (o.bulge ?? 0) * w;
    p.set(q[0] + (r + b) * s[0] / L, q[1] + (r + b) * s[1] / L, q[2] + (r + b) * s[2] / L);
    // face UV from the rest shape (before translation / shaping)
    const fi = face[i], [ua, us, va, vs] = FACE_UV[fi], m = uvm[fi] ?? "fit", pa = [p.x, p.y, p.z];
    if (m === "fit") UV.setXY(i, (pa[ua] * us + h[ua]) / (2 * h[ua]), (pa[va] * vs + h[va]) / (2 * h[va]));
    else UV.setXY(i, (pa[ua] * us) / m, (pa[va] * vs) / m);
    p.x += at[0]; p.y += at[1]; p.z += at[2];
    o.shape?.(p);
    P.setXYZ(i, p.x, p.y, p.z);
  }
  return g;
};
/** cylinder along an axis ("x" | "y" | "z"), from a to b on that axis, centred at c on the others. Groups: side, top (+), bottom (-) */
export const cyl = (rA: number, rB: number, axis: "x" | "y" | "z", a: number, b: number, c: [number, number], rad = 14, segs = 1, open = false) => {
  const g = new THREE.CylinderGeometry(rB, rA, b - a, rad, segs, open); // three: top radius at +y
  g.translate(0, (a + b) / 2, 0);
  if (axis === "x") g.rotateZ(-Math.PI / 2); else if (axis === "z") g.rotateX(Math.PI / 2);
  if (axis === "x") g.translate(0, c[0], c[1]); else if (axis === "y") g.translate(c[0], 0, c[1]); else g.translate(c[0], c[1], 0);
  return g;
};

// ---------------- the rubber deform ----------------
export type RubberMeta = { bx0: number; by0: number; blen: number; H: number; poke?: V3 };
export type RPose = { inflate: number; sag: number; bend: number; dent: number; drape: number };
export const REST: RPose = { inflate: 1, sag: 0, bend: 0, dent: 0, drape: 0 };
const nz2 = (x: number, z: number) => Math.sin(1.9 * x + 0.7 * z + 1.3) * Math.cos(1.4 * z - 1.1 * x) + 0.5 * Math.sin(3.7 * x - 2.9 * z + 0.4);
const OUT = [0, 0, 0];
/** one vertex of a rubber dummy (model space, nose +x, ground y = 0) under pose ps; tag 1 = barrel (bends) */
export const deformPt = (m: RubberMeta, ps: RPose, x: number, y: number, z: number, tag: number) => {
  const bend = ps.bend;
  if (tag === 1 && Math.abs(bend) > 1e-4) {
    const t = x - m.bx0;
    if (t > 0) { const k = bend / m.blen, ph = k * t, dy = y - m.by0; x = m.bx0 + Math.sin(ph) / k + dy * Math.sin(ph); y = m.by0 - (1 - Math.cos(ph)) / k + dy * Math.cos(ph); }
  }
  if (ps.dent > 0 && m.poke) {
    const [px, py, pz] = m.poke, dx = x - px, dy = y - py, r2 = dx * dx + dy * dy;
    const w = clamp01((pz + 0.55 - z) / 0.45);
    z += ps.dent * w * (0.3 * Math.exp(-r2 / 0.05) - 0.045 * Math.exp(-((Math.sqrt(r2) - 0.38) ** 2) / 0.008));
  }
  if (ps.sag > 0) {
    const s = ps.sag, hn = clamp01(y / m.H);
    y = y * (1 - 0.55 * s) - s * 0.13 * hn * (0.5 + 0.5 * Math.sin(x * 2.7 + z * 1.9));
    const sp = 1 + s * 0.14 * (1 - hn);
    x *= 1 + 0.04 * s; z = z * sp + s * 0.28 * hn * hn;
  }
  if (ps.drape > 0) {
    const e = clamp01((Math.abs(z) - 0.55) / 0.9);
    y -= ps.drape * 0.8 * e * e; z *= 1 + 0.14 * ps.drape * e;
  }
  const k = ps.inflate;
  if (k !== 1) {
    if (k < 1) {
      const e = clamp01(k), fl = 1 - e, hn = clamp01(y / m.H);
      y = Math.max(0, y) * (0.05 + 0.95 * Math.pow(e, 1.5)) + fl * (0.04 + 0.05 * (nz2(x, z) + 1.5));
      const sp = 1 + fl * 0.2 * (1 - 0.5 * hn);
      x *= sp; z *= sp;
    } else { y *= k; const q = 1 / Math.sqrt(k); x *= q; z *= q; }
  }
  OUT[0] = x; OUT[1] = y; OUT[2] = z;
  return OUT;
};
export const deformer = (m: RubberMeta, ps: RPose) => (p: Float32Array, tag: Uint8Array) => {
  for (let i = 0, v = 0; i < p.length; i += 3, v++) {
    const o = deformPt(m, ps, p[i], p[i + 1], p[i + 2], tag[v]);
    p[i] = o[0]; p[i + 1] = o[1]; p[i + 2] = o[2];
  }
};
export const poseKey = (ps: RPose) => `${ps.inflate.toFixed(3)}|${ps.sag.toFixed(3)}|${ps.bend.toFixed(3)}|${ps.dent.toFixed(3)}|${ps.drape.toFixed(3)}`;

// ---------------- paint ----------------
export const hexA = (hex: string, a: number) => {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
};
export const RUB = { base: "#68683a", dark: "#4c4d29", light: "#8a8a52", ink: "rgba(38,40,14,0.6)" };
/** matte rubber: mottled olive, soft blotches, painted wrinkles (dark crease + light lip), specks */
export const paintRubber = (g: CanvasRenderingContext2D, W: number, H: number, r: () => number, pal = RUB, wr = 1) => {
  g.fillStyle = pal.base; g.fillRect(0, 0, W, H);
  const area = (W * H) / (512 * 512);
  for (let i = 0; i < 30 * area + 6; i++) {
    const x = r() * W, y = r() * H, rad = (0.06 + r() * 0.14) * Math.max(256, Math.min(W, H) * 1.2);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad), c = r() < 0.5 ? pal.light : pal.dark;
    gr.addColorStop(0, hexA(c, 0.22)); gr.addColorStop(1, hexA(c, 0));
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
  }
  g.lineCap = "round";
  for (let i = 0; i < 26 * area * wr + 3; i++) {
    const x = r() * W, y = r() * H, L = 18 + r() * 46, a = r() * Math.PI, bx = Math.cos(a) * L, by = Math.sin(a) * L, cx = (r() - 0.5) * L * 0.6;
    g.strokeStyle = hexA(pal.dark, 0.5); g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + bx / 2 + cx, y + by / 2 - cx, x + bx, y + by); g.stroke();
    g.strokeStyle = hexA(pal.light, 0.35); g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x + 2, y + 3); g.quadraticCurveTo(x + bx / 2 + cx + 2, y + by / 2 - cx + 3, x + bx + 2, y + by + 3); g.stroke();
  }
  for (let i = 0; i < 200 * area; i++) { g.fillStyle = hexA(r() < 0.5 ? pal.dark : pal.light, 0.35); g.fillRect(r() * W, r() * H, 2, 2); }
};
/** inflatable seam: a dark welt with a light lip and stitch dots, inset d px from the edges */
export const seam = (g: CanvasRenderingContext2D, W: number, H: number, d: number, rr = 18) => {
  const path = (k: number) => { g.beginPath(); g.roundRect(d + k, d + k, W - 2 * (d + k), H - 2 * (d + k), rr); };
  g.lineWidth = 5; g.strokeStyle = "rgba(40,44,16,0.55)"; path(0); g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = "rgba(220,230,160,0.35)"; path(4); g.stroke();
  g.setLineDash([3, 9]); g.lineWidth = 2; g.strokeStyle = "rgba(40,44,16,0.5)"; path(-6); g.stroke(); g.setLineDash([]);
};
export const rivets = (g: CanvasRenderingContext2D, x0: number, x1: number, y: number, n: number, rad = 5) => {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
    g.fillStyle = "rgba(40,44,16,0.6)"; g.beginPath(); g.arc(x + 1.5, y + 1.5, rad, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(205,215,140,0.75)"; g.beginPath(); g.arc(x - 0.8, y - 0.8, rad * 0.75, 0, Math.PI * 2); g.fill();
  }
};
/** US white star; arms = how many arms are painted (0..5, plus the centre) for the painter's star */
export const star = (g: CanvasRenderingContext2D, cx: number, cy: number, R: number, arms = 5, col = "#f3efe2") => {
  const pt = (i: number, rad: number) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]; };
  const ri = R * 0.382;
  g.fillStyle = col; g.strokeStyle = col; g.lineJoin = "round"; g.lineWidth = R * 0.03;
  if (arms >= 5) {
    g.beginPath(); for (let i = 0; i < 10; i++) { const [x, y] = pt(i, i % 2 ? ri : R); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.fill(); g.stroke();
  } else if (arms > 0) {
    g.beginPath(); for (let i = 1; i < 10; i += 2) { const [x, y] = pt(i, ri); if (i > 1) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.fill();
    for (let k = 0; k < arms; k++) { const [tx, ty] = pt(2 * k, R), [ax, ay] = pt(2 * k - 1, ri), [bx, by] = pt(2 * k + 1, ri); g.beginPath(); g.moveTo(ax, ay); g.lineTo(tx, ty); g.lineTo(bx, by); g.closePath(); g.fill(); }
  }
};
/** text with a slightly worn stencil look */
export const stencil = (g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col: string, align: CanvasTextAlign = "center") => {
  g.font = `bold ${px}px "Arial Black", Impact, sans-serif`; g.textAlign = align; g.textBaseline = "middle";
  g.fillStyle = col; g.fillText(s, x, y);
};

// ---------------- rubber textures ----------------
const TS = (key: string, wM: number, hM: number, draw: (g: CanvasRenderingContext2D, W: number, H: number, r: () => number) => void, ppm = 160, max = 2048) => {
  const k = Math.min(1, max / (Math.max(wM, hM) * ppm));
  const W = Math.round(wM * ppm * k), H = Math.round(hM * ppm * k);
  return ctex(key, W, H, (g, r) => draw(g, W, H, r));
};
export const rubberTile = (pal = RUB, key = "pr_rub") => ctex(key, 512, 512, (g, r) => paintRubber(g, 512, 512, r, pal));
const TANKTEX = {
  flank: (stars: number, side: string, su = 0.36) => TS(`pr_flank${side}${stars}`, 5.8, 0.85, (g, W, H, r) => {
    paintRubber(g, W, H, r); seam(g, W, H, 10, 24);
    rivets(g, W * 0.06, W * 0.94, H * 0.17, 22, 5);
    // pioneer tools painted on (shovel + axe), serial number
    g.fillStyle = "rgba(60,48,30,0.85)"; g.fillRect(W * 0.55, H * 0.55, W * 0.16, 9); g.fillRect(W * 0.71, H * 0.47, 26, 26);
    g.fillRect(W * 0.3, H * 0.62, W * 0.14, 8); g.beginPath(); g.moveTo(W * 0.44, H * 0.5); g.lineTo(W * 0.47, H * 0.5); g.lineTo(W * 0.46, H * 0.75); g.lineTo(W * 0.44, H * 0.75); g.fill();
    stencil(g, "USA 3081552", W * (su > 0.4 ? 0.82 : 0.17), H * 0.52, Math.round(H * 0.17), "rgba(236,232,210,0.82)");
    if (stars > 0) star(g, W * su, H * 0.56, H * 0.36, stars);
  }),
  top: () => TS("pr_htop", 5.8, 2.7, (g, W, H, r) => {
    paintRubber(g, W, H, r); seam(g, W, H, 12, 30);
    const px = W / 5.8;
    // engine deck louvres at the rear (low u = rear on +y faces), driver hatches at the front
    g.fillStyle = "rgba(45,50,20,0.55)";
    for (let i = 0; i < 9; i++) g.fillRect(px * 0.35 + i * px * 0.16, H * 0.25, px * 0.07, H * 0.5);
    for (const s of [0.3, 0.7]) {
      g.strokeStyle = "rgba(45,50,20,0.7)"; g.lineWidth = 6; g.beginPath(); g.roundRect(px * 4.55, H * s - px * 0.28, px * 0.62, px * 0.56, 12); g.stroke();
      g.fillStyle = "rgba(205,215,140,0.25)"; g.fill();
    }
    rivets(g, px * 0.2, W - px * 0.2, H * 0.06, 30, 5); rivets(g, px * 0.2, W - px * 0.2, H * 0.94, 30, 5);
  }),
  front: () => TS("pr_hfront", 2.7, 0.85, (g, W, H, r) => { paintRubber(g, W, H, r); seam(g, W, H, 10, 20); rivets(g, W * 0.08, W * 0.92, H * 0.78, 12, 6); g.fillStyle = "rgba(60,48,30,0.8)"; for (const x of [0.2, 0.8]) { g.beginPath(); g.arc(W * x, H * 0.55, 16, 0, Math.PI * 2); g.fill(); } }),
  back: () => TS("pr_hback", 2.7, 0.85, (g, W, H, r) => {
    paintRubber(g, W, H, r); seam(g, W, H, 10, 20);
    g.fillStyle = "rgba(45,50,20,0.6)"; g.fillRect(W * 0.18, H * 0.25, W * 0.64, H * 0.4);
    g.fillStyle = "#c9412f"; for (const x of [0.1, 0.9]) { g.beginPath(); g.arc(W * x, H * 0.4, 12, 0, Math.PI * 2); g.fill(); }
  }),
  turret: () => TS("pr_tside", 2.4, 1.0, (g, W, H, r) => { paintRubber(g, W, H, r); seam(g, W, H, 14, 40); star(g, W * 0.5, H * 0.5, H * 0.34); rivets(g, W * 0.12, W * 0.88, H * 0.9, 10, 5); }),
  tfront: () => TS("pr_tfront", 2.0, 1.0, (g, W, H, r) => { paintRubber(g, W, H, r); seam(g, W, H, 14, 40); }),
  ttop: () => TS("pr_ttop", 2.4, 2.0, (g, W, H, r) => {
    paintRubber(g, W, H, r); seam(g, W, H, 16, 60);
    g.strokeStyle = "rgba(45,50,20,0.7)"; g.lineWidth = 6; g.beginPath(); g.arc(W * 0.62, H * 0.32, H * 0.13, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "rgba(205,215,140,0.25)"; g.fill();
  }),
  track: () => TS("pr_track", 5.8, 0.95, (g, W, H, r) => {
    paintRubber(g, W, H, r, { base: "#55562f", dark: "#3c3d22", light: "#7a7a48", ink: "" });
    const px = W / 5.8;
    // track run: top and bottom bands of links
    g.fillStyle = "#3c392e"; g.fillRect(0, H * 0.84, W, H * 0.16); g.fillRect(0, 0, W, H * 0.1);
    g.fillStyle = "rgba(120,112,90,0.6)";
    for (let x = 0; x < W; x += px * 0.17) { g.fillRect(x, H * 0.85, 4, H * 0.14); g.fillRect(x, 0, 4, H * 0.09); }
    // 3 bogies x 2 road wheels, sprocket at the front (high u = front on +z), idler at the rear
    const wheel = (x: number, y: number, rad: number, teeth = false) => {
      g.fillStyle = "#3f4620"; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
      g.lineWidth = rad * 0.16; g.strokeStyle = "#9aa45a"; g.beginPath(); g.arc(x, y, rad * 0.82, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#6d7738"; g.beginPath(); g.arc(x, y, rad * 0.42, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#2d3115"; g.beginPath(); g.arc(x, y, rad * 0.14, 0, Math.PI * 2); g.fill();
      if (teeth) { g.fillStyle = "#3c392e"; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * rad, y + Math.sin(a) * rad, rad * 0.12, 0, Math.PI * 2); g.fill(); } }
    };
    for (const bx of [1.25, 2.9, 4.55]) {
      g.fillStyle = "#4b5326"; g.beginPath(); g.roundRect(px * (bx - 0.42), H * 0.3, px * 0.84, H * 0.32, 10); g.fill();
      wheel(px * (bx - 0.36), H * 0.62, px * 0.27); wheel(px * (bx + 0.36), H * 0.62, px * 0.27);
      g.fillStyle = "#3f4620"; g.beginPath(); g.arc(px * bx, H * 0.2, px * 0.09, 0, Math.PI * 2); g.fill(); // return roller
    }
    wheel(px * 5.35, H * 0.4, px * 0.3, true); wheel(px * 0.42, H * 0.45, px * 0.27);
  }),
};

// ---------------- materials ----------------
const M = (key: string, map: THREE.Texture | null, color = "#ffffff", extra: THREE.MeshLambertMaterialParameters = {}) => lam(key, () => ({ color, map, ...extra }), 0.9);
export const rubberMat = () => M("pr_rubberTile", rubberTile());
export const darkRubber = () => M("pr_darkRub", rubberTile({ base: "#3d3f30", dark: "#2a2b20", light: "#5c5e48", ink: "" }, "pr_rubDark"));
const flankMat = (stars: number) => M("pr_flank" + stars, TANKTEX.flank(stars, stars === 5 ? "S" : "N"));
export const TANK_STAR_MATS = () => [0, 1, 2, 3, 4, 5].map((k) => M("pr_flankStar" + k, TANKTEX.flank(k, "T2_", 0.5)));

// ---------------- the rubber M4-style tank ----------------
/** slots: 0 rubber, 1 flank +z, 2 hull top, 3 hull front, 4 hull back, 5 turret side, 6 turret top, 7 track side,
 *  8 dark rubber, 9 barrel, 10 brass valve, 11 flank -z (the painter's star goes here), 12 turret front/back */
export const TANK_META: RubberMeta = { bx0: 1.42, by0: 2.0, blen: 3.2, H: 2.5, poke: [-0.5, 1.05, -1.3] };
export const tankMats = (flankS: THREE.Material | null = null): THREE.Material[] => [
  rubberMat(), flankMat(0), M("pr_htop", TANKTEX.top()), M("pr_hfront", TANKTEX.front()), M("pr_hback", TANKTEX.back()),
  M("pr_tside", TANKTEX.turret()), M("pr_ttop", TANKTEX.ttop()), M("pr_track", TANKTEX.track()), darkRubber(),
  rubberMat(), M("pr_brass", null, "#c99a3c"), flankS ?? flankMat(0), M("pr_tfront", TANKTEX.tfront()),
];
export const tankPieces = (): Piece[] => {
  const pcs: Piece[] = [];
  for (const sg of [1, -1]) {
    pcs.push({ geo: rbox(5.78, 0.94, 0.6, { r: 0.29, bulge: 0.03, at: [0.02, 0.51, sg * 1.03] }), slots: [8, 8, 8, 8, sg > 0 ? 7 : 8, sg > 0 ? 8 : 7] });
    // front mudguard
    const fg = rbox(0.75, 0.07, 0.64, { r: 0.03, at: [0, 0, 0] }); fg.rotateZ(-0.22); fg.translate(2.72, 1.0, sg * 1.03);
    pcs.push({ geo: fg, slot: 0 });
    // carry handle loops on the track sides (gripY)
    for (const cx of [2.0, -2.0]) {
      const t = new THREE.TorusGeometry(0.1, 0.026, 6, 12, Math.PI); t.rotateX(sg * Math.PI / 2); t.translate(cx, 0.16, sg * 1.3);
      pcs.push({ geo: t, slot: 8 });
    }
  }
  pcs.push({ geo: rbox(5.7, 0.62, 1.5, { r: 0.26, at: [0.05, 0.56, 0] }), slot: 0 });
  const glacis = (p: THREE.Vector3) => { const f = clamp01((p.x - 1.45) / 1.45); p.y = 0.75 + (p.y - 0.75) * (1 - 0.43 * f); };
  pcs.push({ geo: rbox(5.76, 0.8, 2.66, { r: 0.16, bulge: 0.06, seg: 6, at: [-0.02, 1.15, 0], shape: glacis }), slots: [3, 4, 2, 8, 1, 11] });
  const dome = (p: THREE.Vector3) => { const k = clamp01((p.y - 1.55) / 0.95); p.x = 0.1 + (p.x - 0.1) * (1 - 0.1 * k); p.z *= 1 - 0.12 * k; };
  pcs.push({ geo: rbox(2.3, 0.98, 1.95, { r: 0.4, bulge: 0.06, seg: 6, at: [0.1, 2.0, 0], shape: dome }), slots: [12, 12, 6, 8, 5, 5] });
  pcs.push({ geo: rbox(0.36, 0.56, 0.86, { r: 0.14, bulge: 0.02, at: [1.33, 2.0, 0] }), slot: 0 });
  pcs.push({ geo: cyl(0.112, 0.098, "x", 1.4, 4.44, [2.0, 0], 14, 26), tag: 1, slot: 9 });
  pcs.push({ geo: cyl(0.145, 0.15, "x", 4.38, 4.6, [2.0, 0], 14, 2), tag: 1, slot: 8 });
  pcs.push({ geo: cyl(0.36, 0.33, "y", 2.4, 2.62, [-0.35, 0.42], 18, 1), slot: 0 });
  pcs.push({ geo: cyl(0.3, 0.3, "y", 2.62, 2.67, [-0.35, 0.42], 18, 1), slot: 8 });
  pcs.push({ geo: cyl(0.016, 0.012, "y", 2.4, 4.0, [-0.85, -0.6], 6, 4), slot: 8 });
  pcs.push({ geo: cyl(0.065, 0.065, "x", -3.06, -2.86, [0.6, -0.9], 10, 1), slot: 10 });
  return pcs;
};
/** the valve cap (red rubber), local to the cap's own centre */
export const capGeo = () => cyl(0.085, 0.085, "x", -0.04, 0.04, [0, 0], 12, 1);
export const VALVE_CAP: V3 = [-3.1, 0.6, -0.9];

// ---------------- the rubber 2.5 t truck ----------------
const TRUCKTEX = {
  cab: () => TS("pr_cab", 1.25, 1.65, (g, W, H, r) => {
    paintRubber(g, W, H, r); seam(g, W, H, 10, 26);
    g.fillStyle = "#2f3c4f"; g.beginPath(); g.roundRect(W * 0.12, H * 0.08, W * 0.76, H * 0.3, 14); g.fill();
    g.fillStyle = "rgba(170,205,235,0.55)"; g.beginPath(); g.moveTo(W * 0.2, H * 0.12); g.lineTo(W * 0.4, H * 0.12); g.lineTo(W * 0.26, H * 0.34); g.lineTo(W * 0.16, H * 0.34); g.fill();
    g.strokeStyle = "rgba(40,44,16,0.6)"; g.lineWidth = 5; g.beginPath(); g.roundRect(W * 0.08, H * 0.05, W * 0.84, H * 0.85, 16); g.stroke();
    star(g, W * 0.5, H * 0.62, W * 0.24);
  }),
  wind: () => TS("pr_wind", 2.1, 1.65, (g, W, H, r) => {
    paintRubber(g, W, H, r); seam(g, W, H, 10, 26);
    for (const x of [0.07, 0.52]) { g.fillStyle = "#2f3c4f"; g.beginPath(); g.roundRect(W * x, H * 0.07, W * 0.41, H * 0.33, 12); g.fill(); g.fillStyle = "rgba(170,205,235,0.5)"; g.beginPath(); g.moveTo(W * (x + 0.05), H * 0.1); g.lineTo(W * (x + 0.16), H * 0.1); g.lineTo(W * (x + 0.09), H * 0.37); g.lineTo(W * (x + 0.02), H * 0.37); g.fill(); }
  }),
  grille: () => TS("pr_grille", 1.5, 0.85, (g, W, H, r) => {
    paintRubber(g, W, H, r); seam(g, W, H, 8, 16);
    g.fillStyle = "#3a3f22"; g.fillRect(W * 0.2, H * 0.15, W * 0.6, H * 0.7);
    g.fillStyle = "rgba(160,170,100,0.7)"; for (let i = 0; i < 9; i++) g.fillRect(W * 0.22 + i * W * 0.065, H * 0.18, 6, H * 0.64);
    for (const x of [0.1, 0.9]) { g.fillStyle = "#e9e0b8"; g.beginPath(); g.arc(W * x, H * 0.4, H * 0.1, 0, Math.PI * 2); g.fill(); }
  }),
  canvas: () => TS("pr_canvas", 3.8, 1.5, (g, W, H, r) => {
    paintRubber(g, W, H, r, { base: "#8b8f55", dark: "#686c3a", light: "#b4b778", ink: "" });
    g.strokeStyle = "rgba(70,72,36,0.65)"; g.lineWidth = 7;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo((W * i) / 5, 0); g.lineTo((W * i) / 5 + 6, H); g.stroke(); }
    g.fillStyle = "rgba(70,72,36,0.5)"; for (let i = 0; i < 14; i++) g.fillRect(W * (0.04 + i * 0.07), H * 0.9, 8, H * 0.08);
    stencil(g, "USA", W * 0.5, H * 0.5, H * 0.22, "rgba(236,232,210,0.8)");
  }),
  hub: () => ctex("pr_hub", 256, 256, (g) => {
    g.fillStyle = "#3a3b33"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#6e7838"; g.beginPath(); g.arc(128, 128, 82, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#a2ad5c"; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 70, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#2d3115"; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.arc(128 + Math.cos(a) * 42, 128 + Math.sin(a) * 42, 8, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.arc(128, 128, 18, 0, Math.PI * 2); g.fill();
  }),
};
export const TRUCK_META: RubberMeta = { bx0: 99, by0: 0, blen: 1, H: 2.85 };
/** slots: 0 rubber, 1 cab side, 2 windshield, 3 canvas side, 4 canvas plain, 5 tyre, 6 hub, 7 grille, 8 dark */
export const truckMats = (): THREE.Material[] => [
  rubberMat(), M("pr_cab", TRUCKTEX.cab()), M("pr_wind", TRUCKTEX.wind()), M("pr_canvas", TRUCKTEX.canvas()),
  M("pr_canvasPlain", rubberTile({ base: "#8b8f55", dark: "#686c3a", light: "#b4b778", ink: "" }, "pr_canvasTile")),
  darkRubber(), M("pr_hub", TRUCKTEX.hub()), M("pr_grille", TRUCKTEX.grille()), darkRubber(),
];
export const truckPieces = (): Piece[] => {
  const pcs: Piece[] = [];
  pcs.push({ geo: rbox(6.4, 0.3, 1.1, { r: 0.08, at: [-0.1, 0.72, 0] }), slot: 8 });
  const hood = (p: THREE.Vector3) => { const f = clamp01((p.x - 2.3) / 0.9); if (p.y > 1.3) p.y = 1.3 + (p.y - 1.3) * (1 - 0.3 * f); };
  pcs.push({ geo: rbox(1.45, 0.85, 1.5, { r: 0.2, bulge: 0.04, at: [2.45, 1.33, 0], shape: hood }), slots: [7, 0, 0, 8, 0, 0] });
  for (const sg of [1, -1]) {
    pcs.push({ geo: rbox(1.3, 0.12, 0.55, { r: 0.05, at: [2.4, 1.12, sg * 1.0] }), slot: 0 });
    for (const x of [2.35, -1.2, -2.4]) pcs.push({ geo: cyl(0.5, 0.5, "z", sg > 0 ? 0.83 : -1.17, sg > 0 ? 1.17 : -0.83, [x, 0.5], 18, 1), slots: [5, sg > 0 ? 6 : 5, sg > 0 ? 5 : 6] });
  }
  pcs.push({ geo: rbox(1.2, 1.6, 2.1, { r: 0.2, bulge: 0.05, at: [1.15, 1.68, 0] }), slots: [2, 0, 0, 8, 1, 1] });
  pcs.push({ geo: rbox(3.8, 0.5, 2.3, { r: 0.08, at: [-1.45, 1.2, 0] }), slot: 0 });
  pcs.push({ geo: rbox(3.75, 1.45, 2.24, { r: 0.5, bulge: 0.07, at: [-1.45, 2.12, 0] }), slots: [4, 4, 4, 4, 3, 3] });
  pcs.push({ geo: rbox(0.15, 0.18, 2.0, { r: 0.05, at: [3.25, 0.82, 0] }), slot: 8 });
  return pcs;
};

// ---------------- the rubber towed cannon ----------------
export const CANNON_META: RubberMeta = { bx0: 0.45, by0: 1.45, blen: 5.5, H: 2.0 };
/** slots: same as the truck's (0 rubber, 5 tyre, 6 hub, 8 dark) */
export const cannonPieces = (): Piece[] => {
  const pcs: Piece[] = [];
  pcs.push({ geo: cyl(0.16, 0.13, "x", 0.4, 5.8, [1.45, 0], 14, 24), tag: 1, slot: 0 });
  pcs.push({ geo: cyl(0.2, 0.2, "x", 5.7, 5.98, [1.45, 0], 14, 2), tag: 1, slot: 8 });
  pcs.push({ geo: cyl(0.16, 0.16, "x", -0.2, 2.4, [1.18, 0], 12, 6), slot: 0 });
  pcs.push({ geo: rbox(0.95, 0.5, 0.5, { r: 0.12, bulge: 0.02, at: [-0.2, 1.45, 0] }), slot: 0 });
  pcs.push({ geo: rbox(1.6, 0.5, 1.2, { r: 0.14, bulge: 0.03, at: [0.0, 0.95, 0] }), slot: 0 });
  pcs.push({ geo: rbox(0.1, 0.95, 2.1, { r: 0.04, bulge: 0.02, at: [0.85, 1.35, 0] }), slot: 0 });
  pcs.push({ geo: cyl(0.08, 0.08, "z", -1.0, 1.0, [0.1, 0.62], 10, 1), slot: 8 });
  for (const sg of [1, -1]) {
    pcs.push({ geo: cyl(0.62, 0.62, "z", sg > 0 ? 0.8 : -1.24, sg > 0 ? 1.24 : -0.8, [0.1, 0.62], 18, 1), slots: [5, sg > 0 ? 6 : 5, sg > 0 ? 5 : 6] });
    const tr = rbox(4.0, 0.28, 0.3, { r: 0.1, bulge: 0.02 }); tr.rotateY(sg * 0.24); tr.translate(-2.3, 0.4, sg * 0.5);
    pcs.push({ geo: tr, slot: 0 });
    pcs.push({ geo: rbox(0.12, 0.5, 0.62, { r: 0.04, at: [-4.25, 0.28, sg * 0.98] }), slot: 8 });
  }
  return pcs;
};
