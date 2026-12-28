import * as THREE from "three";
import { Kit, loft, plank, polygon, ringY, solid } from "./kit";

const TAN = "#deb58c";
const TAN_DARK = "#cb9e73";
const EAR = "#a07050";
const EAR_IN = "#7f5338";
const MUZZLE = "#514a47";
const INK = "#1d1817";
const ORANGE = "#e07b33";
const ORANGE_DARK = "#cc6724";
const GREY = "#928e8b";
const GREY_DARK = "#7b7775";
const NAVY = "#2f4061";
const NAVY_DARK = "#263652";

/** The pull-up bar hangs this high above the feet of the standing dog, with the hands `grip` from the middle. */
export const PULL_UP = { bar: 3.09, grip: 0.45 };

export interface DogState {
  /** ground speed, units per second */
  speed: number;
  grounded: boolean;
  wave: number;
  /** an exercise instead of walking; k goes from 0 (start position) to 1 (lowest point, chin over the bar, or sitting up) */
  pose?: { kind: "squat" | "pushup" | "pullup" | "situp"; k: number };
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Rings across a path, for ears, tail, sleeves… `w` and `t` are the half sizes of each ring. */
function tube(path: THREE.Vector3[], w: number[], t: number[], sides: number, wide = V(0, 0, 1)) {
  return loft(
    path.map((p, i) => {
      const dir = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(i - 1, 0)]).normalize();
      const a = wide.clone().addScaledVector(dir, -wide.dot(dir)).normalize();
      const b = new THREE.Vector3().crossVectors(dir, a);
      return Array.from({ length: sides }, (_, k) => {
        const r = ((k + 0.5) / sides) * Math.PI * 2;
        return p.clone().addScaledVector(a, Math.cos(r) * w[i]).addScaledVector(b, Math.sin(r) * t[i]);
      });
    }),
  );
}

// ─── Head shape: height, half width, depth to the front, depth to the back ───
const SKULL = [
  [1.302, 0.09, 0.13, 0.07],
  [1.34, 0.2, 0.235, 0.15],
  [1.415, 0.305, 0.285, 0.235],
  [1.5, 0.348, 0.3, 0.3],
  [1.61, 0.332, 0.302, 0.328],
  [1.73, 0.315, 0.285, 0.315],
  [1.83, 0.262, 0.236, 0.262],
  [1.9, 0.172, 0.152, 0.172],
  [1.94, 0.07, 0.062, 0.075],
];
const NECK = 1.3;

function faceDepth(x: number, y: number) {
  let i = 0;
  while (i < SKULL.length - 2 && SKULL[i + 1][0] < y) i++;
  const [a, b] = [SKULL[i], SKULL[i + 1]];
  const f = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const rx = a[1] + (b[1] - a[1]) * f;
  const rz = a[2] + (b[2] - a[2]) * f;
  return rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
}

/** Eyes, brows and freckles are painted, then wrapped onto the front of the head. */
function face(blink: boolean) {
  const W = 0.66;
  const H = 0.44;
  const low = 1.44;
  const c = document.createElement("canvas");
  c.width = 1056;
  c.height = 704;
  const g = c.getContext("2d")!;
  const s = 1600; // pixels per unit
  const X = (x: number) => (x + W / 2) * s;
  const Y = (y: number) => (low + H - y) * s;
  const oval = (x: number, y: number, rx: number, ry: number, color: string, tilt = 0) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(X(x), Y(y), rx * s, ry * s, tilt, 0, Math.PI * 2);
    g.fill();
  };
  g.lineCap = "round";
  for (const k of [-1, 1]) {
    const ex = k * 0.176;
    const ey = 1.602;
    if (blink) {
      g.strokeStyle = INK;
      g.lineWidth = 24;
      g.beginPath();
      g.moveTo(X(ex - 0.08), Y(ey - 0.01));
      g.quadraticCurveTo(X(ex), Y(ey - 0.06), X(ex + 0.08), Y(ey - 0.01));
      g.stroke();
    } else {
      // almond shape: flat towards the nose, heavy upper lid
      const almond = (grow: number) => {
        const w = 0.074 + grow;
        const h = 0.09 + grow;
        g.beginPath();
        g.moveTo(X(ex - k * w), Y(ey - 0.035));
        g.bezierCurveTo(X(ex - k * w), Y(ey + h * 0.75), X(ex - k * w * 0.35), Y(ey + h), X(ex + k * w * 0.15), Y(ey + h));
        g.bezierCurveTo(X(ex + k * w * 0.8), Y(ey + h * 0.95), X(ex + k * w * 1.12), Y(ey + h * 0.25), X(ex + k * w), Y(ey - 0.02));
        g.bezierCurveTo(X(ex + k * w * 0.8), Y(ey - h * 0.95), X(ex - k * w * 0.6), Y(ey - h * 1.08), X(ex - k * w), Y(ey - 0.035));
        g.closePath();
      };
      almond(0.013);
      g.fillStyle = INK;
      g.fill();
      almond(-0.003);
      g.fillStyle = "#fffdf9";
      g.fill();
      g.save();
      g.clip();
      const ix = ex - k * 0.013;
      oval(ix, ey - 0.002, 0.055, 0.072, "#2c2321");
      oval(ix, ey - 0.028, 0.041, 0.04, "#6d5a50");
      oval(ix, ey + 0.004, 0.032, 0.042, "#120d0c");
      oval(ix - 0.022, ey + 0.032, 0.017, 0.02, "#ffffff");
      oval(ix + 0.024, ey - 0.034, 0.008, 0.009, "rgba(255,255,255,.8)");
      g.restore();
      // upper lid line, with a small lash on the outside
      g.strokeStyle = INK;
      g.lineWidth = 19;
      g.beginPath();
      g.moveTo(X(ex - k * 0.078), Y(ey + 0.045));
      g.bezierCurveTo(X(ex - k * 0.04), Y(ey + 0.108), X(ex + k * 0.045), Y(ey + 0.112), X(ex + k * 0.092), Y(ey + 0.022));
      g.stroke();
    }
    // brow: thick in the middle, thin at the ends
    g.fillStyle = "#2a2220";
    g.beginPath();
    g.moveTo(X(ex - k * 0.05), Y(1.752));
    g.quadraticCurveTo(X(ex + k * 0.01), Y(1.803), X(ex + k * 0.078), Y(1.735));
    g.quadraticCurveTo(X(ex + k * 0.012), Y(1.762), X(ex - k * 0.05), Y(1.752));
    g.fill();
    for (const [fx, fy] of [[0.262, 1.505], [0.236, 1.49]]) oval(k * fx, fy, 0.007, 0.012, "#b98352", k * -0.5);
  }
  g.fillStyle = "rgba(196,140,92,.55)";
  for (const [mx, top, bottom] of [[-0.05, 1.67, 1.56], [0, 1.72, 1.57], [0.05, 1.67, 1.56]]) {
    g.beginPath();
    g.moveTo(X(mx - 0.014), Y(bottom));
    g.lineTo(X(mx), Y(top));
    g.lineTo(X(mx + 0.014), Y(bottom));
    g.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(W * 0.94, H, 24, 16);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i) + low + H / 2;
    p.setXYZ(i, x, y - NECK, faceDepth(x, y) + 0.006);
  }
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * 0.94);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
}

function drawHead(k: Kit) {
  const up = (y: number) => y - NECK;
  k.add(loft(SKULL.map(([y, rx, f, b]) => ringY(up(y), rx, f, b, 14))), TAN, [0, 0, 0], { vary: 0.028 });
  for (const s of [-1, 1]) {
    // cheek fur
    k.cyl(0, 0.055, 0.06, 4, TAN, [s * 0.345, up(1.485), 0.05], { rot: [0, 0, s * -1.95], vary: 0.05 });
    k.cyl(0, 0.05, 0.055, 4, TAN, [s * 0.315, up(1.43), 0.05], { rot: [0, 0, s * -2.1], vary: 0.05 });
  }
  // muzzle
  const taper = (v: number) => (v > 0 ? 1 - v * 0.32 : 1);
  const M = [[0.12, 1.438, 0.17, 0.105], [0.27, 1.437, 0.192, 0.125], [0.385, 1.446, 0.142, 0.092], [0.435, 1.453, 0.084, 0.058]]; // the back ring is hidden inside the head
  k.add(
    loft(M.map(([z, cy, rx, ry]) => Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      return V(Math.cos(a) * rx * taper(Math.sin(a)), up(cy) + Math.sin(a) * ry, z);
    }))),
    MUZZLE, [0, 0, 0], { vary: 0.09 },
  );
  const on = (x: number, y: number) => {
    // where the muzzle surface is at (x, y)
    for (let z = 0.434; z > 0.13; z -= 0.004) {
      const i = z < M[1][0] ? 0 : z < M[2][0] ? 1 : 2;
      const f = (z - M[i][0]) / (M[i + 1][0] - M[i][0]);
      const mix = (j: number) => M[i][j] + (M[i + 1][j] - M[i][j]) * f;
      if ((x / (mix(2) * taper((y - mix(1)) / mix(3)))) ** 2 + ((y - mix(1)) / mix(3)) ** 2 <= 1) return V(x, up(y), z + 0.002);
    }
    return V(x, up(y), 0.2);
  };
  // nose and smile
  k.ball(0.05, INK, [0, up(1.513), 0.402], { scale: [1.3, 0.82, 0.9], vary: 0.25 });
  const mouth = [[-0.14, 1.45], [-0.115, 1.423], [-0.07, 1.406], [-0.03, 1.412], [0, 1.428], [0.03, 1.412], [0.07, 1.406], [0.115, 1.423], [0.14, 1.45]];
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouth.map(([x, y]) => on(x, y))), 26, 0.0065, 4), "#120e0d", [0, 0, 0], { vary: 0 });
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([on(0, 1.428), on(0, 1.458), on(0, 1.488)]), 6, 0.006, 4), "#120e0d", [0, 0, 0], { vary: 0 });
  // tuft of hair
  k.cyl(0, 0.045, 0.15, 4, TAN, [0.055, up(1.955), 0.04], { rot: [0.1, 0, -0.95], vary: 0.06 });
  k.cyl(0, 0.04, 0.12, 4, "#edc594", [0.0, up(1.955), 0.05], { rot: [0.15, 0, -0.55], vary: 0.06 });
  k.cyl(0, 0.035, 0.1, 4, TAN, [-0.045, up(1.94), 0.04], { rot: [0.1, 0, -0.1], vary: 0.06 });
}

/** The Gnas mascot: about 2 units tall, looking towards +z, feet at y = 0. */
export function createDog() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mat = solid();
  mat.side = THREE.DoubleSide;
  const limb = (parent: THREE.Object3D, x: number, y: number, z: number, seed: number, draw: (k: Kit) => void) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const k = new Kit(seed);
    draw(k);
    g.add(k.build(mat));
    parent.add(g);
    return g;
  };

  // ── hoodie, hood and backpack (heights are from the ground, minus the hips) ──
  const HIP = 0.62;
  const h = (y: number) => y - HIP;
  const TORSO = [[0.665, 0.298, 0.238], [0.8, 0.282, 0.226], [0.95, 0.252, 0.206], [1.08, 0.218, 0.186], [1.18, 0.165, 0.155], [1.27, 0.12, 0.12]];
  const skin = (y: number, angle: number, out: number) => {
    let i = 0;
    while (i < TORSO.length - 2 && TORSO[i + 1][0] < y) i++;
    const f = (y - TORSO[i][0]) / (TORSO[i + 1][0] - TORSO[i][0]);
    const r = (j: number) => TORSO[i][j] + (TORSO[i + 1][j] - TORSO[i][j]) * f + out;
    return V(Math.sin(angle) * r(1), h(y), Math.cos(angle) * r(2));
  };
  const torso = limb(body, 0, HIP, 0, 3, (k) => {
    k.add(loft([ringY(h(0.5), 0.27, 0.2, 0.2, 12), ringY(h(0.66), 0.285, 0.225, 0.225, 12)]), GREY, [0, 0, 0], { vary: 0.04 });
    k.add(loft([ringY(h(0.618), 0.29, 0.232, 0.232, 12), ringY(h(0.632), 0.302, 0.243, 0.243, 12), ringY(h(0.672), 0.298, 0.24, 0.24, 12)]), ORANGE_DARK, [0, 0, 0], { vary: 0.03 });
    k.add(loft(TORSO.map(([y, x, z]) => ringY(h(y), x, z, z, 12))), ORANGE, [0, 0, 0], { vary: 0.045 });
    // front pocket
    k.add(plank(polygon([[-0.175, 0], [0.175, 0], [0.165, 0.06], [0.1, 0.165], [-0.1, 0.165], [-0.165, 0.06]]), 0.03), "#e58540", [0, h(0.685), 0.213], { rot: [-0.13, 0, 0], vary: 0.05 });
    // cream shirt in the neck opening
    k.add(plank(polygon([[-0.06, 0.07], [0.06, 0.07], [0, -0.04]]), 0.02), "#eadcc2", [0, h(1.225), 0.135], { rot: [-0.35, 0, 0] });
    // hood: a thick roll around the neck, larger at the back…
    const roll = Array.from({ length: 17 }, (_, i) => {
      const a = 0.24 + (i / 16) * (Math.PI * 2 - 0.48);
      const back = (1 - Math.cos(a)) / 2;
      return { p: V(Math.sin(a) * (0.17 + back * 0.03), h(1.165 + back * 0.1), Math.cos(a) * 0.155 - back * 0.03), r: 0.05 + Math.sin(a / 2) * 0.04 };
    });
    k.add(tube(roll.map((q) => q.p), roll.map((q) => q.r), roll.map((q) => q.r * 0.85), 6, V(0, 1, 0)), ORANGE, [0, 0, 0], { vary: 0.06 });
    // …that hangs down in a point over the backpack
    k.add(
      loft([
        ringY(h(1.3), 0.2, 0.05, 0.11, 10, 0, -0.17),
        ringY(h(1.24), 0.25, 0.06, 0.17, 10, 0, -0.17),
        ringY(h(1.185), 0.235, 0.05, 0.19, 10, 0, -0.18),
        ringY(h(1.11), 0.14, 0.03, 0.15, 10, 0, -0.21),
        ringY(h(1.055), 0.035, 0.02, 0.06, 10, 0, -0.3),
      ]),
      ORANGE, [0, 0, 0], { vary: 0.06 },
    );
    for (const s of [-1, 1]) {
      k.add(tube([skin(1.15, s * 0.42, 0.025), skin(1.09, s * 0.36, 0.02), skin(1.0, s * 0.31, 0.016)], [0.011, 0.011, 0.011], [0.011, 0.011, 0.011], 5), "#f1c695", [0, 0, 0]);
      k.add(tube([skin(1.0, s * 0.31, 0.016), skin(0.965, s * 0.3, 0.016)], [0.015, 0.015], [0.015, 0.015], 5), "#d8a56c", [0, 0, 0]);
    }
  });

  // ── backpack, on its own because it comes off for sit-ups ──
  const pack = limb(torso, 0, 0, 0, 5, (k) => {
    for (const s of [-1, 1]) {
      // straps: from the pack, over the shoulder and down the front
      const strap = [skin(1.2, s * 2.3, 0.05), skin(1.235, s * 1.6, 0.055), skin(1.19, s * 1.05, 0.045), skin(1.08, s * 0.98, 0.022), skin(0.95, s * 1.08, 0.016), skin(0.83, s * 1.35, 0.016), skin(0.8, s * 1.9, 0.02)];
      k.add(tube(strap, strap.map(() => 0.044), strap.map(() => 0.013), 4, V(s * 0.75, 0.1, -0.65)), NAVY, [0, 0, 0], { vary: 0.05 });
    }
    const ring = (z: number, w: number, lo: number, hi: number) =>
      [[-w, lo + 0.05], [-w + 0.05, lo], [w - 0.05, lo], [w, lo + 0.05], [w * 0.97, hi - 0.09], [w * 0.62, hi], [-w * 0.62, hi], [-w * 0.97, hi - 0.09]].map(([x, y]) => V(x, h(y), z));
    k.add(loft([ring(-0.37, 0.175, 0.79, 1.13), ring(-0.34, 0.205, 0.765, 1.165), ring(-0.17, 0.205, 0.765, 1.165)]), NAVY, [0, 0, 0], { vary: 0.06 });
    k.add(loft([ring(-0.435, 0.12, 0.805, 0.96), ring(-0.415, 0.145, 0.79, 0.975), ring(-0.35, 0.145, 0.79, 0.975)]), "#374a6e", [0, 0, 0], { vary: 0.06 });
    k.box(0.3, 0.022, 0.03, NAVY_DARK, [0, h(0.985), -0.395]);
    k.box(0.27, 0.014, 0.02, NAVY_DARK, [0, h(0.925), -0.43]);
    k.box(0.018, 0.05, 0.014, "#c9d0d8", [0.1, h(0.9), -0.442]);
  });

  // ── head ──
  const head = limb(torso, 0, h(NECK), 0, 9, drawHead);
  const open = face(false);
  const shut = face(true);
  shut.visible = false;
  head.add(open, shut);

  // outline of the folded ear seen from the front: [out from the ear root, up]
  const FLAP = [[-0.02, -0.03], [0.0, 0.055], [0.06, 0.065], [0.25, -0.045], [0.305, -0.13], [0.265, -0.325], [0.155, -0.345], [0.1, -0.215], [0.05, -0.1]];
  const ear = (s: 1 | -1) =>
    limb(head, s * 0.215, 0.575, -0.05, s + 20, (k) => {
      // slices from front to back; the first and last are smaller and shorter
      const slice = (z: number, size: number, drop: number) =>
        FLAP.map(([x, y]) => V(s * (0.12 + (x - 0.12) * size), -0.08 + (Math.max(y, drop) + 0.08) * size, z + (y < -0.2 ? 0.02 : 0)));
      const rings = [slice(0.15, 0.72, -0.2), slice(0.09, 0.95, -0.32), slice(-0.03, 1, -0.4), slice(-0.13, 0.96, -0.3), slice(-0.185, 0.74, -0.16)];
      k.add(loft(rings), EAR, [0, 0, 0], { vary: 0.08 });
      k.add(loft([slice(-0.18, 0.66, -0.16), slice(-0.192, 0.6, -0.15)]), EAR_IN, [0, 0, 0], { vary: 0.05 });
    });
  const ears = [ear(1), ear(-1)];

  // ── arms and legs hang from their joints ──
  const sleeve = (list: [number, number, number][], from: number) => loft(list.map(([y, x, z]) => ringY(from - y, x, z, z, 8)));
  const UPPER = 0.27;
  const FORE = 0.38;
  const arm = (s: 1 | -1) => {
    const shoulder = limb(torso, s * 0.185, h(1.165), 0, s + 30, (k) => {
      k.add(sleeve([[-0.06, 0.06, 0.07], [0.0, 0.1, 0.112], [0.13, 0.108, 0.12], [0.27, 0.101, 0.111], [0.32, 0.075, 0.08]], 0), ORANGE, [0, 0, 0], { vary: 0.06 });
    });
    const elbow = limb(shoulder, 0, -UPPER, 0, s + 33, (k) => {
      k.add(sleeve([[0.21, 0.07, 0.075], [0.26, 0.102, 0.112], [0.43, 0.092, 0.1], [0.46, 0.078, 0.085]], UPPER), ORANGE, [0, 0, 0], { vary: 0.06 });
      k.add(sleeve([[0.44, 0.088, 0.095], [0.455, 0.094, 0.101], [0.51, 0.086, 0.094]], UPPER), ORANGE_DARK, [0, 0, 0], { vary: 0.03 });
      k.add(sleeve([[0.48, 0.056, 0.062], [0.55, 0.064, 0.08], [0.615, 0.056, 0.08], [0.64, 0.04, 0.062]], UPPER), TAN, [0, 0, 0], { vary: 0.04 });
      const at = (x: number, y: number, z: number) => V(x, y + UPPER, z);
      for (const f of [-0.05, 0, 0.05]) k.add(tube([at(0, -0.61, f), at(s * -0.014, -0.67, f * 1.05), at(s * -0.04, -0.705, f)], [0.026, 0.025, 0.014], [0.028, 0.025, 0.014], 5), TAN, [0, 0, 0], { vary: 0.06 });
      k.add(tube([at(s * -0.03, -0.53, 0.045), at(s * -0.065, -0.585, 0.06), at(s * -0.062, -0.63, 0.055)], [0.024, 0.022, 0.012], [0.024, 0.022, 0.012], 5), TAN_DARK, [0, 0, 0], { vary: 0.05 });
    });
    return { shoulder, elbow };
  };
  const arms = [arm(1), arm(-1)];

  /** Bends one arm so that the hand holds a point, given from the shoulder. An arm that is too short stretches a little. */
  const hold = (i: number, to: THREE.Vector3, elbowZ = -0.2) => {
    const FIST = 0.35;
    const { shoulder, elbow } = arms[i];
    const dist = to.length();
    const reach = Math.min(dist, UPPER + FIST);
    const along = to.clone().normalize();
    const out = V(i ? -0.7 : 0.7, -1, elbowZ);
    out.addScaledVector(along, -out.dot(along)).normalize();
    const cos = (a: number, b: number, c: number) => Math.acos(THREE.MathUtils.clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
    const a = cos(UPPER, reach, FIST);
    const y = along.clone().multiplyScalar(-Math.cos(a)).addScaledVector(out, -Math.sin(a));
    const z = along.clone().multiplyScalar(Math.sin(a)).addScaledVector(out, -Math.cos(a));
    shoulder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    shoulder.scale.y = dist / reach;
    elbow.rotation.set(cos(UPPER, FIST, reach) - Math.PI, 0, 0);
  };

  const LEG = 0.6;
  const KNEE = 0.35;
  const ANKLE = 0.12;
  const leg = (s: 1 | -1) => {
    const rings = (from: number, list: [number, number, number, number?][], n = 10) => loft(list.map(([y, x, z, off]) => ringY(y - from, x, z, z, n, 0, off ?? 0)));
    const hip = limb(body, s * 0.147, LEG, 0, s + 40, (k) => {
      k.add(rings(LEG, [[0.64, 0.13, 0.2], [0.55, 0.142, 0.198], [0.42, 0.145, 0.165]]), GREY, [0, 0, 0], { vary: 0.045 });
      k.add(rings(LEG, [[0.43, 0.15, 0.17], [0.372, 0.155, 0.172], [0.37, 0.12, 0.14]]), GREY_DARK, [0, 0, 0], { vary: 0.03 });
    });
    const knee = limb(hip, 0, KNEE - LEG, 0, s + 43, (k) => {
      k.add(rings(KNEE, [[0.43, 0.08, 0.085], [0.39, 0.105, 0.115], [0.3, 0.102, 0.112, -0.005], [0.18, 0.084, 0.09, -0.012], [0.1, 0.09, 0.098, -0.005]], 8), TAN, [0, 0, 0], { vary: 0.045 });
    });
    const ankle = limb(knee, 0, ANKLE - KNEE, 0, s + 46, (k) => {
      // paw: a rounded block with two cuts for the toes
      const paw = (y: number, w: number, back: number, front: number) =>
        [[-w, back + 0.03], [-w * 0.7, back], [w * 0.7, back], [w, back + 0.03], [w, front - 0.06], [w * 0.62, front - 0.012], [0, front], [-w * 0.62, front - 0.012], [-w, front - 0.06]].map(([x, z]) => V(x, y - ANKLE, z));
      k.add(loft([paw(0.15, 0.07, -0.09, 0.075), paw(0.115, 0.1, -0.1, 0.15), paw(0.06, 0.116, -0.105, 0.195), paw(0, 0.114, -0.1, 0.195)]), TAN, [0, 0, 0], { vary: 0.045 });
      for (const t of [-0.04, 0.04]) {
        k.box(0.011, 0.055, 0.012, "#7d5636", [t, 0.034 - ANKLE, 0.187]);
        k.box(0.011, 0.066, 0.012, "#7d5636", [t, 0.086 - ANKLE, 0.166], { rot: [-0.68, 0, 0] });
      }
    });
    return { hip, knee, ankle };
  };
  const legs = [leg(1), leg(-1)];

  const tail = limb(torso, 0, h(0.655), -0.2, 50, (k) => {
    k.at(0, 0, 0, 0.3, () => {
    const path = [V(0, 0.01, 0), V(0, -0.05, -0.1), V(0, -0.07, -0.2), V(0, -0.02, -0.29), V(0, 0.08, -0.345), V(0, 0.2, -0.37)];
    k.add(tube(path, [0.04, 0.055, 0.075, 0.085, 0.065, 0.004], [0.045, 0.06, 0.08, 0.085, 0.06, 0.004], 7, V(1, 0, 0)), TAN, [0, 0, 0], { vary: 0.07 });
    k.cyl(0, 0.05, 0.17, 4, TAN_DARK, [0, 0.06, -0.25], { rot: [0.35, 0, 0], vary: 0.06 });
    k.cyl(0, 0.045, 0.15, 4, TAN_DARK, [0, -0.09, -0.3], { rot: [-1.9, 0, 0], vary: 0.06 });
    k.cyl(0, 0.04, 0.13, 4, TAN, [0, 0.03, -0.38], { rot: [-0.9, 0, 0], vary: 0.06 });
    });
  });

  let t = 0;
  let stride = 0;
  let blend = 0;

  function update(dt: number, s: DogState) {
    t += dt;
    const target = Math.min(1.25, s.speed / 6);
    blend += (target - blend) * (1 - Math.exp(-dt * 12));
    stride += dt * (4.5 + s.speed * 1.15) * (s.speed > 0.2 ? 1 : 0);
    const swing = Math.sin(stride) * blend;
    const air = s.grounded ? 0 : 1;
    body.rotation.x = 0;
    body.position.set(0, 0, 0);
    for (const a of arms) a.shoulder.scale.y = 1;
    const off = s.pose?.kind === "situp";
    if (off !== (pack.parent === root)) {
      (off ? root : torso).add(pack);
      pack.position.set(off ? 1.05 : 0, off ? -0.145 : 0, off ? -0.3 : 0);
      pack.rotation.y = off ? 1.2 : 0;
    }
    if (s.pose?.kind === "pushup") {
      // the body turns around the toes; the arms are solved so the hands stay on the floor
      const reach = 0.62 - s.pose.k * 0.32;
      const lift = 0.17;
      const tilt = Math.asin((reach + 0.05 - lift) / 1.165);
      body.rotation.x = Math.PI / 2 - tilt;
      body.position.y = lift;
      torso.rotation.set(0, 0, 0);
      head.rotation.set(-1.05 + s.pose.k * 0.12, 0, 0);
      const cos = (a: number, b: number, c: number) => Math.acos(THREE.MathUtils.clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));
      const up = cos(UPPER, reach, FORE);
      const bend = Math.PI - cos(UPPER, FORE, reach);
      arms.forEach((a, i) => {
        a.shoulder.rotation.set(tilt - Math.PI / 2 + up, 0, (i ? -1 : 1) * 0.16);
        a.elbow.rotation.set(-bend, 0, 0);
      });
      for (const l of legs) {
        l.hip.rotation.set(0, 0, 0);
        l.knee.rotation.set(0, 0, 0);
        l.ankle.rotation.set(-0.25, 0, 0);
      }
    } else if (s.pose?.kind === "pullup") {
      const k = s.pose.k;
      // where the bar is, seen from the dog: it passes in front of the muzzle on the way up
      const y = 1.88 - 0.68 * k;
      const z = 0.2 + 0.32 * Math.sin(Math.PI * k) + 0.14 * k;
      body.position.set(0, PULL_UP.bar - y, -z);
      torso.rotation.set(0, 0, 0);
      head.rotation.set(-0.3 + 0.12 * k, 0, 0);
      arms.forEach((_, i) => hold(i, V((i ? -1 : 1) * (PULL_UP.grip - 0.185), y - 1.165, z)));
      legs.forEach((l, i) => {
        l.hip.rotation.set(-0.12 - 0.25 * k, 0, 0);
        l.knee.rotation.set(0.75 + 0.35 * k + i * 0.18, 0, 0);
        l.ankle.rotation.set(0.35, 0, 0);
      });
    } else if (s.pose?.kind === "situp") {
      // on the back with bent knees and crossed arms; only the upper body moves
      const k = s.pose.k;
      body.position.set(0, 0.26 - HIP, 0);
      torso.rotation.set(-1.42 + 1.6 * k, 0, 0);
      head.rotation.set(0.22 - 0.2 * k, 0, 0);
      arms.forEach((_, i) => hold(i, V(i ? 0.2 : -0.2, i ? -0.08 : -0.17, 0.29), 0.5));
      for (const l of legs) {
        l.hip.rotation.set(-1.92, 0, 0);
        l.knee.rotation.set(1.45, 0, 0);
        l.ankle.rotation.set(0.47, 0, 0);
      }
    } else if (s.pose) {
      const k = s.pose.k;
      const thigh = 1.5 * k;
      const shin = 0.72 * k;
      body.position.set(0, -((LEG - KNEE) * (1 - Math.cos(thigh)) + (KNEE - ANKLE) * (1 - Math.cos(shin))), -0.1 * k);
      legs.forEach((l, i) => {
        l.hip.rotation.set(-thigh, 0, (i ? -1 : 1) * 0.16 * k);
        l.knee.rotation.set(thigh + shin, 0, 0);
        l.ankle.rotation.set(-shin, 0, 0);
      });
      torso.rotation.set(0.42 * k, 0, 0);
      head.rotation.set(-0.36 * k, 0, 0);
      arms.forEach((a, i) => {
        a.shoulder.rotation.set(-0.5 - 1.25 * k, 0, (i ? -1 : 1) * (0.28 - 0.2 * k));
        a.elbow.rotation.set(-0.5 + 0.4 * k, 0, 0);
      });
    } else {
      const breathe = Math.sin(t * 2.2) * 0.02;
      legs.forEach((l, i) => {
        const side = i ? -1 : 1;
        const thigh = side * swing * 0.8 - air * (i ? -0.2 : 0.6);
        const bend = blend * (0.45 + 0.45 * Math.sin(stride + (i ? Math.PI : 0) + 1.1)) + air * 0.7;
        l.hip.rotation.set(thigh, 0, 0);
        l.knee.rotation.set(bend, 0, 0);
        l.ankle.rotation.set(-(thigh + bend) * 0.45, 0, 0);
      });
      arms.forEach((a, i) => {
        const side = i ? -1 : 1;
        a.shoulder.rotation.set(-side * swing * 0.8 - air * 0.6, 0, side * (0.5 + breathe + air * 0.7));
        a.elbow.rotation.set(-0.12 - blend * 0.6, 0, 0);
      });
      if (s.wave > 0) {
        arms[0].shoulder.rotation.set(0, 0, 2.5 + Math.sin(t * 11) * 0.28);
        arms[0].elbow.rotation.set(0, 0, 0);
      }
      body.position.y = Math.abs(Math.sin(stride)) * 0.07 * blend;
      torso.rotation.set(blend * 0.1, swing * 0.1, 0);
      head.rotation.set(-blend * 0.07 + Math.sin(t * 1.7) * 0.015, 0, blend < 0.1 ? Math.sin(t * 0.8) * 0.045 : 0);
    }
    shut.visible = t % 3.7 > 3.57;
    open.visible = !shut.visible;
    const flop = Math.abs(Math.sin(stride)) * 0.22 * blend + air * 0.45;
    ears[0].rotation.z = flop;
    ears[1].rotation.z = -flop;
    // the tail lies to the side when the dog is on its back
    tail.rotation.y = Math.sin(t * (6 + blend * 6)) * (0.35 + blend * 0.15) + (off ? 1.4 : 0);
  }
  update(0, { speed: 0, grounded: true, wave: 0 });
  return { root, update };
}
