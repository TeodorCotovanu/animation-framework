// Demo scene: a village lane, four characters and one explosion. Everything is built from the engine, no asset files.
// update(f) is a pure function of the frame number, so any frame can be rendered alone.
import * as THREE from "three";
import { Column, Debris, Fireball } from "../engine/blast";
import { CARD_K, blobMaterial, cardShade } from "../engine/cardshade";
import { NOINK } from "../engine/ink";
import { LIGHTS, LOOK } from "../engine/lights";
import { lam } from "../engine/materials";
import { cloudHD, crateHD, ctex, facadeHD, grassHD, laneHD, rep, roofHD } from "../engine/paint";
import { CHAR, TONE, untone } from "../engine/shade";
import { Outfit, Pen, bodyFront, duckCard, fxContact, roosterCard, sheepCard } from "../engine/toon";

export const DEMO_FRAMES = 150;
export const BLAST_AT = 45;
const KEY = "golden";
const TOP = 200, UNIT = 1.75 / 975; // card head-room (design units) and metres per design unit
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;

/** a flat character drawn on canvas; each pose is cached as its own texture */
class Card {
  mesh: THREE.Mesh;
  private mat: THREE.MeshLambertMaterial;
  constructor(root: THREE.Object3D, private name: string, x: number, z: number, scale: number, mirror = false) {
    const geo = new THREE.PlaneGeometry(600 * UNIT, (1000 + TOP) * UNIT).translate(0, (975 - (1000 - TOP) / 2) * UNIT, 0);
    this.mat = cardShade(new THREE.MeshLambertMaterial({ alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.position.set(x, 0, z);
    this.mesh.scale.set(mirror ? -scale : scale, scale, scale);
    this.mesh.layers.set(NOINK);
    this.mesh.renderOrder = 1;
    this.mesh.onBeforeRender = (r) => { const t = r.getRenderTarget(); CARD_K.uPx.value = (t ? t.height : r.domElement.height) / 1920; };
    root.add(this.mesh);
    const contact = ctex("contact", 300, 300, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 300, 300); fxContact(new Pen(g), "#9a8a90"); });
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.3 * scale, 0.7 * scale).rotateX(-Math.PI / 2), blobMaterial(contact));
    blob.position.set(x, 0.03, z); blob.layers.set(NOINK); blob.renderOrder = 0.5;
    root.add(blob);
  }
  pose(key: string, draw: (p: Pen) => void) {
    this.mat.map = ctex(`${this.name}|${key}`, 900, 1800, (g) => { g.scale(1.5, 1.5); g.translate(0, TOP); draw(new Pen(g)); });
  }
}

const MAYOR: Outfit = { jacket: "#3f70bd", pants: "#4a4038", boots: "#3a2a20", hat: "top", cap: "#2b2d3c", moustache: "#3a2a20" };

export class DemoScene {
  root = new THREE.Group();
  private sun = new THREE.DirectionalLight("#fff0d6", LIGHTS[KEY].sunI);
  private sky: THREE.Mesh;
  private column = new Column({ puffs: 18 });
  private fire = new Fireball();
  private debris = new Debris(36, "clod");
  private mayor: Card; private sheep: Card; private duck: Card; private rooster: Card;

  constructor() {
    const R = this.root, L = LIGHTS[KEY];
    this.sky = this.buildSky(); R.add(this.sky);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * 2;
    Object.assign(this.sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 20, far: 400 });
    this.sun.position.set(95, 105, 130); this.sun.target.position.set(0, 0, -8);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight(L.sky, L.ground, L.hemiI));

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), lam("demo_grass", () => ({ map: rep(grassHD(), 100, 100) })));
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(5, 72).rotateX(-Math.PI / 2), lam("demo_lane", () => ({ map: rep(laneHD(), 1, 6), alphaTest: 0.5 })));
    lane.position.set(0, 0.02, -22);
    ground.receiveShadow = lane.receiveShadow = true;
    R.add(ground, lane);

    this.house(-8.2, -8, 6, 4.4, 5, "#f0dcae", "#4d7f8f", "#b5533a", true);
    this.house(-9, -18, 7, 5, 6, "#d98d6a", "#46604a", "#5d6678", false);
    this.house(8.6, -10, 6.4, 4.6, 5.4, "#cfd8e2", "#a8483c", "#a34a36", false);
    this.house(9.6, -21, 7, 5.4, 6, "#ecd28a", "#51688f", "#8c4334", true);
    for (const [x, y, z, r] of [[3.7, 0, -1.6, 0.2], [4.9, 0, -2, -0.15], [4.25, 0.8, -1.8, 0.05]]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.8), lam("demo_crate", () => ({ map: crateHD("TNT") })));
      c.position.set(x, y + 0.4, z); c.rotation.y = r; c.castShadow = c.receiveShadow = true; R.add(c);
    }
    R.add(this.column.group, this.fire.group, this.debris.mesh);

    this.mayor = new Card(R, "mayor", -1.9, 0.6, 1.25);
    this.sheep = new Card(R, "sheep", 0.75, 0.9, 1.05);
    this.duck = new Card(R, "duck", -3.7, 1.5, 0.72);
    this.rooster = new Card(R, "rooster", 2.5, 1.7, 0.72, true);
  }

  private buildSky() {
    const { c, e } = LOOK[KEY].sky, u: Record<string, THREE.IUniform> = {};
    c.forEach((h, i) => { u["c" + i] = { value: untone(h, new THREE.Color()) }; });
    u.e = { value: new THREE.Vector4(...(e.slice(1).map(THREE.MathUtils.degToRad) as [number, number, number, number])) };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float a = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, a)); c = mix(c, c2, smoothstep(e.x, e.y, a));
          c = mix(c, c3, smoothstep(e.y, e.z, a)); c = mix(c, c4, smoothstep(e.z, e.w, a)); gl_FragColor = vec4(c, 1.0); }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
    sky.renderOrder = -1; sky.frustumCulled = false; sky.layers.set(NOINK);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 130), new THREE.MeshBasicMaterial({ map: cloudHD(i % 4, LOOK[KEY].cloud), transparent: true, depthWrite: false, fog: false, color: "#dddddd" }));
      m.position.set(-420 + i * 165, 105 + 55 * ((i * 7) % 3), -640); m.layers.set(NOINK); sky.add(m);
    }
    return sky;
  }

  private house(x: number, z: number, w: number, h: number, d: number, wall: string, shutter: string, roof: string, timber: boolean) {
    const g = new THREE.Group(), side = lam("side" + wall, () => ({ color: wall }));
    const front = lam(`front${x}|${z}`, () => ({ map: facadeHD(`demo${x}|${z}`, w, h, { wall, shutter, door: true, timber }) }));
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), [side, side, side, side, front, side]);
    const rise = 2.3, half = d / 2 + 0.45, slope = Math.hypot(rise, half);
    const tile = lam("roof" + roof, () => ({ map: rep(roofHD(roof), w / 4, slope / 4) }));
    for (const s of [1, -1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.16, slope), tile);
      p.position.set(0, h + rise / 2, (s * half) / 2); p.rotation.x = s * Math.atan2(rise, half); g.add(p);
    }
    const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise - 0.15)]);
    g.add(body, new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: w - 0.1, bevelEnabled: false }).translate(0, h, -(w - 0.1) / 2).rotateY(Math.PI / 2), side));
    g.position.set(x, 0, z); g.rotation.y = x < 0 ? 0.42 : -0.42;
    g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    this.root.add(g);
  }

  update(f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const L = LIGHTS[KEY], K = LOOK[KEY], t = f - BLAST_AT, hit = t >= 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad; CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    scene.fog = new THREE.Fog(untone(L.fog, new THREE.Color()), L.fogNear * 1.4, L.fogFar * 1.2);

    // a slow push-in, plus a kick that decays after the blast
    const kick = hit ? 0.09 * Math.exp(-t / 7) : 0, u = f / DEMO_FRAMES;
    cam.position.set(0.5 - 0.5 * u + kick * Math.sin(t * 2.3), 1.9 + kick * Math.cos(t * 2.9), 9.6 - 1.1 * u);
    cam.lookAt(0, 1.95, -4); cam.fov = 36; cam.near = 0.2; cam.far = 1500;
    cam.layers.enable(NOINK); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    this.sky.position.copy(cam.position);

    const height = hit ? 15 * easeOut(t / 24) : 0;
    this.column.set({ x: 0.6, z: -34, height, width: 5.5, age: Math.max(0, t), thin: clamp01((t - 60) / 60), drift: [1.8 * u, 0], skirt: hit ? 7 * easeOut(t / 20) : 0, skirtSize: 1.5 });
    this.fire.visible = hit && t < 5;
    if (hit && t < 5) this.fire.set({ x: 0.6, y: 2.5, z: -32, t, size: 4 });
    this.debris.begin();
    if (hit) for (let i = 0; i < 36; i++) {
      const a = i * 2.4, s = t / 30, y = 1 + (13 + (i % 7)) * s - 9.8 * s * s, r = (2 + (i % 5)) * s;
      if (y > 0) this.debris.put(0.6 + Math.cos(a) * r * 1.6, y, -33 + Math.sin(a) * r, 0.28 + 0.05 * (i % 4), 0.3, 0.28, a + s * 5, a, s * 3);
    }
    this.debris.end();

    const step = Math.floor(f / 4), blink = f % 40 < 3 ? 1 : 0, scared = hit && t > 3;
    this.mayor.pose(`${scared}|${blink}`, (p) => bodyFront(p, MAYOR, { mode: "stand", seed: 3, expr: scared ? "shock" : "grin", blink, look: scared ? 0.7 : 0, crouch: scared ? 0.25 : 0 }));
    this.sheep.pose(`${scared}|${blink}`, (p) => sheepCard(p, { expr: scared ? "shock" : "neutral", blink, look: scared ? -0.6 : 0.5, grass: !scared }));
    this.duck.pose(`${scared}|${scared ? step % 2 : 0}`, (p) => duckCard(p, { expr: scared ? "shock" : "neutral", beak: scared ? 0.9 : 0, wing: scared ? 40 + 30 * (step % 2) : 0 }));
    this.rooster.pose(`${scared}|${scared ? step % 2 : 0}`, (p) => roosterCard(p, { expr: scared ? "shock" : "neutral", beak: scared ? 1 : 0, wing: scared ? 45 + 25 * (step % 2) : 0, puff: scared ? 1 : 0 }));
  }
}
