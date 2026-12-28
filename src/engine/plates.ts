// Painted background plates (D-111): AI-painted images (stories/<slug>/PLATES.md: prompt, model, date, licence) shown as
// unlit planes far behind a set, so empty skies, voids and murky back walls get depth and detail while the code keeps
// the characters, props and cameras. Plates are on the NOINK layer (they carry their own ink) and never cast/receive shadows.
// inputProps {plates: false} renders without them.
import * as THREE from "three";
import { getInputProps, staticFile } from "remotion";
import { NOINK } from "./ink";

export const platesOn = () => (getInputProps() as { plates?: boolean }).plates !== false;

/** load plates by name from public/<dir>/<name>.png; 30 s per try, 3 tries; a missing file resolves to no plate */
export const loadPlates = async (dir: string, names: string[]): Promise<Record<string, THREE.Texture>> => {
  if (!platesOn()) return {};
  const loader = new THREE.TextureLoader();
  const once = (url: string) => new Promise<THREE.Texture>((res, rej) => {
    const t = setTimeout(() => rej(new Error(`timeout ${url}`)), 30000);
    loader.loadAsync(url).then((x) => { clearTimeout(t); res(x); }, (e) => { clearTimeout(t); rej(e); });
  });
  const out: Record<string, THREE.Texture> = {};
  for (const n of names) {
    for (let i = 0; ; i++) {
      try {
        const tex = await once(staticFile(`${dir}/${n}.png`));
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        out[n] = tex; break;
      } catch (e) {
        if (!String(e).includes("timeout")) break;
        if (i === 2) throw new Error(`plate ${n} timed out 3x`);
      }
    }
  }
  return out;
};

/** an unlit plate `w` metres wide (height from the image aspect), bottom edge at `bottom`, centred on x/z, facing yaw
 *  (0 = faces -z, i.e. a lens on the -z side looking +z sees it) */
export const plateMesh = (tex: THREE.Texture, name: string, w: number, x: number, bottom: number, z: number, yaw = 0, tint = "#ffffff") => {
  const img = tex.image as { width: number; height: number };
  const h = (w * img.height) / img.width;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: tint, fog: false, depthWrite: true }));
  m.name = `plate:${name}`;
  m.position.set(x, bottom + h / 2, z);
  m.rotation.y = Math.PI + yaw;           // PlaneGeometry faces +z; turn it to face the lens on the -z side
  m.layers.set(NOINK);
  m.castShadow = false; m.receiveShadow = false;
  return m;
};
