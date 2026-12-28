import * as THREE from "three";
import { Kit, loft, plank, polygon, roundedRect, solid } from "./kit";

const WHITE = "#eef0f2";
const SHADE = "#d6dade";
const DARK = "#565c63";
const BLUE = "#3d86dc";
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A ring with rounded corners, for the head and the armour plates. */
const block = (y: number, w: number, d: number, z = 0, cut = 0.32) => {
  const x = w / 2;
  const f = d / 2;
  const cx = x * cut;
  const cz = f * cut;
  return [[-x + cx, f], [0, f * 1.03], [x - cx, f], [x, f - cz], [x * 1.02, 0], [x, -f + cz], [x - cx, -f], [0, -f * 1.03], [-x + cx, -f], [-x, -f + cz], [-x * 1.02, 0], [-x, f - cz]].map(([px, pz]) => V(px, y, pz + z));
};

export type BotMood = "happy" | "think" | "talk" | "cheer";

/** MBotFit, the chatbot mascot of MAIFit: 2.3 units tall, looking towards +z, feet at y = 0. */
export function createBot() {
  const root = new THREE.Group();
  const mat = solid();
  mat.side = THREE.DoubleSide;
  mat.roughness = 0.6;
  const part = (parent: THREE.Object3D, x: number, y: number, z: number, seed: number, draw: (k: Kit) => void) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const k = new Kit(seed);
    draw(k);
    g.add(k.build(mat));
    parent.add(g);
    return g;
  };

  // ── legs stay on the ground ──
  part(root, 0, 0, 0, 1, (k) => {
    for (const s of [-1, 1]) {
      k.at(s * 0.215, 0, 0, s * 0.12, () => {
        k.add(loft([block(0, 0.27, 0.42, 0.05), block(0.07, 0.27, 0.42, 0.05), block(0.13, 0.2, 0.26, 0.0), block(0.17, 0.15, 0.17, -0.02)]), WHITE, [0, 0, 0], { vary: 0.04 });
        k.box(0.28, 0.025, 0.43, SHADE, [0, 0.012, 0.05]);
        k.add(loft([block(0.13, 0.17, 0.2), block(0.2, 0.23, 0.26), block(0.33, 0.21, 0.24), block(0.36, 0.14, 0.17)]), WHITE, [0, 0, 0], { vary: 0.05 });
        k.cyl(0.05, 0.05, 0.26, 7, "#9aa1a8", [0, 0.15, -0.02], { rot: [0, 0, Math.PI / 2] });
        k.cyl(0.08, 0.08, 0.14, 7, DARK, [0, 0.4, 0]);
        k.add(loft([block(0.36, 0.1, 0.06, 0.12), block(0.42, 0.17, 0.1, 0.12), block(0.48, 0.1, 0.06, 0.12)]), SHADE, [0, 0, 0]);
        k.add(loft([block(0.44, 0.2, 0.22), block(0.55, 0.27, 0.29), block(0.66, 0.25, 0.28), block(0.71, 0.16, 0.18)]), WHITE, [0, 0, 0], { vary: 0.05 });
      });
    }
    k.add(loft([block(0.54, 0.1, 0.16), block(0.62, 0.3, 0.28), block(0.69, 0.47, 0.36), block(0.74, 0.5, 0.38), block(0.76, 0.42, 0.32)]), WHITE, [0, 0, 0], { vary: 0.04 });
  });

  // ── chest, arms and head move ──
  const chest = part(root, 0, 0.74, 0, 2, (k) => {
    k.add(loft([block(0, 0.42, 0.32), block(0.1, 0.45, 0.33), block(0.16, 0.5, 0.36)]), DARK, [0, 0, 0], { vary: 0.05 });
    k.add(loft([block(0.1, 0.5, 0.4), block(0.2, 0.62, 0.52), block(0.36, 0.67, 0.56), block(0.47, 0.6, 0.48), block(0.52, 0.42, 0.34)]), WHITE, [0, 0, 0], { vary: 0.045 });
    k.box(0.012, 0.26, 0.02, "#b9bfc5", [0, 0.34, 0.285], { rot: [0.05, 0, 0] });
    for (const z of [0.235, -0.235]) k.add(plank(polygon([[-0.11, 0], [0.11, 0], [0.075, 0.065], [-0.075, 0.065]]), 0.03), BLUE, [0, 0.105, z > 0 ? z : z - 0.03]);
    k.cyl(0.11, 0.13, 0.1, 8, DARK, [0, 0.55, 0]);
  });
  const head = part(chest, 0, 0.58, 0, 3, (k) => {
    k.add(loft([block(0, 0.5, 0.46), block(0.06, 0.72, 0.65), block(0.18, 0.85, 0.77), block(0.55, 0.85, 0.77), block(0.68, 0.75, 0.68), block(0.755, 0.5, 0.45)]), WHITE, [0, 0, 0], { vary: 0.03 });
    // frame around the face
    const rim = roundedRect(0.75, 0.5, 0.17);
    rim.holes.push(new THREE.Path(roundedRect(0.66, 0.41, 0.14).getPoints(5)));
    k.add(plank(rim, 0.07), WHITE, [0, 0.38, 0.36], { vary: 0.02 });
    for (const s of [-1, 1]) {
      k.cyl(0.15, 0.15, 0.09, 8, BLUE, [s * 0.455, 0.37, -0.01], { rot: [0, 0, Math.PI / 2] });
      k.cyl(0.1, 0.12, 0.05, 8, "#5a9ce8", [s * 0.515, 0.37, -0.01], { rot: [0, 0, s * -Math.PI / 2] });
    }
    k.cyl(0.08, 0.11, 0.05, 8, SHADE, [0, 0.775, 0]);
    k.cyl(0.02, 0.02, 0.12, 6, "#aab0b6", [0, 0.85, 0]);
    k.ball(0.068, BLUE, [0, 0.94, 0]);
  });

  // the face is a small screen
  const c = document.createElement("canvas");
  c.width = 330;
  c.height = 206;
  const g = c.getContext("2d")!;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.67, 0.42), new THREE.MeshBasicMaterial({ map }));
  face.position.set(0, 0.38, 0.402);
  head.add(face);
  let drawn = "";
  const draw = (mood: BotMood, t: number) => {
    const beat = mood === "talk" ? Math.floor(t * 9) % 3 : mood === "think" ? Math.floor(t * 4) % 4 : t % 4.3 > 4.15 ? 1 : 0;
    const key = mood + beat;
    if (key === drawn) return;
    drawn = key;
    g.fillStyle = "#141a22";
    g.fillRect(0, 0, 330, 206);
    g.strokeStyle = g.fillStyle = "#6fd0ff";
    g.shadowColor = "#38b6ff";
    g.shadowBlur = 14;
    g.lineWidth = 15;
    g.lineCap = g.lineJoin = "round";
    if (mood === "think") {
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(105 + i * 60, 103, i < beat ? 16 : 9, 0, 7);
        g.fill();
      }
    } else {
      const shut = (mood === "happy" || mood === "cheer") && beat;
      for (const x of [95, 235]) {
        g.beginPath();
        g.moveTo(x - 30, shut ? 96 : 116);
        g.lineTo(x, shut ? 96 : 68);
        g.lineTo(x + 30, shut ? 96 : 116);
        g.stroke();
      }
      if (mood === "talk" || mood === "cheer") {
        const o = mood === "cheer" ? 16 : 4 + beat * 8;
        g.beginPath();
        g.ellipse(165, 152, 24, o, 0, 0, 7);
        g.fill();
      }
    }
    g.shadowBlur = 0;
    map.needsUpdate = true;
  };

  const arm = (s: 1 | -1) => {
    const shoulder = part(chest, s * 0.4, 0.42, 0, 5 + s, (k) => {
      k.cyl(0.07, 0.07, 0.12, 7, DARK, [s * -0.06, 0, 0], { rot: [0, 0, Math.PI / 2] });
      k.ball(0.155, WHITE, [s * 0.05, 0, 0], { scale: [0.95, 1, 1.1], vary: 0.05 });
      k.ball(0.145, WHITE, [s * 0.09, -0.19, 0], { scale: [1, 1.05, 1.05], vary: 0.06 });
    });
    const elbow = part(shoulder, s * 0.11, -0.3, 0, 8 + s, (k) => {
      k.cyl(0.075, 0.075, 0.16, 7, DARK, [0, 0, 0], { rot: [0, 0, Math.PI / 2] });
      k.add(loft([block(0.04, 0.2, 0.22), block(-0.06, 0.26, 0.28), block(-0.2, 0.24, 0.26), block(-0.27, 0.15, 0.17)]), WHITE, [s * 0.02, 0, 0], { vary: 0.05 });
      k.add(loft([block(-0.26, 0.16, 0.2), block(-0.32, 0.2, 0.25), block(-0.43, 0.2, 0.25), block(-0.48, 0.14, 0.2)]), WHITE, [s * 0.02, 0, 0], { vary: 0.05 });
      for (const z of [-0.075, -0.025, 0.025, 0.075]) k.box(0.07, 0.1, 0.042, SHADE, [s * -0.085, -0.4, z]);
      k.box(0.06, 0.06, 0.12, WHITE, [s * -0.07, -0.32, 0.09]);
    });
    return { shoulder, elbow };
  };
  const arms = [arm(1), arm(-1)];

  let t = 0;
  let turn = 0;
  return {
    root,
    /** `towards` is the angle to look at, relative to the way the body faces */
    update(dt: number, mood: BotMood, towards: number) {
      t += dt;
      turn += (THREE.MathUtils.clamp(towards, -1, 1) - turn) * (1 - Math.exp(-dt * 5));
      draw(mood, t);
      chest.position.y = 0.74 + Math.sin(t * 2) * 0.012;
      chest.rotation.y = turn * 0.45;
      head.rotation.set(mood === "talk" ? Math.sin(t * 7) * 0.04 : mood === "think" ? -0.12 : 0, turn * 0.55, mood === "think" ? 0.12 : Math.sin(t * 1.3) * 0.025);
      arms.forEach((a, i) => {
        const s = i ? -1 : 1;
        const flex = mood === "cheer" ? 1 : 0;
        const talk = mood === "talk" && i === 0 ? 1 : 0;
        a.shoulder.rotation.set(-talk * (0.5 + Math.sin(t * 4) * 0.15), 0, s * (0.16 + Math.sin(t * 2 + i) * 0.02 + flex * 1.35));
        a.elbow.rotation.set(-0.15 - talk * 0.9, 0, s * flex * (1.5 + Math.sin(t * 9) * 0.15));
      });
    },
  };
}
