import * as THREE from "three";
import { ARCH, type NodeId } from "../data";
import { createBot, type BotMood } from "./bot";
import { FOODS, totals, type FoodId, type Plate } from "./gymData";
import { Kit, plank, roundedRect, solid } from "./kit";
import type { Block, Circle, Spot, SpotId } from "./places";
import { RULES, type Workout } from "./workout";

const BASE = import.meta.env.BASE_URL;
const S = 7; // half size of the room
const BLUE = "#3f7fb8";
const BLUE_TOP = "#6aa3d2";
const WALL = "#e3e8ee";
const ORANGE = "#e58a45";
const WOOD = "#d3a06a";
const STEEL = "#9da4ab";
const BLACK = "#33383e";

export const GYM_SPOTS: Spot[] = [
  { id: "mat", x: 0, z: 0.2, r: 1.9, action: "Work out" },
  { id: "bot", x: 2.7, z: 2.6, r: 1.7, action: "Ask MBotFit" },
  { id: "food", x: 4.9, z: -2.4, r: 1.7, action: "Weigh your food" },
  { id: "wall", x: -4.4, z: 4.2, r: 1.8, action: "See how MAIFit is built" },
  { id: "door", x: 0.4, z: 6.2, r: 1.0, action: "Back to town" },
];

export const GYM_BLOCKS: Block[] = [
  { id: "wall", x: -6.2, z: 4, turn: 0, hw: 0.55, hd: 1.75, h: 5 },
  { id: null, x: -4.4, z: -1.7, turn: 0, hw: 1.5, hd: 1.5, h: 3.4 },
  { id: null, x: -4.9, z: -6.1, turn: 0, hw: 1.1, hd: 0.6, h: 2.4 },
  { id: "food", x: 5.2, z: -4.6, turn: 0, hw: 1.7, hd: 0.55, h: 1.5 },
  { id: "food", x: 5.2, z: -6.3, turn: 0, hw: 1.7, hd: 0.6, h: 1.5 },
  { id: null, x: 3, z: 6.1, turn: 0, hw: 1.3, hd: 0.4, h: 0.7 },
];
export const GYM_CIRCLES: Circle[] = [
  { x: 0, z: -3.5, r: 0.5 },
  { x: 4.5, z: 3.4, r: 1.35 },
  { x: 3.1, z: -3.6, r: 0.35 },
  { x: 6.5, z: -3.6, r: 0.35 },
];

/** Camera position and target while something is being used; `side` moves the picture away from the panel. */
export const GYM_SHOTS: Record<Exclude<SpotId, "door">, { pos: [number, number, number]; look: [number, number, number]; side: number }> = {
  mat: { pos: [6.9, 3.3, 1.9], look: [0.0, 1.35, -2.5], side: 0 },
  bot: { pos: [0.4, 2.3, 6.6], look: [4.5, 1.55, 3.4], side: 1.4 },
  food: { pos: [4.9, 3.9, 0.2], look: [4.9, 1.25, -4.9], side: 1.7 },
  wall: { pos: [1.6, 3.7, 3.9], look: [-6.8, 3.0, 3.9], side: 1.9 },
};

const NODE_AT: Record<NodeId, [number, number]> = {
  // [along the wall (z), height]
  react: [6.05, 4.35], nginx: [4.65, 4.35], spring: [3.25, 4.35], pg: [1.85, 4.35], ollama: [4.65, 2.95], gemini: [3.25, 2.95], payos: [1.85, 2.95],
};
const LINKS: [NodeId, NodeId][] = [["react", "nginx"], ["nginx", "spring"], ["spring", "pg"], ["spring", "ollama"], ["spring", "gemini"], ["spring", "payos"]];

// ─── Canvas screens ──────────────────────────────────────────────────────────
const FONT = `"Be Vietnam Pro", system-ui, sans-serif`;
function screen(w: number, h: number, pw: number) {
  const c = document.createElement("canvas");
  c.width = pw;
  c.height = Math.round((pw * h) / w);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  return { g: c.getContext("2d")!, W: c.width, H: c.height, mesh, done: () => (map.needsUpdate = true) };
}

// ─── Food models, each about the size of one portion, resting on y = 0 ───────
function foodModel(id: FoodId, mat: THREE.Material) {
  const k = new Kit(FOODS.findIndex((f) => f.id === id) + 200);
  if (id === "rice") {
    k.cyl(0.27, 0.16, 0.13, 12, "#3f7fb8", [0, 0.065, 0]);
    k.ball(0.235, "#fbf8f0", [0, 0.13, 0], { scale: [1, 0.55, 1], vary: 0.04 });
  } else if (id === "egg") {
    for (const s of [-1, 1]) {
      k.ball(0.12, "#fffdf6", [s * 0.13, 0.05, 0], { scale: [0.85, 0.5, 1.1], vary: 0.02 });
      k.cyl(0.055, 0.055, 0.02, 9, "#f4b63a", [s * 0.13, 0.108, 0.01]);
    }
  } else if (id === "chicken") {
    k.ball(0.2, "#d99a5b", [0, 0.07, 0], { scale: [1.35, 0.42, 0.8], vary: 0.07 });
    for (const x of [-0.14, 0, 0.14]) k.box(0.03, 0.02, 0.24, "#8a5426", [x, 0.148 - Math.abs(x) * 0.12, 0], { rot: [0, 0.5, 0] });
  } else if (id === "broccoli") {
    for (const [x, z] of [[-0.12, 0.05], [0.12, 0.06], [0, -0.1]]) {
      k.cyl(0.035, 0.05, 0.13, 5, "#a9c777", [x, 0.065, z]);
      k.ball(0.1, "#5f9a3b", [x, 0.17, z], { vary: 0.14 });
      k.ball(0.065, "#6eab46", [x + 0.06, 0.15, z + 0.04], { vary: 0.14 });
    }
  } else if (id === "carrot") {
    for (const z of [-0.09, 0.07]) {
      k.cyl(0.06, 0.012, 0.42, 6, "#ee7f28", [0, 0.055, z], { rot: [0, z, Math.PI / 2 + 0.06], vary: 0.07 });
      k.cyl(0, 0.045, 0.16, 5, "#6a9c3a", [-0.27, 0.07, z], { rot: [0, 0, Math.PI / 2] });
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      k.cyl(0.055, 0.055, 0.14, 6, "#f3cf46", [Math.sin(a) * 0.26, 0.06, Math.cos(a) * 0.26 - 0.2], { rot: [0, a, Math.PI / 2], vary: 0.04 });
    }
    for (const a of [-1.05, 1.05]) k.ball(0.035, "#6b4a22", [Math.sin(a) * 0.27, 0.06, Math.cos(a) * 0.27 - 0.2]);
  }
  return k.build(mat);
}

const COUNTER = 1.18;
const SCALE_AT = new THREE.Vector3(4.9, COUNTER, -4.5);
const SHELF: Record<FoodId, [number, number]> = { rice: [3.75, -4.75], egg: [3.8, -4.2], chicken: [4.35, -6.2], broccoli: [5.95, -4.75], carrot: [6.0, -4.2], banana: [5.35, -6.2] };
const ON_SCALE: Record<FoodId, [number, number]> = { rice: [-0.17, -0.12], egg: [0.2, 0.18], chicken: [0.2, -0.17], broccoli: [-0.22, 0.2], carrot: [0.0, 0.3], banana: [0.02, -0.36] };

export function createGym() {
  const group = new THREE.Group();
  const k = new Kit(301);
  const glow = new Kit(302);
  const glass = new Kit(303);

  // ── floor and walls ──
  k.box(S * 2 + 1.2, 0.7, S * 2 + 1.2, "#a9adb2", [0, -0.36, 0], { vary: 0 });
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 10; j++) k.box(1.37, 0.06, 1.37, (i + j) % 2 ? "#b3bfca" : "#bac5cf", [-S + 0.7 + i * 1.4, 0, -S + 0.7 + j * 1.4], { vary: 0.012 });
  const H = 6.2;
  /** draws a wall that runs along x at z = -S; used twice */
  const backWall = (posts: number[]) => {
    k.box(S * 2, H, 0.3, WALL, [0, H / 2, -S - 0.15], { vary: 0 });
    k.box(S * 2, 1.15, 0.1, BLUE, [0, H - 0.57, -S + 0.04], { vary: 0 });
    k.box(S * 2 + 0.6, 0.18, 0.5, BLUE_TOP, [0, H + 0.08, -S - 0.15], { vary: 0 });
    k.box(S * 2, 0.12, 0.13, ORANGE, [0, H - 1.22, -S + 0.05], { vary: 0 });
    k.box(S * 2, 0.32, 0.12, ORANGE, [0, 0.18, -S + 0.05], { vary: 0 });
    for (const x of posts) k.box(0.4, H, 0.3, BLUE, [x, H / 2, -S + 0.12], { vary: 0 });
  };
  backWall([-S + 0.1, -3, 3.35, S - 0.15]);
  k.at(0, 0, 0, Math.PI / 2, () => backWall([-S + 0.15, -1.05, S - 0.1]));
  for (const x of [-3, 3.35]) {
    k.box(0.4, 0.34, 1.7, "#c9ced3", [x, 5.35, -S + 1]);
    k.box(0.3, 0.26, 1.3, "#b7bdc3", [x, 4.95, -S + 0.62], { rot: [0.75, 0, 0] });
  }
  // low front walls and the glass door
  const front = (x0: number, x1: number, z: number, turn = 0) =>
    k.at(0, 0, 0, turn, () => {
      k.box(x1 - x0, 0.95, 0.36, BLUE, [(x0 + x1) / 2, 0.45, z], { vary: 0 });
      k.box(x1 - x0 + 0.1, 0.1, 0.46, BLUE_TOP, [(x0 + x1) / 2, 0.95, z], { vary: 0 });
    });
  front(-S - 0.15, -1.0, S + 0.1);
  front(1.8, S + 0.15, S + 0.1);
  front(-S, -S + 2.3, S + 0.1, Math.PI / 2);
  for (const x of [-0.95, 1.75]) k.box(0.24, 3.3, 0.36, BLUE, [x, 1.65, S + 0.1], { vary: 0 });
  k.box(2.95, 0.26, 0.4, BLUE_TOP, [0.4, 3.35, S + 0.1], { vary: 0 });
  for (const x of [-0.75, 0.4, 1.55]) k.box(0.1, 3.1, 0.12, "#eef2f5", [x, 1.62, S + 0.1]);
  k.box(2.4, 0.1, 0.12, "#eef2f5", [0.4, 0.12, S + 0.1]);
  for (const x of [0.22, 0.58]) k.box(0.06, 0.7, 0.34, "#5b636b", [x, 1.6, S + 0.1]);
  glass.box(2.4, 3, 0.04, "#cfeaf5", [0.4, 1.65, S + 0.1], { vary: 0 });
  k.box(3.2, 0.3, 1.4, "#a9adb2", [0.4, -0.3, S + 1.2]);
  k.box(2.2, 0.05, 0.9, "#6d747b", [0.4, -0.12, S + 1.15]);

  // ── mat and camera ──
  k.box(1.7, 0.07, 3.7, "#3f9bb0", [0, 0.05, 0.2], { vary: 0 });
  for (const z of [-1.2, 1.6]) k.box(1.7, 0.075, 0.14, ORANGE, [0, 0.052, z], { vary: 0 });
  k.at(0, 0, -3.5, 0, () => glow.at(0, 0, -3.5, 0, () => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      k.cyl(0.03, 0.03, 1.5, 5, STEEL, [Math.sin(a) * 0.28, 0.7, Math.cos(a) * 0.28], { rot: [Math.cos(a) * -0.38, 0, Math.sin(a) * 0.38] });
    }
    k.cyl(0.05, 0.05, 0.4, 6, BLACK, [0, 1.5, 0]);
    k.box(0.34, 0.36, 0.6, BLACK, [0, 1.85, 0]);
    k.cyl(0.13, 0.1, 0.3, 9, "#22262b", [0, 1.85, 0.42], { rot: [Math.PI / 2, 0, 0] });
    k.box(0.1, 0.1, 0.5, BLACK, [0, 2.13, -0.02]);
    glow.cyl(0.08, 0.08, 0.02, 9, "#6fc7ff", [0, 1.85, 0.58], { rot: [Math.PI / 2, 0, 0], vary: 0 });
    glow.ball(0.03, "#ff4a3a", [0.12, 2.0, 0.31], { vary: 0, detail: 0 });
  }));

  // ── weights ──
  k.at(-6.2, 0, 4, Math.PI / 2, () => {
    for (const x of [-1.65, 1.65]) for (const z of [-0.35, 0.35]) k.box(0.12, 1.5, 0.12, WOOD, [x, 0.72, z], { rot: [z * -0.25, 0, 0] });
    [0.5, 1.25].forEach((y, row) => {
      k.box(3.3, 0.08, 0.5, STEEL, [0, y, 0.1 - row * 0.2]);
      for (let i = 0; i < 6; i++) {
        const x = -1.35 + i * 0.54;
        k.cyl(0.045, 0.045, 0.5, 5, "#c5cbd0", [x, y + 0.2, 0.1 - row * 0.2], { rot: [Math.PI / 2, 0, 0] });
        for (const e of [-0.2, 0.2]) k.cyl(0.16, 0.16, 0.16, 6, BLACK, [x, y + 0.2, 0.1 - row * 0.2 + e], { rot: [Math.PI / 2, 0, 0] });
      }
    });
  });
  k.at(-4.4, 0, -1.7, Math.PI / 2, () => {
    for (const x of [-1, 1]) {
      k.box(0.2, 0.14, 2.6, STEEL, [x, 0.08, 0]);
      k.box(0.18, 3.1, 0.18, STEEL, [x, 1.6, -0.4]);
      k.box(0.18, 3.1, 0.18, STEEL, [x, 1.6, 0.5], { rot: [-0.14, 0, 0] });
      k.box(0.16, 0.2, 0.5, BLACK, [x, 1.9, 0.75]);
    }
    k.box(2.1, 0.16, 0.16, STEEL, [0, 3.1, -0.4]);
    k.cyl(0.05, 0.05, 3.7, 7, "#c5cbd0", [0, 2.1, 0.85], { rot: [0, 0, Math.PI / 2] });
    for (const s of [-1, 1]) {
      k.cyl(0.5, 0.5, 0.13, 14, BLACK, [s * 1.45, 2.1, 0.85], { rot: [0, 0, Math.PI / 2] });
      k.cyl(0.36, 0.36, 0.12, 14, "#444a51", [s * 1.6, 2.1, 0.85], { rot: [0, 0, Math.PI / 2] });
      k.cyl(0.14, 0.14, 0.13, 8, ORANGE, [s * 1.67, 2.1, 0.85], { rot: [0, 0, Math.PI / 2] });
    }
  });
  for (let i = 0; i < 3; i++) k.cyl(0.42, 0.42, 0.12, 14, i === 1 ? "#444a51" : BLACK, [-5.9, 0.1 + i * 0.12, 1.1]);

  // ── water, bin, clock, bench ──
  k.box(0.85, 1.6, 0.75, "#eef1f3", [-4.4, 0.8, -6.3]);
  k.box(0.5, 0.45, 0.06, "#aab2b9", [-4.4, 1.1, -5.9]);
  k.cyl(0.3, 0.3, 0.62, 12, "#8cc4e6", [-4.4, 1.95, -6.3]);
  k.cyl(0.32, 0.32, 0.07, 12, "#6eb0d9", [-4.4, 2.1, -6.3]);
  k.cyl(0.33, 0.27, 0.85, 12, "#9aa1a8", [-5.7, 0.45, -6.2]);
  k.cyl(0.58, 0.58, 0.12, 20, "#7b838b", [-4.7, 4.1, -S + 0.08], { rot: [Math.PI / 2, 0, 0] });
  k.cyl(0.48, 0.48, 0.13, 20, "#fbfbfa", [-4.7, 4.1, -S + 0.09], { rot: [Math.PI / 2, 0, 0], vary: 0 });
  k.box(0.05, 0.36, 0.02, BLACK, [-4.7, 4.26, -S + 0.17]);
  k.box(0.28, 0.05, 0.02, BLACK, [-4.57, 4.1, -S + 0.17]);
  k.box(2.5, 0.16, 0.65, "#4a4f55", [3, 0.62, 6.1]);
  for (const x of [2.1, 3.9]) k.box(0.14, 0.55, 0.5, STEEL, [x, 0.3, 6.1]);

  // ── food counter ──
  const counter = (x: number, z: number, w: number, d: number) => {
    k.box(w - 0.1, COUNTER - 0.12, d - 0.12, "#f1ece2", [x, (COUNTER - 0.12) / 2, z], { vary: 0.01 });
    k.box(w, 0.12, d, WOOD, [x, COUNTER - 0.06, z]);
    k.box(w - 0.05, 0.14, d - 0.05, ORANGE, [x, 0.08, z]);
  };
  counter(5.2, -4.55, 3.3, 1.15);
  counter(5.2, -6.35, 3.3, 1.1);
  counter(3.95, -5.45, 0.8, 0.75);
  for (const x of [4.6, 5.6, 6.4]) k.box(0.04, 0.6, 0.03, "#b89b78", [x, 0.6, -5.8]);
  k.box(0.5, 0.75, 0.5, "#4a4f55", [6.3, COUNTER + 0.37, -6.45]);
  k.cyl(0.13, 0.11, 0.3, 9, "#cfe6ee", [6.0, COUNTER + 0.15, -6.0]);
  k.cyl(0.15, 0.12, 0.26, 8, "#f3f0ea", [3.95, COUNTER + 0.13, -6.5]);
  for (let i = 0; i < 6; i++) k.cyl(0, 0.05, 0.4, 4, "#5d9443", [3.95 + Math.sin(i) * 0.07, COUNTER + 0.42, -6.5 + Math.cos(i) * 0.07], { rot: [Math.cos(i) * 0.4, 0, -Math.sin(i) * 0.4] });
  for (const x of [3.1, 6.5]) {
    k.cyl(0.32, 0.32, 0.1, 10, "#6e6a67", [x, 0.85, -3.6]);
    for (const a of [0.8, 2.36, 3.93, 5.5]) k.box(0.07, 0.85, 0.07, "#7c7874", [x + Math.sin(a) * 0.2, 0.42, -3.6 + Math.cos(a) * 0.2], { rot: [Math.cos(a) * -0.12, 0, Math.sin(a) * 0.12] });
  }
  // kitchen scale
  k.box(1.1, 0.12, 1.05, "#f4f6f7", [SCALE_AT.x, COUNTER + 0.06, SCALE_AT.z]);
  k.box(1.0, 0.2, 0.2, "#dfe4e8", [SCALE_AT.x, COUNTER + 0.08, SCALE_AT.z + 0.5], { rot: [-0.5, 0, 0] });
  k.cyl(0.5, 0.46, 0.05, 20, "#cdd3d8", [SCALE_AT.x, COUNTER + 0.15, SCALE_AT.z - 0.04]);

  // ── platform for MBotFit ──
  k.cyl(1.3, 1.4, 0.2, 8, "#5f676f", [4.5, 0.12, 3.4]);
  k.cyl(1.02, 1.02, 0.06, 8, "#b9c0c7", [4.5, 0.24, 3.4]);
  glow.add(new THREE.RingGeometry(1.03, 1.12, 8), "#7fdcff", [4.5, 0.235, 3.4], { rot: [-Math.PI / 2, 0, Math.PI / 8], vary: 0 });
  glow.add(new THREE.RingGeometry(1.5, 1.56, 8), "#7fdcff", [4.5, 0.045, 3.4], { rot: [-Math.PI / 2, 0, Math.PI / 8], vary: 0 });

  // ── frames for the screens ──
  k.box(5.5, 3.5, 0.12, "#2c3138", [0.2, 3.0, -S + 0.12], { vary: 0 });
  k.box(2.5, 1.62, 0.12, "#2c3138", [5.2, 3.35, -S + 0.12], { vary: 0 });
  k.at(-S, 0, 0, Math.PI / 2, () => {
    k.add(plank(roundedRect(4.3, 1.15, 0.2), 0.25), "#f7f9fa", [2.6, 5.35, 0.1], { vary: 0 });
  });
  for (const [a, b] of LINKS) {
    const [z0, y0] = NODE_AT[a];
    const [z1, y1] = NODE_AT[b];
    // straight lines, with a corner when both the height and the place differ
    const midY = y0 === y1 ? y0 : (y0 + y1) / 2;
    const seg = (za: number, ya: number, zb: number, yb: number) => k.box(0.03, Math.abs(ya - yb) + 0.05, Math.abs(za - zb) + 0.05, "#8d98a3", [-S + 0.12, (ya + yb) / 2, (za + zb) / 2], { vary: 0 });
    seg(z0, y0, z0, midY);
    seg(z0, midY, z1, midY);
    seg(z1, midY, z1, y1);
  }

  const mat = solid();
  group.add(k.build(mat));
  group.add(glow.build(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false));
  group.add(glass.build(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.1 }), false));

  // ── sign on the left wall ──
  const sign = screen(4, 1, 900);
  sign.mesh.position.set(-S + 0.37, 5.35, -2.6);
  sign.mesh.rotation.y = Math.PI / 2;
  const drawSign = (logo?: HTMLImageElement) => {
    const { g, W, H: h } = sign;
    g.fillStyle = "#f7f9fa";
    g.fillRect(0, 0, W, h);
    if (logo) g.drawImage(logo, 90, 32, h - 64, h - 64);
    g.font = `800 130px ${FONT}`;
    g.textBaseline = "middle";
    g.fillStyle = "#1e2a3b";
    let x = 300;
    for (const [text, color] of [["M", "#1e2a3b"], ["AI", "#2b6cf6"], ["Fit", "#1e2a3b"]]) {
      g.fillStyle = color;
      g.fillText(text, x, h / 2 + 8);
      x += g.measureText(text).width;
    }
    sign.done();
  };
  drawSign();
  const logo = new Image();
  logo.onload = () => drawSign(logo);
  logo.src = `${BASE}world/sign-maifit.png`;
  group.add(sign.mesh);

  // ── architecture panels ──
  const nodes = (Object.keys(NODE_AT) as NodeId[]).map((id) => {
    const p = screen(1.12, 0.86, 300);
    p.mesh.position.set(-S + 0.2, NODE_AT[id][1], NODE_AT[id][0]);
    p.mesh.rotation.y = Math.PI / 2;
    group.add(p.mesh);
    return { id, ...p };
  });
  let picked: NodeId | null = null;
  const drawNodes = () => {
    for (const n of nodes) {
      const on = n.id === picked;
      n.g.fillStyle = on ? "#1f5fb0" : "#5c6771";
      n.g.fillRect(0, 0, n.W, n.H);
      n.g.fillStyle = on ? "#2b6cf6" : "#fbfcfd";
      n.g.fillRect(9, 9, n.W - 18, n.H - 18);
      n.g.textAlign = "center";
      n.g.fillStyle = on ? "#fff" : "#1e2a3b";
      let size = 52;
      do n.g.font = `800 ${size--}px ${FONT}`;
      while (n.g.measureText(ARCH[n.id].name).width > n.W - 40);
      n.g.fillText(ARCH[n.id].name, n.W / 2, n.H / 2 + 2);
      n.g.font = `600 30px ${FONT}`;
      n.g.fillStyle = on ? "#dbe8ff" : "#5a6b7c";
      n.g.fillText(ARCH[n.id].sub, n.W / 2, n.H / 2 + 52);
      n.done();
    }
  };
  drawNodes();

  // ── big screen: what the camera sees ──
  const big = screen(5.2, 3.2, 1040);
  big.mesh.position.set(0.2, 3.0, -S + 0.19);
  group.add(big.mesh);
  const text = (s: ReturnType<typeof screen>, value: string, x: number, y: number, size: number, color: string, weight = 700, align: CanvasTextAlign = "left") => {
    s.g.font = `${weight} ${size}px ${FONT}`;
    s.g.fillStyle = color;
    s.g.textAlign = align;
    s.g.textBaseline = "alphabetic";
    s.g.fillText(value, x, y);
  };
  let bigKey = "";
  const drawBig = (w: Workout | null, t: number) => {
    const key = w ? `${w.kind}${Math.round(w.k * 60)}/${w.reps}/${w.log[0]?.n ?? 0}` : `idle${Math.floor(t * 2) % 2}`;
    if (key === bigKey) return;
    bigKey = key;
    const { g, W, H: h } = big;
    g.fillStyle = "#101c2b";
    g.fillRect(0, 0, W, h);
    if (!w) {
      text(big, "Step on the mat", W / 2, h / 2 - 10, 76, "#fff", 800, "center");
      text(big, "The camera counts your reps", W / 2, h / 2 + 56, 38, "#9fc3ea", 500, "center");
      g.fillStyle = bigKey.endsWith("0") ? "#ff5a4a" : "#5d2a2a";
      g.beginPath();
      g.arc(52, 52, 13, 0, 7);
      g.fill();
      text(big, "REC", 78, 65, 34, "#cfd9e4");
      big.done();
      return;
    }
    const r = RULES[w.kind];
    // stick figure from the side, solved from the same depth as the dog
    const ground = h - 74;
    const P: Record<string, [number, number]> = {};
    const u = 330;
    if (w.kind === "squat") {
      const a = w.k * 1.45;
      const b = w.k * 0.7;
      const foot: [number, number] = [250, ground];
      P.ankle = foot;
      P.knee = [foot[0] + Math.sin(b) * u * 0.42, foot[1] - Math.cos(b) * u * 0.42];
      P.hip = [P.knee[0] - Math.sin(a) * u * 0.42, P.knee[1] - Math.cos(a) * u * 0.42];
      const lean = w.k * 0.62;
      P.shoulder = [P.hip[0] + Math.sin(lean) * u * 0.52, P.hip[1] - Math.cos(lean) * u * 0.52];
      P.elbow = [P.shoulder[0] + u * (0.1 + w.k * 0.16), P.shoulder[1] + u * (0.24 - w.k * 0.2)];
      P.wrist = [P.elbow[0] + u * 0.24, P.elbow[1] - u * 0.03];
    } else {
      const lift = u * (0.5 - w.k * 0.33);
      P.ankle = [70, ground - 14];
      P.shoulder = [70 + Math.sqrt((u * 1.12) ** 2 - lift ** 2), ground - 14 - lift];
      P.hip = [P.ankle[0] + (P.shoulder[0] - P.ankle[0]) * 0.56, P.ankle[1] + (P.shoulder[1] - P.ankle[1]) * 0.56];
      P.knee = [P.ankle[0] + (P.shoulder[0] - P.ankle[0]) * 0.28, P.ankle[1] + (P.shoulder[1] - P.ankle[1]) * 0.28];
      P.wrist = [P.shoulder[0], ground];
      P.elbow = [P.shoulder[0] - Math.sin(w.k * 1.15) * u * 0.25, (P.shoulder[1] + ground) / 2];
    }
    const inGreen = w.angle < r.bottom;
    g.strokeStyle = "#24405f";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(40, ground + 8);
    g.lineTo(520, ground + 8);
    g.stroke();
    g.lineCap = g.lineJoin = "round";
    const line = (names: string[], color: string, width: number) => {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      names.forEach((n, i) => (i ? g.lineTo(...P[n]) : g.moveTo(...P[n])));
      g.stroke();
    };
    line(["ankle", "knee", "hip", "shoulder", "elbow", "wrist"], "#7fb4ee", 13);
    line(w.kind === "squat" ? ["ankle", "knee", "hip"] : ["shoulder", "elbow", "wrist"], inGreen ? "#4fd08a" : "#f2b33d", 15);
    for (const n of Object.keys(P)) {
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(P[n][0], P[n][1], 11, 0, 7);
      g.fill();
    }
    const dirX = P.shoulder[0] - P.hip[0];
    const dirY = P.shoulder[1] - P.hip[1];
    const l = Math.hypot(dirX, dirY);
    g.strokeStyle = "#7fb4ee";
    g.lineWidth = 11;
    g.beginPath();
    g.arc(P.shoulder[0] + (dirX / l) * 58, P.shoulder[1] + (dirY / l) * 58, 34, 0, 7);
    g.stroke();
    text(big, `${r.joint} ${Math.round(w.angle)}°`, 40, 66, 44, inGreen ? "#4fd08a" : "#f2b33d");
    // counter and log
    text(big, r.label, 600, 66, 42, "#9fc3ea", 600);
    text(big, String(w.reps), 596, 230, 180, "#fff", 800);
    text(big, w.reps === 1 ? "rep" : "reps", 612 + g.measureText(String(w.reps)).width * 0 + String(w.reps).length * 112, 230, 46, "#9fc3ea", 600);
    w.log.forEach((e, i) => {
      const y = 312 + i * 62;
      g.globalAlpha = 1 - i * 0.16;
      g.fillStyle = e.ok ? "#4fd08a" : "#ff8a70";
      g.beginPath();
      g.arc(614, y - 12, 13, 0, 7);
      g.fill();
      text(big, e.text, 642, y, 34, "#fff", 600);
      g.globalAlpha = 1;
    });
    if (!w.log.length) text(big, `Go below ${r.bottom}°, then above ${r.top}°`, 600, 312, 28, "#9fc3ea", 500);
    big.done();
  };

  // ── small screen and scale display ──
  const tv = screen(2.3, 1.42, 640);
  tv.mesh.position.set(5.2, 3.35, -S + 0.19);
  const lcd = screen(0.6, 0.15, 256);
  lcd.mesh.position.set(SCALE_AT.x, COUNTER + 0.135, SCALE_AT.z + 0.595);
  lcd.mesh.rotation.x = -0.5;
  group.add(tv.mesh, lcd.mesh);
  const drawFood = (plate: Plate) => {
    const sum = totals(plate);
    lcd.g.fillStyle = "#17324a";
    lcd.g.fillRect(0, 0, lcd.W, lcd.H);
    text(lcd, `${sum.grams} g`, lcd.W / 2, lcd.H - 14, 52, "#8fe3ff", 800, "center");
    lcd.done();
    tv.g.fillStyle = "#101c2b";
    tv.g.fillRect(0, 0, tv.W, tv.H);
    if (!sum.grams) {
      text(tv, "Put food on", tv.W / 2, tv.H / 2 - 14, 64, "#fff", 800, "center");
      text(tv, "the scale", tv.W / 2, tv.H / 2 + 58, 64, "#fff", 800, "center");
    } else {
      text(tv, String(Math.round(sum.kcal)), 44, 160, 150, "#fff", 800);
      text(tv, "kcal", 60 + String(Math.round(sum.kcal)).length * 92, 160, 50, "#9fc3ea", 600);
      [["Protein", sum.protein, "#4fd08a"], ["Carbs", sum.carb, "#f2b33d"], ["Fat", sum.fat, "#ff8a70"]].forEach(([n, v, c], i) => {
        const x = 44 + i * 194;
        text(tv, `${(v as number).toFixed(1)} g`, x, 290, 44, c as string, 800);
        text(tv, n as string, x, 336, 32, "#9fc3ea", 500);
      });
    }
    tv.done();
  };
  drawFood({});

  // ── food that jumps onto the scale ──
  const foods = FOODS.map((f) => {
    const mesh = foodModel(f.id, mat);
    const home = new THREE.Vector3(SHELF[f.id][0], COUNTER, SHELF[f.id][1]);
    const goal = SCALE_AT.clone().add(new THREE.Vector3(ON_SCALE[f.id][0], 0.175, ON_SCALE[f.id][1] - 0.04));
    mesh.position.copy(home);
    group.add(mesh);
    return { id: f.id, portion: f.portion, mesh, home, goal, at: 0, to: 0, size: 1 };
  });

  // ── MBotFit ──
  const bot = createBot();
  const botTurn = Math.atan2(-2.6, 1.6); // looks towards the middle of the front
  bot.root.position.set(4.5, 0.27, 3.4);
  bot.root.rotation.y = botTurn;
  group.add(bot.root);
  let mood: BotMood = "happy";
  let cheer = 0;

  return {
    group,
    setPlate(plate: Plate) {
      for (const f of foods) {
        const g = plate[f.id] ?? 0;
        f.to = g > 0 ? 1 : 0;
        f.size = g > 0 ? THREE.MathUtils.clamp(Math.cbrt(g / f.portion), 0.6, 1.5) : 1;
      }
      drawFood(plate);
    },
    setMood(m: BotMood) {
      mood = m;
    },
    cheer() {
      cheer = 1.1;
    },
    pickNode(id: NodeId | null) {
      picked = id;
      drawNodes();
    },
    /** Which architecture panel a ray points at. */
    nodeAt(from: THREE.Vector3, dir: THREE.Vector3): NodeId | null {
      const d = (-S + 0.2 - from.x) / dir.x;
      if (!(d > 0)) return null;
      const y = from.y + dir.y * d;
      const z = from.z + dir.z * d;
      return nodes.find((n) => Math.abs(NODE_AT[n.id][0] - z) < 0.6 && Math.abs(NODE_AT[n.id][1] - y) < 0.47)?.id ?? null;
    },
    update(t: number, dt: number, dog: THREE.Vector3, workout: Workout | null) {
      cheer = Math.max(0, cheer - dt);
      const to = Math.atan2(dog.x - 4.5, dog.z - 3.4) - botTurn;
      bot.update(dt, cheer > 0 ? "cheer" : mood, Math.atan2(Math.sin(to), Math.cos(to)));
      drawBig(workout, t);
      for (const f of foods) {
        f.at += THREE.MathUtils.clamp(f.to - f.at, -dt * 2.4, dt * 2.4);
        const e = f.at * f.at * (3 - 2 * f.at);
        f.mesh.position.lerpVectors(f.home, f.goal, e);
        f.mesh.position.y += Math.sin(Math.PI * e) * 0.7;
        const size = f.mesh.scale.x + (f.size - f.mesh.scale.x) * (1 - Math.exp(-dt * 10));
        f.mesh.scale.setScalar(size);
      }
    },
  };
}
