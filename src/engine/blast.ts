// Engine FX for explosions and heavy landings in the toon look (first user: short #7 "exploding-whale"). No story imports:
// every class is a deterministic, frame-addressed pose: the constructor builds the meshes once, `set(...)` poses ONE frame from
// plain numbers the caller derives from its own timeline (any frame can be rendered alone), `visible` hides the lot.
//   Column     rising, billowing sand/smoke column: stacked lumpy puffs (painted, ink-outlined), mushroom cap, skirt ring at the base
//   Fireball   3-4 f flash: emissive core + shell + sparks, colours capped (never pure white, so the frame luma stays <= 0.93)
//   ShockRing  flat expanding dust ring on the ground (or tilt its mesh.parent to put it on a wall)
//   Debris     N instanced blobs / clods / crumbs, posed per frame by the caller (put/begin/end)
//   Splat      ground pancake: squashes in from a blob, wobbles, optional scalloped lobes and hanging drips
//   ShadowBlob soft dark ground disc whose size / opacity the caller sets (a falling thing's growing shadow)
// Usage:  const c = new Column(); root.add(c.group); c.set({ x, z, height: 30 * easeOut(t / 22), width: 7, age: t, thin: 0 });
//         const d = new Debris(32, "blob"); root.add(d.mesh); d.begin(); d.put(x, y, z, s, s, s, rx, ry, rz); d.end();
// Rules kept: opaque meshes (ink outline), twoTone materials (own per mesh: colours may change per frame), transparent decals
// write no depth (the engine puts them on the no-ink layer), nothing painted brighter than #e2dccd.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ctex } from "./paint";
import { twoTone } from "./shade";

const TAU = Math.PI * 2;
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const sstep = (a: number, b: number, x: number) => { const u = c01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const eo = (u: number) => 1 - (1 - c01(u)) ** 3;
const hsh = (a: number, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const om = (p: THREE.MeshLambertMaterialParameters) => twoTone(new THREE.MeshLambertMaterial(p));
const _o = new THREE.Object3D();

/** a lumpy unit sphere (merged vertices: smooth normals), sy squashes y; uv by a seamless planar-ish map */
export const lumpyGeo = (detail: number, amp: number, freq: number, seed: number, sy = 1, flat = false) => {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute("normal"); g.deleteAttribute("uv");
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position as THREE.BufferAttribute, uv = new Float32Array(p.count * 2), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = (Math.sin(v.x * freq + seed) + Math.sin(v.y * freq * 1.31 + seed * 1.7) + Math.sin(v.z * freq * 1.73 + seed * 2.3) + Math.sin((v.x + v.y + v.z) * freq * 0.9 + seed * 0.4)) / 4;
    const r = 1 + amp * n * 2;
    p.setXYZ(i, v.x * r, v.y * r * sy, v.z * r);
    uv[i * 2] = 0.5 + 0.5 * (v.x + 0.3 * v.z); uv[i * 2 + 1] = 0.5 + 0.5 * (v.y + 0.3 * v.z);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
};

// ---------------------------------------------------------------- textures (neutral, hue comes from the material colour)
const puffTex = () => ctex("blast_puff", 256, 256, (g, r) => {
  g.fillStyle = "#cfc7b8"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 46; i++) { g.fillStyle = r() < 0.5 ? "rgba(168,158,142,0.38)" : "rgba(226,220,205,0.40)"; g.beginPath(); g.ellipse(r() * 256, r() * 256, 10 + r() * 34, 8 + r() * 26, r() * 3, 0, TAU); g.fill(); }
  g.strokeStyle = "rgba(120,108,92,0.55)"; g.lineWidth = 3; g.lineCap = "round";
  for (let i = 0; i < 9; i++) { g.beginPath(); const x = r() * 256, y = r() * 256, a = r() * TAU; g.arc(x, y, 14 + r() * 22, a, a + 1.4 + r()); g.stroke(); }
});
const blobTex = () => ctex("blast_blob", 128, 128, (g, r) => {
  g.fillStyle = "#c89aa4"; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 22; i++) { g.fillStyle = r() < 0.5 ? "rgba(170,128,138,0.35)" : "rgba(226,196,202,0.30)"; g.beginPath(); g.ellipse(r() * 128, r() * 128, 8 + r() * 20, 6 + r() * 15, r() * 3, 0, TAU); g.fill(); }
  g.strokeStyle = "rgba(150,128,130,0.45)"; g.lineWidth = 2.5; g.lineCap = "round";
  for (let i = 0; i < 4; i++) { g.beginPath(); const a = r() * TAU; g.arc(r() * 128, r() * 128, 10 + r() * 14, a, a + 1.2); g.stroke(); }
});
const clodTex = () => ctex("blast_clod", 128, 128, (g, r) => {
  g.fillStyle = "#d3c6b0"; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? "rgba(120,98,70,0.5)" : "rgba(232,222,200,0.4)"; g.beginPath(); g.ellipse(r() * 128, r() * 128, 2 + r() * 7, 2 + r() * 5, r() * 3, 0, TAU); g.fill(); }
});
const ringTex = () => ctex("blast_ring", 256, 256, (g, r) => {
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.62, "rgba(255,255,255,0)"); gr.addColorStop(0.8, "rgba(255,255,255,0.45)");
  gr.addColorStop(0.93, "rgba(255,255,255,0.95)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.4})`; const a = r() * TAU, d = 96 + r() * 32; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + r() * 9, 2 + r() * 5, a, 0, TAU); g.fill(); }
  g.globalCompositeOperation = "source-over";
});
const shadowTex = () => ctex("blast_shadow", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,0.95)"); gr.addColorStop(0.55, "rgba(255,255,255,0.7)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});

// ---------------------------------------------------------------- Column
export type ColumnOpts = {
  puffs?: number; cap?: boolean; skirt?: number; sand?: string; shade?: string; smoke?: string; castShadow?: boolean; seed?: number;
  jet?: boolean;      // sand-explosion look: narrow tapering core, many small puffs, billowing head, pale sand colours
  outline?: boolean;  // jet look without engine ink: puffs sit on the no-ink layer and get a thin dark back-face hull instead
};
export type ColumnPose = {
  x: number; z: number; y?: number; height: number; width: number; age: number;
  thin?: number;                  // 0..1: slims the column (it stands thinning)
  dark?: number;                  // 0..1: how much of the sand->smoke gradient shows (default 1)
  drift?: [number, number];       // metres the top leans away (wind)
  skirt?: number; skirtSize?: number;   // base ring: radius (m) and puff radius (m); 0 = none
  avoid?: [number, number, number, number];   // world point + radius: puffs closer than that are hidden (keep the lens clear)
};
const UPV = new THREE.Vector3(0, 1, 0), DIRV = new THREE.Vector3();
const hullMat = new THREE.MeshBasicMaterial({ color: "#5a3e24", side: THREE.BackSide });
export class Column {
  readonly group = new THREE.Group();
  private stem: THREE.Mesh[] = []; private capL: THREE.Mesh[] = []; private skirtL: THREE.Mesh[] = [];
  private N: number; private useCap: boolean; private S: number; private seed: number; private jet: boolean; private NC: number;
  private cSand: THREE.Color; private cShade: THREE.Color; private cSmoke: THREE.Color; private tmp = new THREE.Color();
  private av: [number, number, number, number] | null = null;
  constructor(o: ColumnOpts = {}) {
    this.jet = o.jet ?? false; this.N = o.puffs ?? 14; this.useCap = o.cap ?? true; this.S = o.skirt ?? 10; this.seed = o.seed ?? 0; this.NC = this.jet ? 8 : 6;
    this.cSand = new THREE.Color(o.sand ?? "#c8a064"); this.cShade = new THREE.Color(o.shade ?? o.sand ?? "#c8a064"); this.cSmoke = new THREE.Color(o.smoke ?? "#7a5634");
    const geo = lumpyGeo(this.jet ? 2 : 3, this.jet ? 0.1 : 0.13, 3.1, 1.7 + this.seed);
    const mk = (list: THREE.Mesh[], n: number) => {
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(geo, om({ map: puffTex(), color: "#ffffff" }));
        m.castShadow = o.castShadow ?? false; m.receiveShadow = false; m.frustumCulled = false; m.visible = false;
        if (o.outline) {
          m.layers.set(3);   // = NOINK in ink.ts (kept literal: this file has no engine-ink dependency)
          const h = new THREE.Mesh(geo, hullMat); h.scale.setScalar(1.07); h.castShadow = false; h.receiveShadow = false; h.frustumCulled = false; h.layers.set(3); m.add(h);
        }
        list.push(m); this.group.add(m);
      }
    };
    mk(this.stem, this.N); if (this.useCap) mk(this.capL, this.NC); mk(this.skirtL, this.S);
  }
  get visible() { return this.group.visible; }
  set visible(v: boolean) { this.group.visible = v; }
  private paint(m: THREE.Mesh, k: number, dark: number, jit: number) {
    const c = this.tmp.copy(this.cSand);
    if (this.jet) c.lerp(this.cShade, c01(k) * 0.75).lerp(this.cSmoke, sstep(0.3, 1, k) * dark * 0.6);
    else c.lerp(this.cSmoke, c01(k) * dark);
    c.multiplyScalar(0.92 + 0.16 * jit);
    ((m.material as THREE.MeshLambertMaterial).color).copy(c);
  }
  /** hide a puff that sits inside the avoid sphere */
  private cull(m: THREE.Mesh, r: number) {
    const a = this.av; if (!a || !m.visible) return;
    const g = this.group.position;
    if (Math.hypot(g.x + m.position.x - a[0], g.y + m.position.y - a[1], g.z + m.position.z - a[2]) < a[3] + r) m.visible = false;
  }
  set(p: ColumnPose) {
    const H = p.height, W = p.width, a = p.age, thin = p.thin ?? 0, dark = p.dark ?? 1, sd = this.seed, dr = p.drift ?? [0, 0], jet = this.jet;
    this.av = p.avoid ?? null;
    const wS = 1 - 0.45 * thin, base = 0.5 * W * wS;
    this.group.position.set(p.x, p.y ?? 0, p.z);
    const live = H > 0.04 && W > 0.01;
    this.group.visible = live || (p.skirt ?? 0) > 0.05;
    for (let i = 0; i < this.N; i++) {
      const m = this.stem[i]; m.visible = live;
      if (!live) continue;
      const k = (i + 0.5) / this.N;
      if (jet) {   /* D-158: a ragged FAN of 7 diverging jets (centre + 6), fat at the root and spiky at the tips; never one column with a head (it read as a rude shape, Opus verdict r5) */
        const J = 7, j = i % J, n = Math.ceil(this.N / J), kk = (Math.floor(i / J) + 0.5) / n;
        const az = ((j - 1) / (J - 1)) * TAU + sd * 1.3 + 0.5, tilt = j === 0 ? 0.07 : (0.36 + 0.2 * hsh(j, 2 + sd)) * (1 - 0.3 * thin);
        const hj = j === 0 ? 1 : 0.66 + 0.3 * hsh(j, 5 + sd), L = H * hj * Math.pow(kk, 0.8);
        const dx = Math.sin(tilt) * Math.cos(az), dz = Math.sin(tilt) * Math.sin(az), dy = Math.cos(tilt);
        const rj = Math.max(0.1, Math.min(base * 0.62, 0.3 * H + 0.1) * (1.12 - 0.8 * kk) * (1 + 0.07 * Math.sin(a * 0.17 + i * 1.9 + sd)));
        m.position.set(dx * L + dr[0] * kk * kk + (hsh(i, 7 + sd) - 0.5) * rj * 0.7, 0.02 * H + dy * L, dz * L + dr[1] * kk * kk + (hsh(i, 8 + sd) - 0.5) * rj * 0.7);   /* ragged edge */
        m.quaternion.setFromUnitVectors(UPV, DIRV.set(dx, dy, dz));
        m.scale.set(rj, rj * (1.2 + 1.6 * kk), rj);
        this.paint(m, kk * 0.9, dark, hsh(i, 3 + sd)); this.cull(m, rj * 1.6);
        continue;
      }
      /* jet = a fan that widens all the way up (D-156: a thin shaft + dark bulb head read as a rude shape) */
      const prof = jet ? (0.34 + 0.95 * Math.pow(k, 1.15)) + 0.5 * (1 - sstep(0, 0.1, k))
        : 1 + 0.9 * (1 - sstep(0, 0.18, k)) + (this.useCap ? 1.0 : 0.45) * sstep(0.62, 1, k);
      const r = Math.min(base * prof * (1 + 0.07 * Math.sin(a * 0.17 + i * 1.9 + sd)), 0.34 * H + 0.12);
      const wob = jet ? 0.08 : 0.16;
      m.position.set(dr[0] * k * k + W * wob * Math.sin(a * 0.045 + i * 0.8 + sd) * k * wS, H * (0.03 + 0.94 * k), dr[1] * k * k + W * wob * Math.cos(a * 0.04 + i * 1.1 + sd) * k * wS);
      m.rotation.set(i * 0.7, i * 1.3 + a * 0.02, 0);
      m.scale.set(r, r * 0.92, r);
      this.paint(m, sstep(0.05, 0.9, k), dark, hsh(i, 3 + sd));
      this.cull(m, r);
    }
    if (this.useCap && !jet) {
      const capR = 0.5 * W * wS * (jet ? 1.25 : 1.55), show = live ? sstep(3, 9, H) : 0, topY = H - capR * 0.3;
      for (let j = 0; j < this.NC; j++) {
        const m = this.capL[j]; m.visible = show > 0.02;
        if (!m.visible) continue;
        const ang = (j / this.NC) * TAU + a * 0.012 + sd, rr = capR * (0.5 + 0.38 * eo(a / 45)) * show;
        const cr = capR * (jet ? 0.5 : 0.62) * (0.9 + 0.1 * Math.sin(a * 0.11 + j * 2)) * show;
        m.position.set(dr[0] + Math.cos(ang) * rr, topY + capR * 0.22 * Math.sin(a * 0.07 + j * 1.9) - capR * 0.18 * eo(a / 40), dr[1] + Math.sin(ang) * rr);
        m.rotation.set(j, j * 2.1, 0); m.scale.set(cr, cr * 0.85, cr);
        this.paint(m, 1, dark, hsh(j, 9 + sd));
        this.cull(m, cr);
      }
    }
    const sk = p.skirt ?? 0, ss = p.skirtSize ?? W * 0.45;
    for (let j = 0; j < this.S; j++) {
      const m = this.skirtL[j]; m.visible = sk > 0.05 && ss > 0.03;
      if (!m.visible) continue;
      const ang = (j / this.S) * TAU + hsh(j, sd) * 0.4, rr = sk * (0.85 + 0.3 * hsh(j, 5)), s = ss * (0.8 + 0.4 * hsh(j, 7)) * (1 + 0.06 * Math.sin(a * 0.2 + j));
      m.position.set(Math.cos(ang) * rr, s * 0.6, Math.sin(ang) * rr); m.rotation.set(j, j * 1.7, 0); m.scale.set(s * 1.15, s * 0.8, s * 1.15);
      this.paint(m, 0.12, dark, hsh(j, 11 + sd));
      this.cull(m, s * 1.15);
    }
  }
}

// ---------------------------------------------------------------- Fireball
export class Fireball {
  readonly group = new THREE.Group();
  private core: THREE.Mesh; private shell: THREE.Mesh; private hot: THREE.Mesh; private sparks: THREE.Mesh[] = []; private dirs: THREE.Vector3[] = [];
  /* nested shells: shell + core draw BACK faces only, so each smaller layer shows in front of the bigger one (a front-faced shell hid the core: flat orange polygon, D-155) */
  private mCore = new THREE.MeshBasicMaterial({ color: "#ffc860", side: THREE.BackSide }); private mShell = new THREE.MeshBasicMaterial({ color: "#ff8030", side: THREE.BackSide }); private mHot = new THREE.MeshBasicMaterial({ color: "#ffe9a0" }); private mSpark = new THREE.MeshBasicMaterial({ color: "#ffd878" });
  constructor(nSparks = 24) {
    this.core = new THREE.Mesh(lumpyGeo(3, 0.14, 4.1, 3.3), this.mCore); this.shell = new THREE.Mesh(lumpyGeo(3, 0.2, 3.3, 8.1), this.mShell); this.hot = new THREE.Mesh(lumpyGeo(2, 0.16, 5.3, 1.7), this.mHot);
    const cone = new THREE.ConeGeometry(0.12, 1, 5).translate(0, 0.5, 0);
    this.group.add(this.shell, this.core, this.hot);
    for (let i = 0; i < nSparks; i++) {
      const d = new THREE.Vector3((hsh(i, 1) - 0.5) * 1.6, 0.25 + 0.75 * hsh(i, 2), (hsh(i, 3) - 0.5) * 1.6).normalize(); this.dirs.push(d);
      const m = new THREE.Mesh(cone, this.mSpark); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); m.frustumCulled = false; this.sparks.push(m); this.group.add(m);
    }
    for (const m of [this.core, this.shell, this.hot, ...this.sparks]) { m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; }
    this.group.visible = false;
  }
  get visible() { return this.group.visible; }
  set visible(v: boolean) { this.group.visible = v; }
  /** t = frames since the detonation: core + shell show for 0..6.5, the thin yellow-to-sand spikes stay to 14.5; size = core radius in metres */
  set(p: { x: number; y: number; z: number; t: number; size: number }) {
    const t = p.t, on = t >= 0 && t < 14.5;
    this.group.visible = on;
    if (!on) return;
    this.group.position.set(p.x, p.y, p.z);
    const fade = 1 - sstep(3, 6.2, t), grow = 0.45 + 0.55 * eo(t / 3);
    this.core.visible = this.shell.visible = t < 6.5; this.hot.visible = t < 4.5;
    this.hot.scale.setScalar(p.size * grow * 0.55 * (1 - sstep(2, 4.5, t)) + 1e-3); this.hot.rotation.set(t * 0.7, t * -0.5, 0.2);
    this.core.scale.setScalar(p.size * grow * fade + 1e-3); this.core.rotation.set(t * 0.4, t * 0.9, 0);
    this.shell.scale.setScalar(p.size * (0.7 + 1.0 * eo(t / 4)) * (1 - sstep(4, 6.5, t)) + 1e-3); this.shell.rotation.set(t * -0.3, t * 0.5, 0.4);
    this.mCore.color.set("#ffe08a").lerp(new THREE.Color("#ff9a3a"), sstep(1, 4.5, t));
    this.mSpark.color.set("#ffd878").lerp(new THREE.Color("#e2c27a"), sstep(2, 9, t));
    for (let i = 0; i < this.sparks.length; i++) {
      const m = this.sparks[i], d = this.dirs[i], dist = p.size * (0.8 + 0.28 * t) * (0.8 + 0.5 * hsh(i, 4)), len = p.size * (0.6 + 0.8 * hsh(i, 6)) * (1 - sstep(8, 14.5, t));
      m.position.copy(d).multiplyScalar(dist); m.scale.set(p.size * 0.3, Math.max(1e-3, len), p.size * 0.3);
    }
  }
}

// ---------------------------------------------------------------- ShockRing
export class ShockRing {
  readonly mesh: THREE.Mesh; readonly mat: THREE.MeshBasicMaterial;
  constructor(o: { color?: string } = {}) {
    this.mat = new THREE.MeshBasicMaterial({ map: ringTex(), color: o.color ?? "#cdb88a", transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.mat.polygonOffset = true; this.mat.polygonOffsetFactor = -2; this.mat.polygonOffsetUnits = -2;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.mat);
    this.mesh.castShadow = false; this.mesh.receiveShadow = false; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  get visible() { return this.mesh.visible; }
  set visible(v: boolean) { this.mesh.visible = v; }
  /** r: outer radius (m), opacity 0..1; y lifts it off the ground (>= 0.06: never flush with the sand) */
  set(p: { x: number; z: number; y?: number; r: number; opacity: number }) {
    this.mesh.visible = p.opacity > 0.02 && p.r > 0.02;
    this.mesh.position.set(p.x, p.y ?? 0.08, p.z); this.mesh.scale.set(p.r, 1, p.r); this.mat.opacity = Math.min(1, p.opacity);
  }
}

// ---------------------------------------------------------------- Debris
export type DebrisKind = "blob" | "clod" | "crumb" | "chip";
export class Debris {
  readonly mesh: THREE.InstancedMesh; n = 0;
  private col = new THREE.Color();
  constructor(public cap: number, kind: DebrisKind | THREE.BufferGeometry = "blob", o: { color?: string; shadow?: boolean } = {}) {
    const geo = kind instanceof THREE.BufferGeometry ? kind
      : kind === "blob" ? lumpyGeo(2, 0.16, 2.6, 4.2)
      : kind === "clod" ? lumpyGeo(1, 0.3, 3.6, 9.4, 0.8, true)
      : kind === "crumb" ? new THREE.BoxGeometry(1, 0.62, 0.8)
      : lumpyGeo(1, 0.22, 4.4, 2.2, 0.55, true);
    const tex = kind === "blob" ? blobTex() : kind === "crumb" ? null : clodTex();
    this.mesh = new THREE.InstancedMesh(geo, om({ map: tex, color: o.color ?? "#ffffff" }), cap);
    this.mesh.setColorAt(0, this.col.set("#ffffff"));
    this.mesh.castShadow = o.shadow ?? true; this.mesh.receiveShadow = false; this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  get visible() { return this.mesh.visible; }
  set visible(v: boolean) { this.mesh.visible = v; }
  begin() { this.n = 0; }
  /** pose instance #n: position, scale (x, y, z), rotation (x, y, z radians), optional per-instance colour */
  put(x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0, color?: THREE.ColorRepresentation) {
    if (this.n >= this.cap) return;
    _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(sx, sy, sz); _o.updateMatrix();
    this.mesh.setMatrixAt(this.n, _o.matrix);
    this.mesh.setColorAt(this.n, color === undefined ? this.col.set("#ffffff") : this.col.set(color));
    this.n++;
  }
  end() {
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.visible = this.n > 0;
  }
}

// ---------------------------------------------------------------- Splat
const splatGeo = (() => {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (g) return g;
    const base = lumpyGeo(3, 0.06, 2.4, 6.6, 1);
    const p = base.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {   // scalloped puddle edge: radius wobbles with the angle (3 + 5 lobes)
      const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), w = 1 + 0.13 * Math.sin(3 * a + 0.7) + 0.07 * Math.sin(5 * a + 2.1);
      p.setXYZ(i, x * w, Math.max(p.getY(i), -0.15), z * w);
    }
    base.computeVertexNormals(); g = base; return g;
  };
})();
const splatMats = new Map<string, THREE.MeshLambertMaterial>();
export class Splat {
  readonly group = new THREE.Group(); private body: THREE.Mesh; private drips: THREE.Mesh[] = [];
  constructor(o: { color?: string; tex?: "blob" | "clod"; drips?: number } = {}) {
    const key = (o.color ?? "") + (o.tex ?? "blob");
    let mat = splatMats.get(key);
    if (!mat) { mat = om({ map: o.tex === "clod" ? clodTex() : blobTex(), color: o.color ?? "#ffffff" }); splatMats.set(key, mat); }
    this.body = new THREE.Mesh(splatGeo(), mat); this.body.castShadow = false; this.body.receiveShadow = true; this.body.frustumCulled = false;
    this.group.add(this.body);
    const dg = lumpyGeo(1, 0.1, 3, 1.3);
    for (let i = 0; i < (o.drips ?? 0); i++) {
      const m = new THREE.Mesh(dg, mat); m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; this.drips.push(m); this.group.add(m);
    }
    this.group.visible = false;
  }
  get visible() { return this.group.visible; }
  set visible(v: boolean) { this.group.visible = v; }
  /** size = blob diameter (m); k 0..1 squash progress (0 = a ball, 1 = pancake 1.6 x its size); wob = frames since landing
   *  (wobble); y = height of the surface it lies on; lengthen = how far its drips hang (m) */
  set(p: { x: number; z: number; y?: number; size: number; k: number; wob?: number; yaw?: number; drip?: number; ax?: number; az?: number }) {
    this.group.visible = p.size > 0.01;
    const k = c01(p.k), wt = p.wob ?? 99, wv = Math.sin(wt * 0.95) * Math.exp(-wt / 6) * 0.16 * (k > 0.95 ? 1 : 0);
    const R = (p.size * 0.5) * (1 + 0.6 * k + wv), Hh = (p.size * 0.5) * (1 - 0.72 * k - wv * 0.8);
    this.group.position.set(p.x, p.y ?? 0, p.z); this.group.rotation.y = p.yaw ?? 0;
    const ax = p.ax ?? 1, az = p.az ?? 1;
    this.body.scale.set(R * ax, Math.max(Hh, 0.02), R * az); this.body.position.y = 0;
    const dl = p.drip ?? 0;
    for (let i = 0; i < this.drips.length; i++) {
      const m = this.drips[i], a = (i / this.drips.length) * TAU + 0.5, rr = R * 0.93, len = dl * (0.55 + 0.45 * hsh(i, 2)) * k, w = Math.max(0.05, R * 0.1);
      m.visible = dl > 0.02 && k > 0.5;
      m.position.set(Math.cos(a) * rr * ax, -len * 0.5 + 0.02, Math.sin(a) * rr * az); m.scale.set(w, Math.max(0.02, len * 0.5), w);
    }
  }
}

// ---------------------------------------------------------------- ShadowBlob
export class ShadowBlob {
  readonly mesh: THREE.Mesh; readonly mat: THREE.MeshBasicMaterial;
  constructor(o: { color?: string } = {}) {
    this.mat = new THREE.MeshBasicMaterial({ map: shadowTex(), color: o.color ?? "#1a1424", transparent: true, depthWrite: false, opacity: 0 });
    this.mat.polygonOffset = true; this.mat.polygonOffsetFactor = -3; this.mat.polygonOffsetUnits = -3;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.mat);
    this.mesh.castShadow = false; this.mesh.receiveShadow = false; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  get visible() { return this.mesh.visible; }
  set visible(v: boolean) { this.mesh.visible = v; }
  set(p: { x: number; z: number; y?: number; r: number; opacity: number }) {
    this.mesh.visible = p.opacity > 0.02 && p.r > 0.02;
    this.mesh.position.set(p.x, p.y ?? 0.05, p.z); this.mesh.scale.set(p.r, 1, p.r); this.mat.opacity = Math.min(1, p.opacity);
  }
}
