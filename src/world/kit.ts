import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Small seeded random generator, so the town looks the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type V3 = [number, number, number];
interface Opts {
  rot?: V3;
  scale?: V3 | number;
  /** how much the brightness changes from one triangle to the next (the low-poly look) */
  vary?: number;
}

/**
 * Collects many small shapes and merges them into one mesh with a color per triangle.
 * The whole town is then a handful of draw calls.
 */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4();
  private rand: () => number;

  constructor(seed = 1) {
    this.rand = seeded(seed);
  }

  /** Run `fn` with everything it adds moved and turned by the given transform. */
  at(x: number, y: number, z: number, rotY: number, fn: () => void) {
    const saved = this.m.clone();
    this.m.multiply(new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z));
    fn();
    this.m.copy(saved);
  }

  add(geo: THREE.BufferGeometry, color: string, pos: V3 = [0, 0, 0], o: Opts = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const name of Object.keys(g.attributes)) if (name !== "position") g.deleteAttribute(name);
    const s = o.scale ?? 1;
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))),
      typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
    );
    g.applyMatrix4(local.premultiply(this.m));
    g.computeVertexNormals();
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    const base = new THREE.Color(color);
    const c = new THREE.Color();
    const vary = o.vary ?? 0.05;
    for (let i = 0; i < n; i += 3) {
      c.copy(base).multiplyScalar(1 + (this.rand() - 0.5) * 2 * vary);
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, color: string, pos: V3, o?: Opts) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, pos, { vary: 0.02, ...o });
  }
  cyl(top: number, bottom: number, h: number, sides: number, color: string, pos: V3, o?: Opts) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, pos, o);
  }
  ball(r: number, color: string, pos: V3, o?: Opts & { detail?: number }) {
    return this.add(new THREE.IcosahedronGeometry(r, o?.detail ?? 1), color, pos, { vary: 0.07, ...o });
  }

  build(material: THREE.Material, shadows = true) {
    const mesh = new THREE.Mesh(this.parts.length ? mergeGeometries(this.parts) : new THREE.BufferGeometry(), material);
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    return mesh;
  }
}

export const solid = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });

export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function plank(shape: THREE.Shape, depth: number) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 });
}

export function polygon(points: [number, number][]) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}

/** Joins rings of points (all the same length) into one closed shape. */
export function loft(rings: THREE.Vector3[][]) {
  const out: THREE.Vector3[] = [];
  const n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++)
    for (let a = 0; a < n; a++) {
      const b = (a + 1) % n;
      const [p, q, r, s] = [rings[i][a], rings[i][b], rings[i + 1][a], rings[i + 1][b]];
      out.push(p, q, r, q, s, r);
    }
  for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]] as const) {
    const mid = ring.reduce((m, p) => m.add(p), new THREE.Vector3()).divideScalar(n);
    for (let a = 0; a < n; a++) {
      const b = (a + 1) % n;
      if (flip) out.push(mid, ring[b], ring[a]);
      else out.push(mid, ring[a], ring[b]);
    }
  }
  return new THREE.BufferGeometry().setFromPoints(out);
}

/** A flat ring around the y axis; the front (+z) and the back can have different depths. */
export function ringY(y: number, rx: number, front: number, back = front, n = 14, x = 0, z = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    return new THREE.Vector3(x + Math.sin(a) * rx, y, z + c * (c > 0 ? front : back));
  });
}
