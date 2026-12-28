// Regression test for the z-fight guard (engine/coplanar.ts, D-141): node tools/test_coplanar.mjs
// Case = short #5's cathedral: a facade quad and a tower box whose front face sits flush in the same plane.
import { build } from "esbuild";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
fs.mkdirSync("out", { recursive: true });
const tmp = path.resolve(`out/.test_coplanar_${process.pid}.mjs`);
await build({ stdin: { contents: `export * from "./src/engine/coplanar"; export * as THREE from "three";`, resolveDir: process.cwd(), loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile: tmp, logLevel: "error" });
const { coplanarPairs, THREE } = await import(pathToFileURL(tmp).href);
fs.rmSync(tmp);
const scene = (towerFront) => {
  const g = new THREE.Group();
  const facade = new THREE.Mesh(new THREE.PlaneGeometry(62, 14).translate(0, 7, 18), new THREE.MeshLambertMaterial({ name: "facade" })); facade.name = "facade";
  const tower = new THREE.Mesh(new THREE.BoxGeometry(7, 27, 7 + (towerFront - 18)).translate(26.5, 13.5, 18 - 3.5 + (towerFront - 18) / 2), new THREE.MeshLambertMaterial({ name: "tower" })); tower.name = "tower";
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(10, 5).translate(0, 7, 18), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); // blended: must be ignored
  g.add(facade, tower, glass); return g;
};
let bad = 0;
const flush = coplanarPairs(scene(18));
if (flush.length !== 1 || !/facade/.test(flush[0].a + flush[0].b) || !/tower/.test(flush[0].a + flush[0].b)) { console.log("FAIL flush tower not caught:", flush); bad++; } else console.log("ok   flush tower caught:", flush[0].a, "vs", flush[0].b, flush[0].area, "m2");
const fixed = coplanarPairs(scene(18.6));
if (fixed.length) { console.log("FAIL fixed tower still flagged:", fixed); bad++; } else console.log("ok   tower 0.6 m proud: clean");
process.exit(bad ? 1 : 0);
