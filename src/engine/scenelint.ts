// Scene lint (D-109): geometric checks run inside the real three.js scene of a frame, no pixels needed.
// Enabled by inputProps {qa: true}; each frame console.logs one "QA {json}" line that scripts/scene_lint.mjs collects.
//   occ  : share of 5 rays (centre + 4 at 0.7 r) from the lens to a subject that hit something nearer than the subject
//          (subjects with `r`, i.e. heads/cards, or `occ: true`); `hit` = the first blocker's name chain
//   near : a small non-subject object (radius 0.05-1.2 m, < 4 m from the lens) whose projected box covers > 40 % of the frame width
//          (the "giant blurred head" of a glide or a dissolve)
//   back : the subject is lit from behind as seen by the lens (dot(view dir, dir to sun) > 0.25): a shaded facade/face
import * as THREE from "three";
import type { V3 } from "./types";
import { coplanarPairs, Coplanar } from "./coplanar";

// zf   : z-fight: two different surfaces flush in one plane and overlapping (engine/coplanar.ts, D-141), listed when the
//        lens sees the spot (in frame, < 300 m). Computed once per scene root.
const ZF = new WeakMap<THREE.Object3D, Coplanar[]>();

export type LintSubject = { shot: string; name: string; p: (f: number) => V3; r?: number; from?: number; to?: number; occ?: boolean; say?: string };

const rc = new THREE.Raycaster();
const v = new THREE.Vector3(), d = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3(), tmp = new THREE.Vector3();
const sph = new THREE.Sphere();

const nameOf = (o: THREE.Object3D | null) => {
  if (!o) return "?";
  const parts: string[] = [];
  for (let x: THREE.Object3D | null = o; x && parts.length < 3; x = x.parent) if (x.name) parts.push(x.name);
  const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | THREE.MeshBasicMaterial[] | undefined;
  const m0 = Array.isArray(m) ? m[0] : m;
  const mat = m0 ? (m0.name || (m0.map ? "tex" : m0.color ? "#" + m0.color.getHexString() : m0.type)) : "";
  const at = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  return `${parts.join("<") || o.type}[${mat}](${at.x.toFixed(1)},${at.y.toFixed(1)},${at.z.toFixed(1)})`;
};

const meshes = (root: THREE.Object3D) => {
  const out: THREE.Object3D[] = [];
  root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh || (o as THREE.InstancedMesh).isInstancedMesh) out.push(o); });
  return out;
};

const sunDir = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && (o as THREE.DirectionalLight).isDirectionalLight && o.castShadow) s = o as THREE.DirectionalLight; });
  if (!s) return null;
  const l = s as THREE.DirectionalLight;
  l.updateMatrixWorld(); l.target.updateMatrixWorld();
  return new THREE.Vector3().setFromMatrixPosition(l.matrixWorld).sub(tmp.setFromMatrixPosition(l.target.matrixWorld)).normalize();
};

export function sceneLint(root: THREE.Object3D, cam: THREE.PerspectiveCamera, f: number, shot: string, subjects: LintSubject[]) {
  root.updateMatrixWorld(true); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const all = meshes(root);
  const sun = sunDir(root);
  rt.setFromMatrixColumn(cam.matrixWorld, 0).normalize(); up.setFromMatrixColumn(cam.matrixWorld, 1).normalize();
  const tanH = Math.tan((cam.fov * Math.PI) / 360), aspect = cam.aspect;
  const subs = subjects.filter((s) => s.shot === shot && (s.from ?? -1e9) <= f && f < (s.to ?? 1e9)).map((s) => {
    const p = new THREE.Vector3(...s.p(f));
    const dist = p.distanceTo(cam.position);
    v.copy(p).project(cam);
    const inFrame = v.z < 1 && Math.abs(v.x) <= 0.92 && Math.abs(v.y) <= 0.92;
    const row: Record<string, unknown> = { name: s.name, x: +v.x.toFixed(2), y: +v.y.toFixed(2), in: inFrame, dist: +dist.toFixed(1) };
    if (s.r) row.w = +((100 * s.r) / (dist * tanH * aspect)).toFixed(0);
    if (s.say) row.say = s.say;
    if ((s.r || s.occ) && inFrame) {
      const r = s.r ?? 0.3;
      let blocked = 0, first = "";
      for (const [a, b] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) {
        const tgt = tmp.copy(p).addScaledVector(rt, a * r).addScaledVector(up, b * r);
        d.copy(tgt).sub(cam.position); const len = d.length(); d.normalize();
        rc.set(cam.position, d); rc.near = 0.05; rc.far = Math.max(0.1, len - Math.max(0.35, r * 1.2));
        const h = rc.intersectObjects(all, false)[0];
        if (h) { blocked++; if (!first) first = `${nameOf(h.object)}@${h.distance.toFixed(1)}m`; }
      }
      row.occ = blocked / 5; if (first) row.hit = first;
    }
    if (sun && inFrame) { const back = d.copy(p).sub(cam.position).normalize().dot(sun); if (back > 0.25) row.back = +back.toFixed(2); }
    return row;
  });
  // near: a small object that is NOT one of this shot's subjects (> 1.5 m from every active subject point), < 4 m from
  // the lens, whose projected box covers > 40 % of the frame width (clipped to the frame): the stray foreground thing
  const subPts = subjects.filter((s) => s.shot === shot && (s.from ?? -1e9) <= f && f < (s.to ?? 1e9)).map((s) => new THREE.Vector3(...s.p(f)));
  const near: string[] = [];
  for (const o of all) {
    const g = (o as THREE.Mesh).geometry; if (!g) continue;
    if (!g.boundingSphere) g.computeBoundingSphere();
    sph.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld);
    if (sph.radius > 1.2 || sph.radius < 0.05) continue;           // heads, lamps, cards, small props (not walls/floors)
    const dist = sph.center.distanceTo(cam.position);
    if (dist > 4 || dist < 0.01) continue;
    if (subPts.some((q) => q.distanceTo(sph.center) < 1.5)) continue;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox!; let x0 = 1, x1 = -1, front = true;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld).project(cam);
      if (v.z >= 1) { front = false; break; }
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
    }
    if (!front) continue;
    const wPct = (100 * (Math.min(1, x1) - Math.max(-1, x0))) / 2;
    if (wPct > 40) near.push(`${nameOf(o)} ${wPct.toFixed(0)}%W@${dist.toFixed(1)}m`);
  }
  let zAll = ZF.get(root); if (!zAll) { zAll = coplanarPairs(root); ZF.set(root, zAll); }
  const zf: string[] = [];
  for (const z of zAll) {
    v.set(...z.at); const dist = v.distanceTo(cam.position); v.project(cam);
    if (v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && dist < 300) zf.push(`${z.a} vs ${z.b} ${z.area} m2 @(${z.at.join(",")}) ${dist.toFixed(0)}m`);
  }
  console.log("QA " + JSON.stringify({ f, shot, subs, near: near.slice(0, 4), zf: zf.slice(0, 6) }));
}
