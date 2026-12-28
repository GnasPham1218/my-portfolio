import * as THREE from "three";
import { Kit, plank, seeded, solid } from "./kit";
import type { Now } from "./libraryData";
import type { Block, Circle, Spot } from "./places";
import { FONT, HALF as S, screen, type Room, type Screen } from "./room";

const BASE = import.meta.env.BASE_URL;
const WINE = "#8f2d55";
const WINE_DARK = "#7a2549";
const PURPLE = "#6f4a94";
const PURPLE_TOP = "#8460a8";
const CREAM = "#f0dfc2";
const SHELF = "#8a5a3c";
const SHELF_DARK = "#6d452d";
const WOOD = "#b87b4a";
const INK = "#2b2230";
const YELLOW = "#facc15";
const BOOKS = ["#4a6fa5", "#c2553d", "#3f7f78", "#7b4f96", "#d99a3c", "#8f2d55", "#5b7d4a", "#e0c9a0"];

const SPOTS: Spot[] = [
  { id: "screen", x: 0.3, z: -0.1, r: 1.7, action: "Watch with subtitles" },
  { id: "cards", x: -4.6, z: -4.2, r: 1.5, action: "Review 9 words" },
  { id: "mic", x: 5.1, z: -2.6, r: 1.5, action: "Hear the translation" },
  { id: "desk", x: 5.3, z: 2.0, r: 1.6, action: "Check the captions" },
  { id: "door", x: 0.4, z: 6.2, r: 1.0, action: "Back to town" },
];
const BLOCKS: Block[] = [
  { id: null, x: -6.4, z: 0.1, turn: 0, hw: 0.55, hd: 2.05, h: 4.4 },
  { id: null, x: -6.1, z: 5.1, turn: 0, hw: 0.7, hd: 1.7, h: 1.2 },
  { id: "desk", x: 3.6, z: 3.9, turn: 0, hw: 0.75, hd: 1.6, h: 2.2 },
  { id: "mic", x: 3.65, z: -5.75, turn: 0, hw: 0.15, hd: 1.25, h: 2.6 },
];
const CIRCLES: Circle[] = [
  { x: -2.2, z: -3.0, r: 0.8 },
  { x: -0.9, z: -1.5, r: 0.75 },
  { x: 1.5, z: -2.6, r: 0.75 },
  { x: 5.3, z: -4.3, r: 0.3 },
  { x: 6.0, z: -5.4, r: 0.4 },
  { x: 5.2, z: 4.0, r: 0.5 },
  { x: -6.0, z: -6.0, r: 0.5 },
  { x: -6.2, z: -2.75, r: 0.4 },
];

/** the video on the big screen, and the two subtitle bars below it */
const VIDEO = { x: 0.2, y: 3.97, w: 5.2, h: 2.925 };
const BAR = { w: 5.3, h: 0.46, y: [2.05, 1.48] };
const FRAME = 0.13;
const BOARD = { x: -5.1, y: 3.35, step: 0.86, w: 0.78, h: 0.76 };

const SHOTS: Room["shots"] = {
  screen: { pos: [0, 0, 0], look: [VIDEO.x, 3.33, -S], fit: [5.6, 4.35] },
  cards: { pos: [-5.0, 3.5, -1.2], look: [-5.1, 3.3, -S], side: 1.35, back: 1.1, drop: 0.33 },
  mic: { pos: [4.9, 2.9, 1.6], look: [5.3, 2.5, -S], side: 2.5 },
  desk: { pos: [8.4, 3.1, 4.0], look: [3.4, 2.0, 3.9], side: 1.0 },
};
const STANDS: Room["stands"] = {
  screen: { x: 3.0, z: -1.6, heading: Math.PI + 0.5 },
  cards: { x: -6.2, z: -4.6, heading: Math.PI - 0.5 },
  mic: { x: 4.5, z: -3.9, heading: Math.PI / 2 + 0.6 },
  desk: { x: 4.9, z: 5.7, heading: -Math.PI / 2 - 0.5 },
};

export type CardState = "new" | "now" | "known" | "forgot";
export interface CardFace {
  state: CardState;
  word: string;
  vi: string;
}
export interface DeskView {
  /** the sentence in three parts, the doubtful word in the middle */
  before: string;
  word: string;
  after: string;
  state: "ask" | "fixed" | "kept";
  note: string;
}

/** A row of words in the middle, the first `lit` of them in another color. */
function row(s: Screen, words: string[], lit: number, y: number, size: number, on: string, off: string) {
  const { g, W } = s;
  g.textAlign = "left";
  g.textBaseline = "middle";
  const whole = words.join(" ");
  do g.font = `700 ${size--}px ${FONT}`;
  while (g.measureText(whole).width > W - 56);
  let x = (W - g.measureText(whole).width) / 2;
  words.forEach((w, i) => {
    g.fillStyle = i < lit ? on : off;
    g.fillText(w, x, y);
    x += g.measureText(`${w} `).width;
  });
}

/** Breaks words into lines that fit. */
function wrap(g: CanvasRenderingContext2D, words: string[], width: number) {
  const lines: string[][] = [[]];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last.length && g.measureText([...last, w].join(" ")).width > width) lines.push([w]);
    else last.push(w);
  }
  return lines;
}

function pill(w: number, h: number, inset = 0) {
  const s = new THREE.Shape();
  const r = h / 2 - inset;
  const x = w / 2 - h / 2;
  s.absarc(x, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.absarc(-x, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  return s;
}

export function createLibrary() {
  const group = new THREE.Group();
  const k = new Kit(401);
  const glow = new Kit(402);
  const glass = new Kit(403);
  const rand = seeded(77);

  // ── floor and walls ──
  k.box(S * 2 + 1.2, 0.7, S * 2 + 1.2, "#aba39a", [0, -0.36, 0], { vary: 0 });
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 7; j++) k.box(2, 0.06, 2, (i + j) % 2 ? "#d9c8d2" : "#ecdcc6", [-S + 1 + i * 2, 0, -S + 1 + j * 2], { vary: 0.01 });
  const H = 6.2;
  const wall = (color: string) => {
    k.box(S * 2, H, 0.3, color, [0, H / 2, -S - 0.15], { vary: 0 });
    k.box(S * 2, 0.5, 0.1, PURPLE, [0, H - 0.25, -S + 0.04], { vary: 0 });
    k.box(S * 2 + 0.6, 0.18, 0.5, PURPLE_TOP, [0, H + 0.08, -S - 0.15], { vary: 0 });
    k.box(S * 2, 0.34, 0.12, PURPLE, [0, 0.19, -S + 0.05], { vary: 0 });
  };
  wall(CREAM);
  for (const x of [-3.2, 3.65]) {
    k.box(0.5, H, 0.34, WINE, [x, H / 2, -S + 0.14], { vary: 0 });
    for (const y of [0.24, H - 0.24]) k.box(0.68, 0.5, 0.46, PURPLE, [x, y, -S + 0.18], { vary: 0 });
  }
  k.box(0.4, H, 0.3, WINE, [S - 0.15, H / 2, -S + 0.12], { vary: 0 });
  k.at(0, 0, 0, Math.PI / 2, () => {
    wall(WINE);
    k.box(0.4, H, 0.3, WINE_DARK, [-S + 0.15, H / 2, -S + 0.12], { vary: 0 });
  });
  // low front walls and the glass door
  const front = (x0: number, x1: number, turn = 0) =>
    k.at(0, 0, 0, turn, () => {
      k.box(x1 - x0, 0.95, 0.36, WINE, [(x0 + x1) / 2, 0.45, S + 0.1], { vary: 0 });
      k.box(x1 - x0 + 0.1, 0.1, 0.46, "#ab4a72", [(x0 + x1) / 2, 0.95, S + 0.1], { vary: 0 });
    });
  front(-S - 0.15, -1.0);
  front(1.8, S + 0.15);
  front(-S, S, Math.PI / 2);
  for (const x of [-0.95, 1.75]) k.box(0.24, 3.3, 0.36, WINE, [x, 1.65, S + 0.1], { vary: 0 });
  k.box(2.95, 0.26, 0.4, "#ab4a72", [0.4, 3.35, S + 0.1], { vary: 0 });
  for (const x of [-0.75, 0.4, 1.55]) k.box(0.1, 3.1, 0.12, "#f4e8d8", [x, 1.62, S + 0.1]);
  k.box(2.4, 0.1, 0.12, "#f4e8d8", [0.4, 0.12, S + 0.1]);
  for (const x of [0.22, 0.58]) k.box(0.06, 0.7, 0.34, "#8a7f7a", [x, 1.6, S + 0.1]);
  glass.box(2.4, 3, 0.04, "#f3e6da", [0.4, 1.65, S + 0.1], { vary: 0 });
  k.box(3.2, 0.3, 1.4, "#aba39a", [0.4, -0.3, S + 1.2]);
  k.box(2.2, 0.05, 0.9, "#6b4358", [0.4, -0.12, S + 1.15]);
  k.box(1.9, 0.055, 0.6, "#c99a5b", [0.4, -0.118, S + 1.15]);
  k.box(1.8, 0.06, 0.5, "#6b4358", [0.4, -0.116, S + 1.15]);

  // ── left wall: two arched windows, shelves, counter ──
  const arch = (r: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-r, 0);
    s.lineTo(r, 0);
    s.lineTo(r, h);
    s.absarc(0, h, r, 0, Math.PI, false);
    return s;
  };
  // on this wall, x runs from the front (-) to the back corner (+)
  k.at(0, 0, 0, Math.PI / 2, () => glow.at(0, 0, 0, Math.PI / 2, () => {
    for (const x of [-4.1, 3.6]) {
      k.add(plank(arch(0.98, 2.1), 0.12), "#e9d9bd", [x, 1.95, -S], { vary: 0 });
      glow.add(plank(arch(0.84, 2.08), 0.02), "#fff3d2", [x, 2.07, -S + 0.12], { vary: 0 });
      k.box(0.09, 2.95, 0.07, "#e9d9bd", [x, 3.5, -S + 0.16], { vary: 0 });
      for (const y of [2.75, 3.45, 4.15]) k.box(1.7, 0.08, 0.07, "#e9d9bd", [x, y, -S + 0.16], { vary: 0 });
      k.box(2.3, 0.16, 0.5, PURPLE, [x, 1.88, -S + 0.2], { vary: 0 });
    }
    k.box(0.85, 1.1, 0.1, WOOD, [-6.1, 3.0, -S + 0.06]);
    k.box(0.65, 0.9, 0.12, "#f3e8d6", [-6.1, 3.0, -S + 0.07], { vary: 0 });
    // two bookcases
    for (const x of [-1.1, 0.9]) {
      k.box(1.96, 4.3, 0.1, SHELF_DARK, [x, 2.15, -S + 0.08]);
      for (const e of [-0.95, 0.95]) k.box(0.1, 4.3, 1, SHELF, [x + e, 2.15, -S + 0.5]);
      for (let i = 0; i < 6; i++) k.box(1.96, 0.1, 1, SHELF, [x, 0.12 + i * 0.83, -S + 0.5]);
      for (let i = 0; i < 5; i++) {
        let at = x - 0.86;
        while (at < x + 0.72) {
          const w = 0.09 + rand() * 0.09;
          const h = 0.46 + rand() * 0.2;
          if (rand() < 0.08) {
            // a small pile lying down
            for (let p = 0; p < 3; p++) k.box(0.5, 0.1, 0.55, BOOKS[Math.floor(rand() * 8)], [at + 0.26, 0.23 + i * 0.83 + p * 0.1, -S + 0.6]);
            at += 0.56;
            continue;
          }
          k.box(w, h, 0.6, BOOKS[Math.floor(rand() * 8)], [at + w / 2, 0.17 + i * 0.83 + h / 2, -S + 0.6], { rot: [0, 0, rand() < 0.12 ? -0.14 : 0] });
          at += w + 0.012;
        }
      }
    }
    // counter with a plant and books
    k.box(3.3, 1.05, 1.15, WOOD, [-5.1, 0.55, -S + 0.85]);
    k.box(3.45, 0.12, 1.3, "#c98d58", [-5.1, 1.12, -S + 0.87]);
    k.cyl(0.17, 0.13, 0.28, 8, "#f3ede4", [-6.3, 1.32, -S + 0.75]);
    for (let i = 0; i < 7; i++) k.cyl(0, 0.05, 0.42, 4, "#5d9443", [-6.3 + Math.sin(i) * 0.08, 1.62, -S + 0.75 + Math.cos(i) * 0.08], { rot: [Math.cos(i) * 0.4, 0, -Math.sin(i) * 0.4] });
    ["#c2553d", "#e9dfd0", "#3f7f78", "#7b4f96"].forEach((c, i) => k.box(0.11, 0.5 - (i % 2) * 0.06, 0.4, c, [-5.6 + i * 0.12, 1.43, -S + 0.75]));
    k.box(0.55, 0.11, 0.42, "#e0a93a", [-4.2, 1.24, -S + 0.95], { rot: [0, 0.3, 0] });
    k.box(0.5, 0.09, 0.38, "#f2cf63", [-4.2, 1.34, -S + 0.95], { rot: [0, 0.1, 0] });
  }));
  k.cyl(0.4, 0.3, 0.8, 4, "#94603f", [-6.2, 0.42, -2.75], { rot: [0, Math.PI / 4, 0] });
  k.cyl(0.33, 0.33, 0.02, 4, "#54341f", [-6.2, 0.82, -2.75], { rot: [0, Math.PI / 4, 0] });
  // plant in the corner
  k.cyl(0.42, 0.3, 0.7, 9, "#b5643a", [-6.0, 0.38, -6.0]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const out = 0.3 + (i % 3) * 0.12;
    k.ball(0.32, i % 2 ? "#5b9a4b" : "#478541", [-6.0 + Math.sin(a) * out, 1.15 + (i % 4) * 0.2, -6.0 + Math.cos(a) * out], { scale: [0.45, 1.3, 0.16], rot: [Math.cos(a) * 0.7, a, 0], vary: 0.1 });
  }

  // ── rug and bean bags ──
  const rug: [number, string][] = [[3.0, "#8d6478"], [2.6, "#c9aeb0"], [2.35, "#9a7186"], [1.5, "#d3bab6"], [1.3, "#8d6478"]];
  rug.forEach(([r, c], i) => k.cyl(r, r, 0.03, 28, c, [-0.4, 0.045 + i * 0.008, -2.5], { vary: 0.08 }));
  const bag = (x: number, z: number, turn: number, color: string, size: number) =>
    k.at(x, 0, z, turn, () => {
      k.ball(0.82 * size, color, [0, 0.42 * size, 0.05], { scale: [1, 0.62, 1], detail: 1, vary: 0.09 });
      k.ball(0.6 * size, color, [0, 0.86 * size, -0.32], { scale: [1.05, 0.95, 0.62], detail: 1, vary: 0.09 });
    });
  // their backs are turned to the door, so whoever sits down looks at the screen
  bag(-2.2, -3.0, Math.PI - 0.5, "#e5ae35", 1.12);
  bag(-0.9, -1.5, Math.PI - 0.15, "#c23b5c", 1);
  bag(1.5, -2.6, Math.PI + 0.35, "#74499a", 1);

  // ── big screen with two subtitle bars, and the board ──
  k.box(VIDEO.w + 0.24, VIDEO.h + 0.24, 0.1, "#2f2a2c", [VIDEO.x, VIDEO.y, -S + 0.07], { vary: 0 });
  for (const y of BAR.y) k.add(plank(pill(BAR.w + 0.14, BAR.h + 0.14), 0.08), "#2f2a2c", [VIDEO.x, y, -S + 0.02], { vary: 0 });
  const boardW = BOARD.step * 3 + 0.2;
  k.box(boardW + 0.24, boardW + 0.24, 0.1, SHELF, [BOARD.x, BOARD.y, -S + 0.06]);
  k.box(boardW, boardW, 0.12, "#c89562", [BOARD.x, BOARD.y, -S + 0.07], { vary: 0 });

  // ── recording corner ──
  k.box(0.16, 2.7, 2.4, WOOD, [3.62, 1.35, -5.8]);
  const foam = (x: number, y: number, z: number, side: boolean) =>
    k.cyl(0, 0.2, 0.16, 4, (Math.round((y + x + z) * 3) & 1) ? "#3b3640" : "#46404c", [x, y, z], { rot: side ? [Math.PI / 4, 0, -Math.PI / 2] : [Math.PI / 2, Math.PI / 4, 0] });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) if (j < 5 + i / 2) foam(3.78, 0.3 + j * 0.28, -4.75 - i * 0.28, true);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) if (j < 5 - ((i * 7) % 4) || i < 3) foam(3.98 + i * 0.28, 0.55 + j * 0.28, -S + 0.08, false);
  k.box(2.2, 1.36, 0.12, "#2f2a2c", [5.35, 3.35, -S + 0.08], { vary: 0 });
  // microphone
  k.cyl(0.36, 0.4, 0.07, 14, INK, [5.3, 0.07, -4.3]);
  k.cyl(0.035, 0.035, 1.75, 6, "#4a4450", [5.3, 0.95, -4.3]);
  k.cyl(0.028, 0.028, 0.5, 6, "#4a4450", [5.17, 1.9, -4.3], { rot: [0, 0, 0.9] });
  k.cyl(0.13, 0.11, 0.3, 10, "#8f8a94", [5.0, 2.08, -4.3]);
  k.ball(0.135, "#b9b4bd", [5.0, 2.27, -4.3], { vary: 0.12 });
  k.cyl(0.24, 0.24, 0.02, 14, "#57505e", [5.0, 2.2, -3.98], { rot: [Math.PI / 2, 0, 0] });
  // stool
  k.cyl(0.38, 0.38, 0.13, 12, "#6f4560", [6.0, 1.02, -5.4]);
  for (const a of [0.8, 2.36, 3.93, 5.5]) k.box(0.07, 1.0, 0.07, "#5b3b46", [6.0 + Math.sin(a) * 0.24, 0.5, -5.4 + Math.cos(a) * 0.24], { rot: [Math.cos(a) * -0.12, 0, Math.sin(a) * 0.12] });

  // ── desk: the monitor looks to the open side ──
  k.box(1.45, 0.1, 3.2, "#c98d58", [3.6, 1.15, 3.9]);
  k.box(1.25, 1.05, 0.85, WOOD, [3.6, 0.58, 5.0]);
  for (const y of [0.3, 0.62, 0.94]) {
    k.box(0.04, 0.26, 0.7, "#a56b3e", [4.24, y, 5.0]);
    k.box(0.05, 0.05, 0.2, "#e0b070", [4.27, y, 5.0]);
  }
  k.box(1.25, 1.05, 0.12, WOOD, [3.6, 0.58, 2.45]);
  k.box(0.1, 1.12, 1.94, "#dcd8de", [3.28, 2.13, 3.8], { vary: 0 });
  k.box(0.12, 0.5, 0.14, "#b9b4bd", [3.2, 1.42, 3.8]);
  k.box(0.45, 0.05, 0.7, "#c9c5ce", [3.25, 1.23, 3.8]);
  k.box(0.32, 0.05, 1.0, "#efeaf0", [3.98, 1.23, 3.75]);
  k.box(0.2, 0.06, 0.14, "#efeaf0", [4.0, 1.23, 3.05]);
  k.box(0.42, 0.09, 0.5, "#7b4f96", [3.6, 1.25, 2.65], { rot: [0, 0.3, 0] });
  k.add(new THREE.TorusGeometry(0.19, 0.045, 6, 14, Math.PI * 1.25), "#3b3640", [4.0, 1.25, 4.72], { rot: [Math.PI / 2, 0, 0.4] });
  for (const z of [4.55, 4.9]) k.cyl(0.1, 0.1, 0.09, 9, "#3b3640", [3.9, 1.27, z]);
  k.cyl(0.17, 0.2, 0.06, 10, "#8f8a94", [3.35, 1.23, 5.2]);
  k.cyl(0.025, 0.025, 0.65, 5, "#8f8a94", [3.3, 1.52, 5.2], { rot: [0, 0, 0.18] });
  k.cyl(0.025, 0.025, 0.5, 5, "#8f8a94", [3.44, 1.92, 5.12], { rot: [0.2, 0, -1.1] });
  k.cyl(0.07, 0.19, 0.24, 9, "#a39eaa", [3.68, 1.95, 5.05], { rot: [0, 0, 0.35] });
  glow.cyl(0.15, 0.15, 0.02, 9, "#ffe9b0", [3.72, 1.83, 5.05], { rot: [0, 0, 0.35], vary: 0 });
  // chair
  k.box(0.85, 0.12, 0.85, "#74506a", [5.2, 0.78, 4.0]);
  k.box(0.1, 0.62, 0.8, "#74506a", [5.6, 1.4, 4.0], { rot: [0, 0, -0.1] });
  for (const z of [-0.33, 0.33]) {
    k.box(0.08, 0.78, 0.08, SHELF_DARK, [4.85, 0.39, 4.0 + z]);
    k.box(0.08, 1.5, 0.08, SHELF_DARK, [5.56, 0.75, 4.0 + z], { rot: [0, 0, -0.06] });
  }

  // ── hanging lamps ──
  for (const [x, z] of [[-5.1, -6.4], [5.4, -6.4], [-6.4, 5.9]]) {
    k.box(z < 0 ? 0.14 : 0.7, 0.1, z < 0 ? 0.7 : 0.14, INK, [x - (z < 0 ? 0 : 0.25), 5.85, z - (z < 0 ? 0.25 : 0)]);
    k.cyl(0.018, 0.018, 0.6, 4, INK, [x, 5.55, z]);
    glow.cyl(0.13, 0.27, 0.32, 8, "#ffe6ac", [x, 5.12, z], { vary: 0.03 });
  }

  group.add(k.build(solid()));
  group.add(glow.build(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false));
  group.add(glass.build(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.1 }), false));

  // ── pictures ──
  const video = screen(VIDEO.w, VIDEO.h, 1040);
  video.mesh.position.set(VIDEO.x, VIDEO.y, -S + FRAME);
  group.add(video.mesh);
  const still = new Image();
  const drawStill = () => {
    video.g.fillStyle = "#1d1424";
    video.g.fillRect(0, 0, video.W, video.H);
    if (still.complete && still.naturalWidth) video.g.drawImage(still, 0, 0, video.W, video.H);
    video.done();
  };
  drawStill();
  still.onload = drawStill;
  still.src = `${BASE}world/ocean.jpg`;

  const bars = BAR.y.map((y) => {
    const s = screen(BAR.w, BAR.h, 1200);
    s.mesh.geometry.dispose();
    // a pill has no picture coordinates of its own, so take them from the position
    const geo: THREE.BufferGeometry = new THREE.ShapeGeometry(pill(BAR.w, BAR.h), 8);
    const at = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / BAR.w + 0.5, at.getY(i) / BAR.h + 0.5);
    s.mesh.geometry = geo;
    s.mesh.position.set(VIDEO.x, y, -S + FRAME);
    group.add(s.mesh);
    return s;
  });
  let barKey = "";
  const setBar = (i: number, words: string[], lit: number, on: string) => {
    const s = bars[i];
    s.g.fillStyle = words.length ? INK : "#f7f1e8";
    s.g.fillRect(0, 0, s.W, s.H);
    if (words.length) row(s, words, lit, s.H / 2 + 3, i ? 42 : 46, on, "#ffffff");
    s.done();
  };
  const setSubtitle = (now: Now | null, mode: "both" | "vi" | "source") => {
    const key = now ? `${mode}${now.said}/${now.viSaid}/${now.source[0]}${now.vi[0]}${now.source.length}` : "none";
    if (key === barKey) return;
    barKey = key;
    setBar(0, now ? (mode === "source" ? now.source : now.vi) : [], mode === "source" ? (now?.said ?? 0) : (now?.viSaid ?? 0), YELLOW);
    setBar(1, now && mode === "both" ? now.source : [], now?.said ?? 0, YELLOW);
  };
  setSubtitle(null, "both");

  const cards = Array.from({ length: 9 }, (_, i) => {
    const s = screen(BOARD.w, BOARD.h, 256);
    s.mesh.position.set(BOARD.x + ((i % 3) - 1) * BOARD.step, BOARD.y + (1 - Math.floor(i / 3)) * BOARD.step, -S + 0.15);
    s.mesh.rotation.z = (rand() - 0.5) * 0.05;
    group.add(s.mesh);
    return s;
  });
  const setCards = (faces: CardFace[]) =>
    cards.forEach((s, i) => {
      const { g, W, H: h } = s;
      const { state, word, vi } = faces[i] ?? { state: "new", word: "", vi: "" };
      g.fillStyle = { new: "#fffaf1", now: "#ffe89a", known: "#d9efcf", forgot: "#f8d3cf" }[state];
      g.fillRect(0, 0, W, h);
      g.fillStyle = "#c2553d";
      g.beginPath();
      g.arc(W / 2, 22, 11, 0, 7);
      g.fill();
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = INK;
      if (!word) {
        g.font = `800 92px ${FONT}`;
        g.fillText(state === "now" ? "?" : String(i + 1), W / 2, h / 2 + 14);
      } else {
        const block = (text: string, size: number, weight: number, y: number) => {
          g.font = `${weight} ${size}px ${FONT}`;
          wrap(g, text.split(" "), W - 24).forEach((l, n) => g.fillText(l.join(" "), W / 2, y + n * size * 1.12));
        };
        block(word, 36, 800, 68);
        block(vi, 26, 600, 168);
      }
      s.done();
    });
  setCards([]);

  const monitor = screen(1.8, 0.98, 900);
  monitor.mesh.position.set(3.34, 2.15, 3.8);
  monitor.mesh.rotation.y = Math.PI / 2;
  const tv = screen(2.0, 1.16, 900);
  tv.mesh.position.set(5.35, 3.35, -S + 0.15);
  group.add(monitor.mesh, tv.mesh);
  const title = (s: Screen, text: string, color = "#ffffff") => {
    s.g.textAlign = "center";
    s.g.textBaseline = "middle";
    s.g.fillStyle = color;
    s.g.font = `700 32px ${FONT}`;
    s.g.fillText(text, s.W / 2, 56);
  };
  const fill = (s: Screen) => {
    const sky = s.g.createLinearGradient(0, 0, s.W, s.H);
    sky.addColorStop(0, "#3b1a78");
    sky.addColorStop(1, "#a81b75");
    s.g.fillStyle = sky;
    s.g.fillRect(0, 0, s.W, s.H);
  };
  const setDesk = (view: DeskView | null) => {
    const { g, W, H: h } = monitor;
    if (!view) {
      fill(monitor);
      title(monitor, "meSub");
      row(monitor, ["Which", "words", "were", "misheard?"], 0, h / 2 + 10, 62, YELLOW, "#ffffff");
      monitor.done();
      return;
    }
    g.fillStyle = "#fffaf6";
    g.fillRect(0, 0, W, h);
    title(monitor, view.note, "#6b5a66");
    g.font = `700 50px ${FONT}`;
    // the doubtful word can be two words, and has a full stop glued to it at the end of a sentence
    const parts = [
      ...view.before.split(" ").filter(Boolean).map((text) => ({ text, hot: false })),
      ...view.word.split(" ").map((text) => ({ text, hot: true })),
      ...view.after.split(" ").filter(Boolean).map((text) => ({ text, hot: false })),
    ];
    const lines: (typeof parts)[] = [[]];
    let width = 0;
    for (const p of parts) {
      const w = g.measureText(`${p.text} `).width;
      if (width + w > W - 100) {
        lines.push([]);
        width = 0;
      }
      lines[lines.length - 1].push(p);
      width += w;
    }
    g.textAlign = "left";
    lines.forEach((l, n) => {
      let x = (W - g.measureText(l.map((p) => p.text).join(" ")).width) / 2;
      const y = h / 2 + 26 + (n - (lines.length - 1) / 2) * 74;
      for (const p of l) {
        const w = g.measureText(p.text).width;
        if (p.hot) {
          g.fillStyle = { ask: "#ffe07a", fixed: "#bfe6b0", kept: "#d5dcec" }[view.state];
          g.fillRect(x - 6, y - 34, w + 12, 66);
        }
        g.fillStyle = INK;
        g.fillText(p.text, x, y + 2);
        x += w + g.measureText(" ").width;
      }
    });
    monitor.done();
  };
  setDesk(null);

  let micKey = "";
  /** `lit` words have been read; null is the resting picture */
  const setMic = (words: string[] | null, lit: number) => {
    const key = words ? `${lit}${words.join(" ")}` : "none";
    if (key === micKey) return;
    micKey = key;
    fill(tv);
    if (!words) row(tv, ["Read", "aloud", "in", "Vietnamese"], 0, tv.H / 2 + 6, 58, YELLOW, "#ffffff");
    else {
      tv.g.font = `700 60px ${FONT}`;
      const lines = wrap(tv.g, words, tv.W - 110);
      let passed = 0;
      lines.forEach((l, n) => {
        const y = tv.H / 2 + 4 + (n - (lines.length - 1) / 2) * 86;
        // every line keeps the same size: `row` only shrinks text that is too wide
        row(tv, l, lit - passed, y, 60, YELLOW, "rgba(255,255,255,.85)");
        passed += l.length;
      });
    }
    tv.done();
  };
  setMic(null, 0);

  const room: Room = {
    place: "mesub",
    group,
    spots: SPOTS,
    blocks: BLOCKS,
    circles: CIRCLES,
    shots: SHOTS,
    stands: STANDS,
    pick(from, dir) {
      const d = (-S + 0.14 - from.z) / dir.z;
      if (!(d > 0)) return null;
      const x = from.x + dir.x * d;
      const y = from.y + dir.y * d;
      const col = Math.round((x - BOARD.x) / BOARD.step) + 1;
      const line = 1 - Math.round((y - BOARD.y) / BOARD.step);
      if (col >= 0 && col < 3 && line >= 0 && line < 3) return { spot: "cards", item: String(line * 3 + col) };
      if (Math.abs(x - VIDEO.x) < VIDEO.w / 2 && y > 1.2 && y < 5.6) return { spot: "screen" };
      return x > 3.9 && y > 0.4 && y < 4.1 ? { spot: "mic" } : null;
    },
    reset() {
      setSubtitle(null, "both");
      setDesk(null);
      setMic(null, 0);
      setCards([]);
    },
    update() {},
  };
  const corner = (x: number, y: number) => new THREE.Vector3(VIDEO.x + (x * VIDEO.w) / 2, VIDEO.y + (y * VIDEO.h) / 2, -S + FRAME);
  return { ...room, setSubtitle, setCards, setDesk, setMic, /** top left and bottom right corner of the video */ picture: [corner(-1, 1), corner(1, -1)] };
}
