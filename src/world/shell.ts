import * as THREE from "three";
import { Kit, plank, solid } from "./kit";
import type { UseId } from "./room";
import { FONT, HALF as S, screen, type Screen } from "./room";

/** The colors of a room. Four rooms share one shape: only the colors and the furniture change. */
export interface Palette {
  /** the left wall, the pillars and the low front walls */
  side: string;
  sideDark: string;
  /** top of the low front walls */
  sideTop: string;
  back: string;
  trim: string;
  trimTop: string;
  floor: [string, string];
  /** window frames */
  frame: string;
  mat: [string, string];
  door: string;
}

/** the big screen on the back wall and the two pill-shaped bars below it */
export const BIG = { x: 0.2, y: 3.97, w: 5.2, h: 2.925 };
export const BAR = { w: 5.3, h: 0.46, y: [2.05, 1.48] };
/** how far pictures sit in front of the wall */
export const FRAME = 0.13;
export const BLACK = "#2f2a2c";

export function pill(w: number, h: number) {
  const s = new THREE.Shape();
  const r = h / 2;
  const x = w / 2 - r;
  s.absarc(x, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-x, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  return s;
}

export function wrap(g: CanvasRenderingContext2D, words: string[], width: number) {
  const lines: string[][] = [[]];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last.length && g.measureText([...last, w].join(" ")).width > width) lines.push([w]);
    else last.push(w);
  }
  return lines;
}

interface Ink {
  size: number;
  color?: string;
  weight?: number;
  align?: CanvasTextAlign;
  /** break the text into lines of this width; the block is centred on `y` */
  width?: number;
}
/** Writes on a screen of a room. */
export function write(s: Screen, text: string, x: number, y: number, { size, color = "#2a2420", weight = 700, align = "center", width }: Ink) {
  const { g } = s;
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.fillStyle = color;
  const lines = width ? wrap(g, text.split(" "), width) : [[text]];
  lines.forEach((l, i) => g.fillText(l.join(" "), x, y + (i - (lines.length - 1) / 2) * size * 1.25));
}
export function clear(s: Screen, color: string) {
  s.g.fillStyle = color;
  s.g.fillRect(0, 0, s.W, s.H);
}

/** Things in a room that can be clicked. */
export interface Target {
  box: THREE.Box3;
  spot: UseId;
  item?: string;
}
/** `x0..x1` and so on are the corners in the room. */
export const target = (spot: UseId, a: [number, number, number], b: [number, number, number], item?: string): Target => ({
  box: new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)),
  spot,
  item,
});
export function pickFrom(targets: Target[]) {
  const ray = new THREE.Ray();
  const at = new THREE.Vector3();
  return (from: THREE.Vector3, dir: THREE.Vector3) => {
    ray.set(from, dir);
    let best: Target | null = null;
    let near = Infinity;
    for (const t of targets) {
      const d = ray.intersectBox(t.box, at)?.distanceTo(from) ?? Infinity;
      if (d < near) [best, near] = [t, d];
    }
    return best && { spot: best.spot, item: best.item };
  };
}

/** Floor, walls, windows, glass door and the big screen. Furniture goes into `k`, `glow` (lights) and `glass` before `finish()`. */
export function createShell(p: Palette, seed: number) {
  const group = new THREE.Group();
  const k = new Kit(seed);
  const glow = new Kit(seed + 1);
  const glass = new Kit(seed + 2);
  /** On the left wall, x runs from the front (-) to the back corner (+), and the wall is at z = -7. */
  const left = (fn: () => void) => k.at(0, 0, 0, Math.PI / 2, () => glow.at(0, 0, 0, Math.PI / 2, () => glass.at(0, 0, 0, Math.PI / 2, fn)));

  k.box(S * 2 + 1.2, 0.7, S * 2 + 1.2, "#aba39a", [0, -0.36, 0], { vary: 0 });
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) k.box(2, 0.06, 2, p.floor[(i + j) % 2], [-S + 1 + i * 2, 0, -S + 1 + j * 2], { vary: 0.01 });
  const H = 6.2;
  const wall = (color: string) => {
    k.box(S * 2, H, 0.3, color, [0, H / 2, -S - 0.15], { vary: 0 });
    k.box(S * 2, 0.5, 0.1, p.trim, [0, H - 0.25, -S + 0.04], { vary: 0 });
    k.box(S * 2 + 0.6, 0.18, 0.5, p.trimTop, [0, H + 0.08, -S - 0.15], { vary: 0 });
    k.box(S * 2, 0.34, 0.12, p.trim, [0, 0.19, -S + 0.05], { vary: 0 });
  };
  wall(p.back);
  for (const x of [-3.2, 3.65]) {
    k.box(0.5, H, 0.34, p.side, [x, H / 2, -S + 0.14], { vary: 0 });
    for (const y of [0.24, H - 0.24]) k.box(0.68, 0.5, 0.46, p.trim, [x, y, -S + 0.18], { vary: 0 });
  }
  k.box(0.4, H, 0.3, p.side, [S - 0.15, H / 2, -S + 0.12], { vary: 0 });
  left(() => {
    wall(p.side);
    k.box(0.4, H, 0.3, p.sideDark, [-S + 0.15, H / 2, -S + 0.12], { vary: 0 });
  });

  // low front walls and the glass door
  const front = (x0: number, x1: number, turn = 0) =>
    k.at(0, 0, 0, turn, () => {
      k.box(x1 - x0, 0.95, 0.36, p.side, [(x0 + x1) / 2, 0.45, S + 0.1], { vary: 0 });
      k.box(x1 - x0 + 0.1, 0.1, 0.46, p.sideTop, [(x0 + x1) / 2, 0.95, S + 0.1], { vary: 0 });
    });
  front(-S - 0.15, -1.0);
  front(1.8, S + 0.15);
  front(-S, S, Math.PI / 2);
  for (const x of [-0.95, 1.75]) k.box(0.24, 3.3, 0.36, p.side, [x, 1.65, S + 0.1], { vary: 0 });
  k.box(2.95, 0.26, 0.4, p.sideTop, [0.4, 3.35, S + 0.1], { vary: 0 });
  for (const x of [-0.75, 0.4, 1.55]) k.box(0.1, 3.1, 0.12, p.door, [x, 1.62, S + 0.1]);
  k.box(2.4, 0.1, 0.12, p.door, [0.4, 0.12, S + 0.1]);
  for (const x of [0.22, 0.58]) k.box(0.06, 0.7, 0.34, "#8a7f7a", [x, 1.6, S + 0.1]);
  glass.box(2.4, 3, 0.04, "#f3e6da", [0.4, 1.65, S + 0.1], { vary: 0 });
  k.box(3.2, 0.3, 1.4, "#aba39a", [0.4, -0.3, S + 1.2]);
  k.box(2.2, 0.05, 0.9, p.mat[0], [0.4, -0.12, S + 1.15]);
  k.box(1.9, 0.055, 0.6, p.mat[1], [0.4, -0.118, S + 1.15]);
  k.box(1.8, 0.06, 0.5, p.mat[0], [0.4, -0.116, S + 1.15]);

  // two arched windows on the left wall
  const arch = (r: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, h);
    s.absarc(0, h, r, 0, Math.PI, false);
    return s;
  };
  left(() => {
    for (const x of [-4.1, 3.6]) {
      k.add(plank(arch(0.98, 2.1), 0.12), p.frame, [x, 1.95, -S], { vary: 0 });
      glow.add(plank(arch(0.84, 2.08), 0.02), "#fff3d2", [x, 2.07, -S + 0.12], { vary: 0 });
      k.box(0.09, 2.95, 0.07, p.frame, [x, 3.5, -S + 0.16], { vary: 0 });
      for (const y of [2.75, 3.45, 4.15]) k.box(1.7, 0.08, 0.07, p.frame, [x, y, -S + 0.16], { vary: 0 });
      k.box(2.3, 0.16, 0.5, p.trim, [x, 1.88, -S + 0.2], { vary: 0 });
    }
  });

  // big screen and bars
  k.box(BIG.w + 0.24, BIG.h + 0.24, 0.1, BLACK, [BIG.x, BIG.y, -S + 0.07], { vary: 0 });
  for (const y of BAR.y) k.add(plank(pill(BAR.w + 0.14, BAR.h + 0.14), 0.08), BLACK, [BIG.x, y, -S + 0.02], { vary: 0 });
  const big = screen(BIG.w, BIG.h, 1040);
  big.mesh.position.set(BIG.x, BIG.y, -S + FRAME);
  group.add(big.mesh);
  const bars = BAR.y.map((y) => {
    const s = screen(BAR.w, BAR.h, 1200);
    s.mesh.geometry.dispose();
    // a pill has no picture coordinates of its own, so take them from the position
    const geo: THREE.BufferGeometry = new THREE.ShapeGeometry(pill(BAR.w, BAR.h), 8);
    const at = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / BAR.w + 0.5, at.getY(i) / BAR.h + 0.5);
    s.mesh.geometry = geo;
    s.mesh.position.set(BIG.x, y, -S + FRAME);
    group.add(s.mesh);
    return s;
  });

  return {
    group, k, glow, glass, left, big, bars,
    /** an empty text removes the line */
    setBar(i: number, text: string, bg = "#fffaf1", color = "#2a2420") {
      clear(bars[i], bg);
      if (text) write(bars[i], text, bars[i].W / 2, bars[i].H / 2 + 3, { size: 46, color });
      bars[i].done();
    },
    lamp(x: number, z: number) {
      const back = z < 0;
      k.box(back ? 0.14 : 0.7, 0.1, back ? 0.7 : 0.14, "#2b2230", [x - (back ? 0 : 0.25), 5.85, z - (back ? 0.25 : 0)]);
      k.cyl(0.018, 0.018, 0.6, 4, "#2b2230", [x, 5.55, z]);
      glow.cyl(0.13, 0.27, 0.32, 8, "#ffe6ac", [x, 5.12, z], { vary: 0.03 });
    },
    /** a plant in a clay pot */
    plant(x: number, z: number, size = 1) {
      k.cyl(0.42 * size, 0.3 * size, 0.7 * size, 9, "#b5643a", [x, 0.38 * size, z]);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const out = (0.3 + (i % 3) * 0.12) * size;
        k.ball(0.32 * size, i % 2 ? "#5b9a4b" : "#478541", [x + Math.sin(a) * out, (1.15 + (i % 4) * 0.2) * size, z + Math.cos(a) * out], { scale: [0.45, 1.3, 0.16], rot: [Math.cos(a) * 0.7, a, 0], vary: 0.1 });
      }
    },
    /** a round rug: rings of [radius, color], the biggest first */
    rug(x: number, z: number, rings: [number, string][]) {
      rings.forEach(([r, c], i) => k.cyl(r, r, 0.03, 28, c, [x, 0.045 + i * 0.008, z], { vary: 0.08 }));
    },
    /** a desk lamp on a table top at height `y`, bent towards +x */
    deskLamp(x: number, y: number, z: number) {
      k.cyl(0.17, 0.2, 0.06, 10, "#8f8a94", [x, y, z]);
      k.cyl(0.025, 0.025, 0.65, 5, "#8f8a94", [x - 0.05, y + 0.29, z], { rot: [0, 0, 0.18] });
      k.cyl(0.025, 0.025, 0.5, 5, "#8f8a94", [x + 0.09, y + 0.69, z - 0.08], { rot: [0.2, 0, -1.1] });
      k.cyl(0.07, 0.19, 0.24, 9, "#a39eaa", [x + 0.33, y + 0.72, z - 0.15], { rot: [0, 0, 0.35] });
      glow.cyl(0.15, 0.15, 0.02, 9, "#ffe9b0", [x + 0.37, y + 0.6, z - 0.15], { rot: [0, 0, 0.35], vary: 0 });
    },
    finish() {
      group.add(k.build(solid()));
      group.add(glow.build(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false));
      group.add(glass.build(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.1 }), false));
    },
  };
}
export type Shell = ReturnType<typeof createShell>;
