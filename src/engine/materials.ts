// Shared materials (D-109, from chicago build.ts): two-tone Lambert cache `lam`, point-light chunk `withPoints`.
import * as THREE from "three";
import { twoTone } from "./shade";

// ---------------- point lights on two-tone materials (SETS pass) ----------------
// shade.ts' two-tone overwrites the whole direct term, so three's PointLights (radio-tent lamp, the night house's
// window, the archive desk lamp) would light nothing. This adds their warm pool on top of the two-tone result
// (inverse-square with three's cutoff window, soft wrap), on every material made by lam() / toLambert().
const PL_CHUNK = `
#if NUM_POINT_LIGHTS > 0
{
  vec3 plSum = vec3( 0.0 );
  for ( int pi = 0; pi < NUM_POINT_LIGHTS; pi ++ ) {
    vec3 lv = pointLights[ pi ].position - geometryPosition;
    float ld = max( length( lv ), 1e-3 );
    float att = getDistanceAttenuation( ld, pointLights[ pi ].distance, pointLights[ pi ].decay );
    plSum += pointLights[ pi ].color * att * ( 0.3 + 0.7 * max( dot( geometryNormal, lv / ld ), 0.0 ) );
  }
  reflectedLight.directDiffuse += diffuseColor.rgb * plSum;
}
#endif
#include <aomap_fragment>`;
export const withPoints = <T extends THREE.Material>(m: T): T => {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <aomap_fragment>", PL_CHUNK); };
  m.customProgramCacheKey = () => key + "_pl";
  return m;
};

// ---------------- materials (shared, cached) ----------------
const mats = new Map<string, THREE.Material>();
/** materials whose Strands are built as real interlocking chain links (MAT pass) instead of a textured box tube */
export const CHAIN_MATS = new WeakSet<THREE.Material>();
export const lam = (key: string, make: () => THREE.MeshLambertMaterialParameters, liftK = 1) => {
  let m = mats.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    if (key === "chainHD") {
      // MAT pass: the chain material (world.ts) becomes slate blue-grey iron with a soft painted-metal highlight;
      // its Strands switch to link geometry, so links read in close-ups (bank f1780, overhead f1650)
      const c = twoTone(new THREE.MeshPhongMaterial({ color: "#7a8490", specular: "#6c727b", shininess: 30 }));
      CHAIN_MATS.add(c);
      m = withPoints(c) as unknown as THREE.MeshLambertMaterial;
    } else m = withPoints(twoTone(new THREE.MeshLambertMaterial(make()), liftK));
    mats.set(key, m);
  }
  return m;
};
