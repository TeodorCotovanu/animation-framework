// Colour keys (bible L1-L19). One preset per key; world.ts blends two of them when story.ts lightAt() says so (night
// falls on "You see" over 10 f; never a 1-frame switch). The sun is CAMERA-RELATIVE and frozen per shot (world.ts):
// az = degrees from the shot camera's forward axis (0 = straight ahead = backlight, +90 = screen right, 180 = behind
// the camera), el = elevation. lit/shade/lift are LINEAR RGB multipliers for shade.ts (may exceed 1).
// At night the "sun" is the moon; in the lamp key it is the desk lamp.
import * as THREE from "three";
import type { Light } from "./types";
type C3 = [number, number, number];
export type LightPreset = {
  az: number; el: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number;      // world two-tone (shade.ts)
  charTint: C3; charShade: number; charGrad: number; bodyGrad: number; sideTint: C3; // character cards (cast.ts)
  blob: C3; actorShadow: boolean;                                                    // contact blobs / card shadows
  fog: string; fogNear: number; fogFar: number;
  sunDisc: string; discDeg: number; haloDeg: number; haloK: number;                  // visible sun / moon (discDeg 0 = none)
  stars: number;                                                                     // 0..1
  sunCol: string; sunI: number; sky: string; ground: string; hemiI: number;         // three lights (unpatched mats only)
  bias: number; normalBias: number;
};
const DAY: LightPreset = {
  az: 75, el: 48,
  lit: [1.58, 1.5, 1.33], shade: [0.3, 0.29, 0.36], lift: [0.05, 0.06, 0.11], lambert: 0.35, sideK: 0.84, term: 0.2,
  charTint: [1.0, 0.94, 0.92], charShade: 0.86, charGrad: 0.07, bodyGrad: 0.2, sideTint: [0.92, 0.90, 0.96],
  blob: [0.62, 0.58, 0.58], actorShadow: false,
  fog: "#b8d0ec", fogNear: 25, fogFar: 300, sunDisc: "#000000", discDeg: 0, haloDeg: 0, haloK: 0, stars: 0,
  sunCol: "#fff3e0", sunI: 2.8, sky: "#dcecff", ground: "#b49a78", hemiI: 0.55,
  bias: -0.00025, normalBias: 0.015,
};
export const LIGHTS: Record<Light, LightPreset> = {
  // low-ish warm sun, long soft shadows (shots 1-7)
  morning: {
    ...DAY, az: 62, el: 30,
    lit: [1.66, 1.46, 1.16], shade: [0.3, 0.3, 0.42], lift: [0.05, 0.06, 0.12],
    charTint: [1.0, 0.93, 0.86], fog: "#cfdcea", fogNear: 30, fogFar: 320,
    sunCol: "#ffe9c8",
  },
  day: DAY,
  // backlit low sun, peach horizon, violet-blue shadows, never brown (shots 14-16, 24)
  golden: {
    az: 6, el: 7,
    lit: [1.5, 0.68, 0.24], shade: [0.25, 0.14, 0.18], lift: [0.07, 0.03, 0.05], lambert: 0.35, sideK: 0.82, term: 0.07,
    charTint: [1.0, 0.78, 0.56], charShade: 0.88, charGrad: 0.1, bodyGrad: 0.25, sideTint: [0.85, 0.80, 0.95],
    blob: [0.75, 0.74, 0.9], actorShadow: true,
    fog: "#efb489", fogNear: 50, fogFar: 380, sunDisc: "#ffcf9e", discDeg: 1.7, haloDeg: 24, haloK: 1.3, stars: 0,
    sunCol: "#ffab5e", sunI: 5.5, sky: "#d8b0b8", ground: "#8a6a60", hemiI: 0.5,
    bias: -0.0006, normalBias: 0.03,
  },
  // deep blue night, moon key from behind-left, luma p50 ~0.19; warm practical lights come from emissive props (shots 17-21)
  night: {
    az: -40, el: 34,
    lit: [0.5, 0.62, 1.05], shade: [0.07, 0.1, 0.24], lift: [0.015, 0.025, 0.07], lambert: 0.35, sideK: 0.84, term: 0.12,
    charTint: [0.62, 0.7, 1.0], charShade: 0.8, charGrad: 0.1, bodyGrad: 0.25, sideTint: [0.7, 0.76, 1.0],
    blob: [0.7, 0.72, 0.88], actorShadow: true,
    fog: "#1c2c66", fogNear: 30, fogFar: 260, sunDisc: "#dfe8ff", discDeg: 2.4, haloDeg: 14, haloK: 0.7, stars: 1,
    sunCol: "#9fb8ff", sunI: 1.4, sky: "#3a4c9a", ground: "#1a1f3c", hemiI: 0.4,
    bias: -0.0004, normalBias: 0.02,
  },
  // pink-gold horizon, cool blue water, mist over the river (shot 22)
  dawn: {
    az: 24, el: 10,
    lit: [1.42, 1.02, 0.84], shade: [0.26, 0.27, 0.44], lift: [0.05, 0.06, 0.14], lambert: 0.35, sideK: 0.83, term: 0.12,
    charTint: [1.0, 0.86, 0.8], charShade: 0.86, charGrad: 0.09, bodyGrad: 0.22, sideTint: [0.88, 0.86, 0.98],
    blob: [0.7, 0.7, 0.86], actorShadow: true,
    fog: "#efc6c2", fogNear: 35, fogFar: 330, sunDisc: "#ffd9b0", discDeg: 1.6, haloDeg: 20, haloK: 1.0, stars: 0,
    sunCol: "#ffc890", sunI: 3.6, sky: "#e8c8d8", ground: "#7c7890", hemiI: 0.5,
    bias: -0.0006, normalBias: 0.03,
  },
  // dark warm interior, one desk lamp pool (shot 23)
  lamp: {
    az: -55, el: 52,
    lit: [1.6, 1.12, 0.62], shade: [0.42, 0.31, 0.3], lift: [0.1, 0.07, 0.07], lambert: 0.35, sideK: 0.82, term: 0.1, // final2: under set luma 0.16 (murky purple 9 s): shade 0.24 -> 0.42
    charTint: [1.0, 0.82, 0.6], charShade: 0.8, charGrad: 0.1, bodyGrad: 0.25, sideTint: [0.8, 0.7, 0.8],
    blob: [0.7, 0.62, 0.7], actorShadow: true,
    fog: "#4a3028", fogNear: 14, fogFar: 70, sunDisc: "#000000", discDeg: 0, haloDeg: 0, haloK: 0, stars: 0,
    sunCol: "#ffb060", sunI: 3.0, sky: "#4a3038", ground: "#20141c", hemiI: 0.3,
    bias: -0.0004, normalBias: 0.02,
  },
};

/** world-only look per key (sky stops by elevation in degrees, river colours, cloud palette). All colours are
 *  ON-SCREEN targets under the PBR-Neutral tone map; world.ts pre-inverts the tone map (shade.ts untone). */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                         // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  water: { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: C3 };
  bounce: C3;                                                 // shade.ts uBounce
  sat: number;                                                // shade.ts uSat: world albedo saturation (1 = as painted)
  cloud: { lit: string; mid: string; shade: string }; cloudK: number; // cloud brightness multiplier
};
const LOOK_DAY: WorldLook = {
  sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
  water: { near: "#22a7b6", mid: "#167fb2", far: "#1a5596", crest: "#7ddfe8", trough: "#0e4a80", glint: "#ffffff", shade: [0.5, 0.56, 0.72] },
  cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" }, cloudK: 1.1,
  bounce: [0, 0, 0],
  sat: 0.97,
};
export const LOOK: Record<Light, WorldLook> = {
  morning: { ...LOOK_DAY, sky: { c: ["#d2deea", "#b4cdea", "#7fabe2", "#588fd9", "#3a76cc"], e: [0, 3, 8, 16, 40] }, cloud: { lit: "#fff6e6", mid: "#e9e4ee", shade: "#c6c9e6" }, sat: 0.98 },
  day: LOOK_DAY,
  golden: {
    sky: { c: ["#ffc47c", "#f7ae78", "#e8967c", "#c4848e", "#8a6f8a"], e: [0, 4, 10, 20, 40] },
    water: { near: "#1e3a6e", mid: "#355f96", far: "#d4a48e", crest: "#d9a088", trough: "#16294f", glint: "#ffe2b0", shade: [0.42, 0.46, 0.72] },
    cloud: { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" }, cloudK: 1.1,
    bounce: [0.04, 0.02, 0.0],
    sat: 0.98,
  },
  night: {
    sky: { c: ["#2a3f86", "#22367a", "#18296a", "#101c56", "#0a1240"], e: [0, 4, 10, 22, 45] },
    water: { near: "#0f1e52", mid: "#162a66", far: "#2a3f86", crest: "#5f7ad0", trough: "#0a143c", glint: "#cfdcff", shade: [0.5, 0.56, 0.8] },
    cloud: { lit: "#5a6cb4", mid: "#3c4c92", shade: "#263470" }, cloudK: 0.9,
    bounce: [0, 0, 0],
    sat: 0.95,
  },
  dawn: {
    sky: { c: ["#ffcfa4", "#f6b6aa", "#c9a8cc", "#8f9bd8", "#5676c4"], e: [0, 4, 10, 22, 42] },
    water: { near: "#2b5c9c", mid: "#4b7cba", far: "#e2b4b0", crest: "#f3c8b8", trough: "#1e3f78", glint: "#ffe9c8", shade: [0.5, 0.54, 0.76] },
    cloud: { lit: "#ffd9c0", mid: "#eeb0b0", shade: "#a99ad0" }, cloudK: 1.05,
    bounce: [0.03, 0.015, 0.0],
    sat: 0.97,
  },
  lamp: {
    sky: { c: ["#1c1218", "#1c1218", "#181016", "#140d14", "#100a10"], e: [0, 4, 10, 22, 45] },
    water: { near: "#0f1e52", mid: "#162a66", far: "#2a3f86", crest: "#5f7ad0", trough: "#0a143c", glint: "#cfdcff", shade: [0.5, 0.56, 0.8] },
    cloud: { lit: "#1c1218", mid: "#1c1218", shade: "#1c1218" }, cloudK: 0,
    bounce: [0.05, 0.03, 0.01],
    sat: 0.95,
  },
};

// ---------------- blending two keys ----------------
const mixN = (a: number, b: number, k: number) => a + (b - a) * k;
const mixC3 = (a: C3, b: C3, k: number): C3 => [mixN(a[0], b[0], k), mixN(a[1], b[1], k), mixN(a[2], b[2], k)];
const ca = new THREE.Color(), cb = new THREE.Color();
const mixHex = (a: string, b: string, k: number) => "#" + ca.set(a).lerp(cb.set(b), k).getHexString();
/** a blended preset (k = 0 -> a, 1 -> b); the sun direction is blended by world.ts */
export const mixLight = (a: LightPreset, b: LightPreset, k: number): LightPreset => {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const o = { ...a } as Record<string, unknown>;
  for (const key of Object.keys(a) as (keyof LightPreset)[]) {
    const x = a[key], y = b[key];
    if (typeof x === "number") o[key] = mixN(x, y as number, k);
    else if (typeof x === "string") o[key] = mixHex(x, y as string, k);
    else if (Array.isArray(x)) o[key] = mixC3(x as C3, y as C3, k);
    else o[key] = k < 0.5 ? x : y;
  }
  return o as unknown as LightPreset;
};
export const mixLook = (a: WorldLook, b: WorldLook, k: number): WorldLook => {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const hexes = <T extends Record<string, unknown>>(x: T, y: T): T => Object.fromEntries(Object.keys(x).map((n) =>
    [n, typeof x[n] === "string" ? mixHex(x[n] as string, y[n] as string, k) : Array.isArray(x[n]) ? mixC3(x[n] as C3, y[n] as C3, k) : x[n]])) as T;
  return {
    sky: { c: a.sky.c.map((h, i) => mixHex(h, b.sky.c[i], k)), e: a.sky.e.map((v, i) => mixN(v, b.sky.e[i], k)) },
    water: hexes(a.water, b.water), cloud: hexes(a.cloud, b.cloud), cloudK: mixN(a.cloudK, b.cloudK, k),
    bounce: mixC3(a.bounce, b.bounce, k), sat: mixN(a.sat, b.sat, k),
  };
};
