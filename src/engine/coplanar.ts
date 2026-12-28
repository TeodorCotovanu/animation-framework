// Z-fight guard . Short #5's cathedral towers had their
// front faces flush with the facade (both at z = D/2): two different surfaces in one plane flicker ("twitching") as the
// camera moves, worst far from the lens where depth precision is coarse (~5 mm at 130 m with near 0.2).
// coplanarPairs(root) finds triangles of DIFFERENT meshes that lie in the same plane (normal within ~0.6 deg, offset within
// 3 mm), face the same way (or either is DoubleSide) and overlap by > minArea m². Blended no-depth-write materials (glass,
// rings) and single-quad cut-out cards (characters, fx, contact shadows) are skipped. InstancedMesh is skipped. Pure geometry: no pixels, runs once per scene.
import * as THREE from "three";

export type Coplanar = { a: string; b: string; at: [number, number, number]; area: number };
type T = { m: number; x0: number; y0: number; x1: number; y1: number; c: THREE.Vector3 };

const label = (o: THREE.Mesh) => {
  const m = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.MeshBasicMaterial;
  return (o.name || "mesh") + "[" + (m?.name || (m?.map ? "tex:" + (m.map.name || m.map.uuid.slice(0, 6)) : "#" + (m?.color?.getHexString() ?? "?"))) + "]";
};

export function coplanarPairs(root: THREE.Object3D, minArea = 0.02, maxTris = 400000): Coplanar[] {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, T[]>();
  const meshes: THREE.Mesh[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
  let total = 0;
  root.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || !mesh.geometry?.attributes?.position) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
    if (!mat || !mat.depthWrite || !mat.depthTest || mat.polygonOffset) return;   // overlays that write no depth (glass, blob shadows) and offset decals never fight
    const g = mesh.geometry, pos = g.attributes.position as THREE.BufferAttribute, idx = g.index;
    const triCount = idx ? idx.count / 3 : pos.count / 3;
    if (triCount <= 2 && (mat.transparent || mat.alphaTest > 0)) return;   // character/fx cards and contact shadows: moving cut-outs, not set surfaces
    if (total + triCount > maxTris) return;
    total += triCount;
    const mi = meshes.push(mesh) - 1, both = mat.side === THREE.DoubleSide;
    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(3 * t) : 3 * t, i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1, i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
      n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
      const area2 = n.length(); if (area2 < 2 * minArea) continue;   // tiny triangles cannot overlap by minArea
      n.divideScalar(area2);
      for (const s of both ? [1, -1] : [1]) {
        const nx = n.x * s, ny = n.y * s, nz = n.z * s, d = (a.x * nx + a.y * ny + a.z * nz);
        const key = `${Math.round(nx * 100)},${Math.round(ny * 100)},${Math.round(nz * 100)},${Math.round(d / 0.003)}`;
        u.crossVectors(n, Math.abs(n.y) < 0.9 ? Y : X).normalize(); w.crossVectors(n, u);
        const px = [a.dot(u), b.dot(u), c.dot(u)], py = [a.dot(w), b.dot(w), c.dot(w)];
        const tri: T = { m: mi, x0: Math.min(...px), x1: Math.max(...px), y0: Math.min(...py), y1: Math.max(...py), c: a.clone().add(b).add(c).divideScalar(3) };
        let L = buckets.get(key); if (!L) buckets.set(key, (L = [])); L.push(tri);
      }
    }
  });
  const seen = new Map<string, Coplanar>();
  for (const L of buckets.values()) {
    if (L.length < 2) continue;
    const ms = new Set(L.map((t) => t.m)); if (ms.size < 2) continue;
    L.sort((p, q) => p.x0 - q.x0);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j].x0 < L[i].x1; j++) {
      const p = L[i], q = L[j]; if (p.m === q.m) continue;
      const ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
      if (ox <= 0 || oy <= 0 || ox * oy < minArea) continue;
      const k = p.m < q.m ? `${p.m}|${q.m}` : `${q.m}|${p.m}`;
      const prev = seen.get(k), area = +(ox * oy).toFixed(2);
      if (!prev || area > prev.area) {
        const at = p.c.clone().add(q.c).multiplyScalar(0.5);
        seen.set(k, { a: label(meshes[p.m]), b: label(meshes[q.m]), at: [+at.x.toFixed(1), +at.y.toFixed(1), +at.z.toFixed(1)], area });
      }
    }
  }
  return [...seen.values()].sort((p, q) => q.area - p.area);
}
