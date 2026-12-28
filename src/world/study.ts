import * as THREE from "three";
import { FACTS, SKILL_GROUPS } from "../data";
import { PULL_UP } from "./dog";
import { Kit, seeded, solid } from "./kit";
import type { Block, Circle, Spot } from "./places";
import { HALF as S, screen, type Room } from "./room";
import { BIG, clear, createShell, pickFrom, target, write, type Palette, type Target } from "./shell";

const LOOK: Palette = {
  side: "#7f9fc0", sideDark: "#6c8cae", sideTop: "#a3c0d8", back: "#efe4cf", trim: "#2f4568", trimTop: "#40597f",
  floor: ["#efe6d4", "#bccbd6"], frame: "#2f4568", mat: ["#4a5468", "#d8b27a"], door: "#f1ece2",
};
const WOOD = "#c08a55";
const WOOD_TOP = "#d29c66";
const WOOD_DARK = "#9a6a40";
const NAVY = "#34507d";

export type Hobby = "games" | "music" | "workout";
export type Move = "squat" | "pushup" | "pullup" | "situp";
/** `named`: the logo already spells the name, so no caption is needed */
export const GAMES: { name: string; logo: string; named?: boolean }[] = [
  { name: "Roblox", logo: "roblox.webp" },
  { name: "Arena of Valor", logo: "aov.webp" },
  { name: "League of Legends", logo: "lol.webp" },
  { name: "Teamfight Tactics", logo: "tft.webp" },
  { name: "Valorant", logo: "valorant.png", named: true },
];
export const logoUrl = (file: string) => `${import.meta.env.BASE_URL}world/games/${file}`;

/** the pull-up bar runs along z, with room behind it for the backpack */
const BAR_X = 5.55;
const BAR_Y = PULL_UP.bar + 0.06;
/** the wall shelf with one cube per skill group; x runs from the door to the back */
const SHELF = { x: -0.25, y: 3.75, cell: 1.0 };
const CUBES = ["#c9525a", "#e0b04a", "#4a78b5", "#d9744f", "#4f9a6a"];

const SPOTS: Spot[] = [
  { id: "about", x: 0.3, z: 2.5, r: 1.3, action: "Sit at my desk" },
  { id: "skills", x: -4.4, z: 0.2, r: 1.5, action: "Look at my skills" },
  { id: "study", x: -4.6, z: -4.9, r: 1.5, action: "See my studies" },
  { id: "hobby", x: 3.4, z: 3.8, r: 1.5, action: "See what I do for fun" },
  { id: "door", x: 0.4, z: 6.2, r: 1.0, action: "Back to town" },
];
const BLOCKS: Block[] = [
  { id: "about", x: 0.3, z: -0.7, turn: 0, hw: 1.8, hd: 0.8, h: 2.2 },
  { id: "skills", x: -6.45, z: 0.25, turn: 0, hw: 0.5, hd: 2.5, h: 4.4 },
  { id: null, x: -6.2, z: 5.1, turn: 0, hw: 0.65, hd: 1.7, h: 1.1 },
  { id: null, x: 5.5, z: -4.9, turn: 0, hw: 1.2, hd: 2.0, h: 1.3 },
];
const CIRCLES: Circle[] = [
  { x: 0.3, z: 0.95, r: 0.5 },
  { x: -6.0, z: -6.0, r: 0.5 },
  { x: 5.3, z: -1.7, r: 0.5 },
  { x: BAR_X, z: 1.2, r: 0.15 },
  { x: BAR_X, z: 3.8, r: 0.15 },
];
/** the hobby corner has three views, one per tab */
const VIEWS: Record<Hobby, { shot: NonNullable<Room["shots"]["hobby"]>; stand: NonNullable<Room["stands"]["hobby"]> }> = {
  games: { shot: { pos: [0.9, 4.5, 3.4], look: [0.2, 3.5, -S], side: 2.9, back: 0.75, drop: 0.3 }, stand: { x: -2.4, z: -2.6, heading: 2.6 } },
  music: { shot: { pos: [-2.7, 2.9, 5.0], look: [-6.3, 1.45, 5.0], side: 1.0 }, stand: { x: -5.3, z: 2.6, heading: -0.3 } },
  workout: { shot: { pos: [-1.6, 2.7, 4.4], look: [4.9, 1.35, 2.9], side: 1.8, drop: 0.32 }, stand: { x: 4.0, z: 3.0, heading: -0.75 } },
};
/** the moves that do not fit the workout view */
const MOVES: Partial<Record<Move, Partial<(typeof VIEWS)["workout"]>>> = {
  // a push-up goes along the mat, so the dog lies across the view
  pushup: { stand: { x: 4.0, z: 4.2, heading: Math.PI } },
  situp: { stand: { x: 4.0, z: 3.5, heading: 0 } },
  pullup: { shot: { pos: [-1.1, 2.7, 4.3], look: [5.5, 3.15, 2.5], side: 1.8, drop: 0.32 }, stand: { x: BAR_X, z: 2.5, heading: -Math.PI / 2 } },
};

export function createStudy() {
  const shell = createShell(LOOK, 601, (s) => {
    clear(s, "#2f4568");
    write(s, "Java", s.W / 2, 170, { size: 150, weight: 800, color: "#ffffff" });
    write(s, "Spring Boot", s.W / 2, 330, { size: 92, weight: 800, color: "#a9d18e" });
    write(s, "PostgreSQL", s.W / 2, 470, { size: 92, weight: 800, color: "#9cc4ea" });
    s.done();
  });
  const { group, k, left, big } = shell;
  const rand = seeded(61);
  const targets: Target[] = [];
  const books = (x0: number, x1: number, y: number, z: number) => {
    const colors = ["#a44b4b", "#3f6ea1", "#d9a441", "#5d8a64", "#7a5a8c", "#c9764b", "#39506e", "#e5d6b8"];
    for (let x = x0; x < x1 - 0.05; ) {
      const w = 0.07 + rand() * 0.07;
      const h = 0.38 + rand() * 0.14;
      if (rand() > 0.1) k.box(w, h, 0.34, colors[Math.floor(rand() * colors.length)], [x + w / 2, y + h / 2, z], { rot: [0, 0, rand() > 0.9 ? 0.12 : 0] });
      x += w + 0.012;
    }
  };

  left(() => {
    // low bookshelves
    for (const [x, h] of [[-1.55, 1.8], [1.0, 2.05]]) {
      k.box(2.45, h, 0.08, WOOD_DARK, [x, h / 2, -S + 0.12]);
      for (const s of [-1, 1]) k.box(0.1, h, 0.75, WOOD, [x + s * 1.18, h / 2, -S + 0.45]);
      for (const y of [0.1, h / 2, h]) k.box(2.45, 0.09, 0.78, WOOD_TOP, [x, y, -S + 0.45]);
      books(x - 1.1, x + (h > 1.9 ? 1.1 : 0.4), 0.15, -S + 0.5);
      books(x - 1.1, x + (h > 1.9 ? 0.5 : 1.1), h / 2 + 0.05, -S + 0.5);
    }
    books(-2.4, -1.3, 1.85, -S + 0.5);
    // graduation cap and scroll
    k.cyl(0.27, 0.3, 0.22, 12, "#2c3240", [1.35, 2.2, -S + 0.5]);
    k.box(0.85, 0.05, 0.85, "#343b4b", [1.35, 2.34, -S + 0.5], { rot: [0, 0.5, 0] });
    k.cyl(0.012, 0.012, 0.32, 4, "#e0b04a", [1.75, 2.2, -S + 0.72]);
    k.cyl(0.06, 0.06, 0.5, 8, "#f6eeda", [0.4, 2.16, -S + 0.5], { rot: [0, 0, Math.PI / 2] });
    k.cyl(0.066, 0.066, 0.07, 8, "#c9525a", [0.4, 2.16, -S + 0.5], { rot: [0, 0, Math.PI / 2] });
    // wall shelf for the cubes
    const w = SHELF.cell * 5;
    k.box(w + 0.1, 1.1, 0.06, WOOD_DARK, [SHELF.x, SHELF.y, -S + 0.05]);
    for (const s of [-1, 1]) k.box(w + 0.18, 0.09, 0.75, WOOD_TOP, [SHELF.x, SHELF.y + s * 0.55, -S + 0.38]);
    for (let i = 0; i < 6; i++) k.box(0.08, 1.1, 0.72, WOOD, [SHELF.x + (i - 2.5) * SHELF.cell, SHELF.y, -S + 0.37]);

    // cabinet: plant, record player, headphones, books
    k.box(3.3, 0.95, 1.1, WOOD, [-5.1, 0.5, -S + 0.82]);
    k.box(3.42, 0.1, 1.22, WOOD_TOP, [-5.1, 1.02, -S + 0.84]);
    for (const x of [-6.15, -5.1, -4.05]) k.box(0.98, 0.75, 0.04, WOOD_TOP, [x, 0.5, -S + 1.38]);
    for (const x of [-6.15, -5.1, -4.05]) k.ball(0.04, "#5a4a3a", [x, 0.72, -S + 1.42]);
    k.cyl(0.17, 0.13, 0.26, 8, "#efe9dd", [-6.35, 1.2, -S + 0.75]);
    for (let i = 0; i < 9; i++) k.cyl(0, 0.045, 0.42, 4, i % 2 ? "#5b9a4b" : "#478541", [-6.35 + Math.sin(i * 2.4) * 0.09, 1.48, -S + 0.75 + Math.cos(i * 2.4) * 0.09], { rot: [Math.cos(i * 2.4) * 0.4, 0, -Math.sin(i * 2.4) * 0.4] });
    k.box(1.05, 0.2, 0.85, "#8a5a3a", [-5.25, 1.18, -S + 0.85]);
    k.box(0.97, 0.03, 0.77, "#d9c7a8", [-5.25, 1.29, -S + 0.85]);
    k.box(1.05, 0.72, 0.06, "#8a5a3a", [-5.25, 1.6, -S + 0.42], { rot: [-0.2, 0, 0] });
    k.cyl(0.05, 0.05, 0.1, 8, "#aeb4b8", [-4.86, 1.35, -S + 0.6]);
    k.box(0.035, 0.03, 0.5, "#cfd4d8", [-4.95, 1.38, -S + 0.82], { rot: [0, -0.4, 0] });
    k.add(new THREE.TorusGeometry(0.25, 0.04, 6, 14, Math.PI), "#4a4e58", [-4.2, 1.27, -S + 0.85], { rot: [-0.3, 0, 0] });
    for (const s of [-1, 1]) {
      k.cyl(0.15, 0.15, 0.08, 12, "#2c2f36", [-4.2 + s * 0.27, 1.22, -S + 0.86], { rot: [0, 0, Math.PI / 2] });
      k.cyl(0.13, 0.13, 0.07, 12, "#c9525a", [-4.2 + s * 0.21, 1.22, -S + 0.86], { rot: [0, 0, Math.PI / 2] });
    }
    ["#c9525a", "#34507d", "#e0b04a"].forEach((c, i) => k.box(0.5, 0.08, 0.36, c, [-3.65, 1.11 + i * 0.08, -S + 0.75], { rot: [0, i * 0.14, 0] }));
    targets.push(target("hobby", [-S, 1.0, 4.6], [-5.6, 2.1, 5.9], "music"));
    targets.push(target("hobby", [-S, 0, 3.4], [-5.6, 1.4, 6.8], "music"));
  });
  shell.plant(-6.0, -6.0, 1.05);
  for (const [x, z] of [[-3.75, -6.4], [-6.4, 6.0], [5.4, -6.4]]) shell.lamp(x, z);

  // ── desk ──
  shell.rug(0.3, 0, [[2.75, "#2f4568"], [2.55, "#3d5680"], [2.3, "#2f4568"], [2.05, "#3d5680"], [1.8, "#2f4568"]]);
  k.box(3.6, 0.1, 1.55, WOOD_TOP, [0.3, 1.12, -0.7]);
  k.box(0.85, 0.95, 1.35, WOOD, [-1.0, 0.6, -0.7]);
  for (const y of [0.32, 0.6, 0.88]) k.box(0.7, 0.22, 0.04, WOOD_DARK, [-1.0, y, 0]);
  for (const z of [-1.35, -0.05]) k.box(0.13, 1.08, 0.13, WOOD, [1.95, 0.56, z]);
  const monitor = (x: number, turn: number) => {
    const s = screen(1.42, 0.84, 710);
    k.at(x, 0, -1.02, turn, () => {
      k.box(1.54, 0.96, 0.07, "#2b2e36", [0, 1.98, 0], { vary: 0 });
      k.box(0.1, 0.4, 0.08, "#3b3f49", [0, 1.4, -0.04]);
      k.box(0.55, 0.04, 0.34, "#3b3f49", [0, 1.19, 0]);
    });
    s.mesh.position.set(x + Math.sin(turn) * 0.045, 1.98, -1.02 + Math.cos(turn) * 0.045);
    s.mesh.rotation.y = turn;
    group.add(s.mesh);
    return s;
  };
  const one = monitor(-0.35, 0.16);
  const two = monitor(1.22, -0.2);
  shell.deskLamp(-1.25, 1.2, -1.0);
  // gaming keyboard and mouse, a phone lying in landscape, a mug
  k.box(0.98, 0.05, 0.34, "#23262e", [0.25, 1.2, -0.28]);
  const rgb = ["#e0565b", "#e8a23c", "#e6d54a", "#58b868", "#4aa3d9", "#7a6ad0"];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) k.box(0.06, 0.03, 0.055, rgb[Math.floor(i / 2)], [-0.18 + i * 0.078, 1.235, -0.4 + r * 0.075], { vary: 0.08 });
  k.box(0.6, 0.015, 0.5, "#2f4568", [1.15, 1.18, -0.28]);
  k.ball(0.11, "#23262e", [1.15, 1.22, -0.26], { scale: [0.75, 0.5, 1.15], detail: 2 });
  k.box(0.02, 0.02, 0.1, "#4aa3d9", [1.15, 1.275, -0.3]);
  k.box(0.46, 0.035, 0.23, "#23262e", [1.78, 1.19, -0.3], { rot: [0, 0.2, 0] });
  k.box(0.4, 0.037, 0.19, "#5aa0c8", [1.78, 1.191, -0.3], { rot: [0, 0.2, 0], vary: 0 });
  k.cyl(0.09, 0.08, 0.18, 10, "#f3efe6", [-0.75, 1.27, -0.35]);
  // chair
  k.at(0.3, 0, 0.95, 0.25, () => {
    for (let i = 0; i < 5; i++) k.box(0.07, 0.06, 0.46, "#4a4d55", [Math.sin(i * 1.257) * 0.22, 0.12, Math.cos(i * 1.257) * 0.22], { rot: [0, i * 1.257, 0] });
    k.cyl(0.05, 0.05, 0.5, 8, "#4a4d55", [0, 0.38, 0]);
    k.box(0.72, 0.13, 0.7, "#c3a27e", [0, 0.68, 0]);
    k.box(0.66, 0.72, 0.11, "#c3a27e", [0, 1.18, 0.36], { rot: [0.12, 0, 0] });
    for (const s of [-1, 1]) k.box(0.08, 0.05, 0.42, "#4a4d55", [s * 0.4, 0.95, 0.05]);
  });

  // ── certificates and whiteboard ──
  const paper = (y: number) => {
    const s = screen(1.75, 1.05, 875);
    k.box(1.95, 1.25, 0.08, WOOD, [-5.35, y, -S + 0.05]);
    s.mesh.position.set(-5.35, y, -S + 0.1);
    group.add(s.mesh);
    clear(s, "#fffaf0");
    s.g.strokeStyle = "#c9a560";
    s.g.lineWidth = 8;
    s.g.strokeRect(24, 24, s.W - 48, s.H - 48);
    return s;
  };
  const degree = paper(4.35);
  write(degree, "HUIT · 04/2026", degree.W / 2, 105, { size: 44, color: "#8a5a20" });
  write(degree, "Bachelor of Software Engineering", degree.W / 2, 245, { size: 64, weight: 800, width: 760 });
  write(degree, "GPA 8.0 / 10", degree.W / 2, 420, { size: 54, color: NAVY, weight: 800 });
  degree.done();
  const toeic = paper(2.95);
  write(toeic, "TOEIC Listening & Reading", toeic.W / 2, 120, { size: 48, color: "#8a5a20" });
  write(toeic, "750", toeic.W / 2, 275, { size: 170, weight: 800, color: NAVY });
  write(toeic, "ETS, 2026", toeic.W / 2, 420, { size: 44, weight: 600 });
  toeic.done();
  targets.push(target("study", [-6.4, 2.2, -S], [-4.3, 5.1, -S + 0.3]));
  k.box(2.4, 1.6, 0.08, "#8d939c", [5.35, 3.9, -S + 0.05]);
  k.box(1.6, 0.06, 0.16, "#8d939c", [5.35, 3.08, -S + 0.14]);
  ["#c9525a", "#34507d", "#4f9a6a"].forEach((c, i) => k.cyl(0.025, 0.025, 0.24, 6, c, [5.0 + i * 0.32, 3.13, -S + 0.16], { rot: [0, 0, Math.PI / 2] }));
  const board = screen(2.24, 1.44, 896);
  board.mesh.position.set(5.35, 3.9, -S + 0.1);
  group.add(board.mesh);
  clear(board, "#fdfdfb");
  write(board, "RAG", board.W / 2, 70, { size: 72, weight: 800, color: NAVY });
  ["question", "hybrid search in pgvector", "answer with its sources"].forEach((t, i) => {
    write(board, t, board.W / 2, 190 + i * 145, { size: 56, weight: 600, color: ["#34507d", "#c9525a", "#4f9a6a"][i] });
    if (i) write(board, "↓", board.W / 2, 118 + i * 145, { size: 56, color: "#7a7f88" });
  });
  board.done();

  // ── bed and puppy ──
  k.at(5.5, 0, -4.9, 0, () => {
    k.box(2.3, 0.4, 3.8, WOOD, [0, 0.42, 0]);
    k.box(2.35, 1.5, 0.14, WOOD, [0, 0.85, -1.92]);
    k.cyl(0.6, 0.6, 0.14, 16, WOOD, [0, 1.5, -1.92], { rot: [Math.PI / 2, 0, 0], scale: [1.6, 1, 0.6] });
    k.box(2.35, 0.8, 0.14, WOOD, [0, 0.5, 1.92]);
    k.box(2.1, 0.3, 3.6, "#f4f0e8", [0, 0.72, 0]);
    k.box(2.26, 0.34, 2.35, NAVY, [0, 0.76, 0.62], { vary: 0.06 });
    k.box(2.26, 0.36, 0.42, "#cddaea", [0, 0.76, -0.68]);
    k.ball(0.5, "#fffdf8", [0, 0.98, -1.3], { scale: [1.35, 0.32, 0.72], detail: 2, vary: 0.02 });
  });
  k.cyl(0.56, 0.6, 0.16, 16, "#efe6d6", [5.3, 0.12, -1.7]);
  const puppy = new Kit(640);
  puppy.ball(0.24, "#e9d3b3", [0, 0.15, 0], { scale: [1.25, 0.72, 0.95], detail: 2, vary: 0.04 });
  puppy.ball(0.15, "#c08a55", [0.12, 0.2, -0.08], { scale: [1.1, 0.8, 1], vary: 0.05 });
  puppy.ball(0.15, "#e9d3b3", [-0.24, 0.15, 0.16], { detail: 2, vary: 0.04 });
  puppy.ball(0.075, "#fff6e6", [-0.3, 0.1, 0.27]);
  puppy.ball(0.026, "#2b2320", [-0.325, 0.12, 0.34]);
  for (const s of [-1, 1]) {
    puppy.ball(0.075, "#a86f42", [-0.24 + s * 0.13, 0.18, 0.13 - s * 0.03], { scale: [0.5, 1.1, 0.8] });
    puppy.box(0.05, 0.012, 0.012, "#2b2320", [-0.27 + s * 0.055, 0.19, 0.3 - s * 0.02]); // closed eyes
    puppy.ball(0.055, "#fff6e6", [-0.08 + s * 0.09, 0.05, 0.25], { scale: [0.8, 0.6, 1.3] });
  }
  puppy.ball(0.05, "#c08a55", [0.27, 0.1, 0.13], { scale: [1.6, 0.7, 0.8], rot: [0, 0.9, 0] });
  const pup = puppy.build(solid());
  pup.position.set(5.3, 0.18, -1.7);
  group.add(pup);

  // ── mat and pull-up bar ──
  k.box(1.5, 0.05, 3.3, "#4a78b5", [4.0, 0.07, 3.3]);
  k.box(1.3, 0.052, 3.1, "#5b8bc9", [4.0, 0.072, 3.3]);
  for (const z of [1.2, 3.8]) {
    k.box(0.12, 3.2, 0.12, "#3b3f49", [BAR_X, 1.62, z]);
    k.box(1.3, 0.1, 0.14, "#3b3f49", [BAR_X, 0.08, z]);
    for (const s of [-1, 1]) k.box(0.07, 0.8, 0.07, "#3b3f49", [BAR_X + s * 0.28, 0.4, z], { rot: [0, 0, s * 0.7] });
  }
  k.cyl(0.045, 0.045, 2.7, 8, "#c9ced4", [BAR_X, BAR_Y, 2.5], { rot: [Math.PI / 2, 0, 0] });
  for (const z of [2.5 - PULL_UP.grip, 2.5 + PULL_UP.grip]) k.cyl(0.062, 0.062, 0.4, 8, "#2b2e36", [BAR_X, BAR_Y, z], { rot: [Math.PI / 2, 0, 0] });
  targets.push(target("hobby", [3.2, 0, 1.6], [4.8, 0.3, 5.0], "workout"), target("hobby", [BAR_X - 0.3, 0, 1.0], [BAR_X + 0.3, 3.4, 4.0], "workout"));
  targets.push(target("hobby", [BIG.x - BIG.w / 2, BIG.y - BIG.h / 2, -S], [BIG.x + BIG.w / 2, BIG.y + BIG.h / 2, -S + 0.2], "games"));
  shell.finish();

  // ── cubes: one per skill group ──
  const holder = new THREE.Group();
  holder.rotation.y = Math.PI / 2;
  group.add(holder);
  const cubes = SKILL_GROUPS.map((g, i) => {
    const x = SHELF.x + (i - 2) * SHELF.cell;
    const cube = new THREE.Group();
    const kit = new Kit(650 + i);
    kit.box(0.6, 0.6, 0.55, CUBES[i % CUBES.length], [0, 0, 0], { vary: 0.03 });
    cube.add(kit.build(solid()));
    const face = screen(0.5, 0.5, 200);
    face.mesh.position.z = 0.28;
    cube.add(face.mesh);
    clear(face, "#fffaf1");
    face.done();
    const icon = new Image();
    icon.onload = () => {
      face.g.drawImage(icon, 35, 35, 130, 130);
      face.done();
    };
    icon.src = g.items[0].icon;
    cube.position.set(x, SHELF.y - 0.2, -S + 0.42);
    const label = screen(0.96, 0.2, 384);
    clear(label, "#fffaf1");
    write(label, g.name, label.W / 2, label.H / 2 + 3, { size: 44, weight: 800 });
    label.done();
    label.mesh.position.set(x, SHELF.y - 0.68, -S + 0.77);
    holder.add(cube, label.mesh);
    targets.push(target("skills", [-S, SHELF.y - 0.8, -x - 0.48], [-S + 1.2, SHELF.y + 0.5, -x + 0.48], g.name));
    return cube;
  });
  let chosen = -1;

  // ── the record ──
  const disc = new THREE.Group();
  const vinyl = new Kit(660);
  vinyl.cyl(0.34, 0.34, 0.025, 28, "#1f2024", [0, 0, 0], { vary: 0.12 });
  vinyl.cyl(0.12, 0.12, 0.03, 14, "#e08a4a", [0, 0.002, 0], { vary: 0.12 });
  vinyl.box(0.05, 0.034, 0.03, "#fffaf1", [0.07, 0.002, 0]);
  disc.add(vinyl.build(solid()));
  disc.position.set(-S + 0.87, 1.33, 5.33);
  group.add(disc);
  let playing = false;

  // ── pictures ──
  const drawAbout = () => {
    clear(one, "#f5f8fc");
    write(one, "Pham Thanh Phuoc Sang", one.W / 2, 120, { size: 52, weight: 800 });
    write(one, "Java Backend Developer", one.W / 2, 200, { size: 40, weight: 600, color: NAVY });
    write(one, "Ho Chi Minh City", one.W / 2, 262, { size: 34, weight: 600, color: "#6b6f78" });
    one.done();
    clear(two, "#ffffff");
    write(two, "Résumé", 50, 74, { size: 54, align: "left", weight: 800, color: NAVY });
    const { g } = two;
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 3 ? "#d5dbe4" : "#8fa3bd";
      g.fillRect(50, 130 + i * 31, i % 3 ? 560 - (i % 2) * 120 : 220, 13);
    }
    two.done();
  };
  drawAbout();
  const logos = GAMES.map(() => new Image());
  let view: Hobby = "workout";
  let inUse = false;
  const drawBig = () => {
    const { g, W, H: h } = big;
    if (inUse && view === "games") {
      clear(big, "#1f2a40");
      write(big, "Games I play", W / 2, 62, { size: 52, color: "#ffffff", weight: 800 });
      GAMES.forEach(({ named }, i) => {
        const w = 306;
        const x = i < 3 ? 40 + i * (w + 21) : 203 + (i - 3) * (w + 21);
        const y = i < 3 ? 120 : 348;
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.roundRect(x, y, w, 205, 22);
        g.fill();
        const img = logos[i];
        if (!img.complete || !img.naturalWidth) return;
        const f = Math.min((w - 50) / img.naturalWidth, 160 / img.naturalHeight);
        const box = [x + (w - img.naturalWidth * f) / 2, y + (205 - img.naturalHeight * f) / 2, img.naturalWidth * f, img.naturalHeight * f] as const;
        g.save();
        if (!named) {
          g.beginPath();
          g.roundRect(...box, 28);
          g.clip();
        }
        g.drawImage(img, ...box);
        g.restore();
      });
    } else {
      clear(big, "#f5f8fc");
      write(big, "Hi, I'm Sang", W / 2, 165, { size: 110, weight: 800, color: NAVY });
      write(big, "Java Backend Developer", W / 2, 290, { size: 56, weight: 700 });
      write(big, "I enjoy building things people actually use.", W / 2, 400, { size: 42, weight: 600, color: "#4d5563" });
    }
    if (h) big.done();
  };
  shell.setBar(0, `${FACTS[0].value} · ${FACTS[0].sub}`);
  shell.setBar(1, `Exploring ${FACTS[3].value}`);
  drawBig();

  let move: Move = "squat";
  let since = 0;
  const shots: Room["shots"] = {
    about: { pos: [0.4, 3.0, 4.4], look: [0.45, 1.75, -1.0], side: 1.25, drop: 0.28 },
    skills: { pos: [0.5, 3.9, 0.25], look: [-S, 3.35, 0.25], side: 1.15, back: 0.9, drop: 0.2 },
    study: { pos: [-5.0, 3.8, -2.0], look: [-5.35, 3.6, -S], side: 1.55, back: 1.1, drop: 0.2 },
    hobby: VIEWS.workout.shot,
  };
  const stands: Room["stands"] = {
    about: { x: -2.3, z: 0.9, heading: 2.2 },
    skills: { x: -4.7, z: 3.0, heading: -Math.PI / 2 - 0.5 },
    study: { x: -3.9, z: -5.4, heading: -2.4 },
    hobby: VIEWS.workout.stand,
  };
  const pick = pickFrom(targets);
  const setView = (v: Hobby, m: Move = move) => {
    view = v;
    move = m;
    since = 0;
    const { shot, stand } = { ...VIEWS[v], ...(v === "workout" && MOVES[m]) };
    shots.hobby = shot;
    stands.hobby = stand;
  };

  const room: Room = {
    place: "home",
    group,
    sides: shell.sides,
    spots: SPOTS,
    blocks: BLOCKS,
    circles: CIRCLES,
    shots,
    stands,
    pick(from, dir) {
      const hit = pick(from, dir);
      // the panel opens on the hobby that was clicked
      if (hit?.spot === "hobby" && !inUse) view = hit.item as Hobby;
      return hit;
    },
    pose: () => (inUse && view === "workout" ? { kind: move, k: 0.5 - 0.5 * Math.cos(since * 2.4) } : undefined),
    update(t, dt) {
      since += dt;
      if (playing) disc.rotation.y -= dt * 3.4;
      cubes.forEach((c, i) => {
        c.position.z += (-S + (i === chosen ? 0.8 : 0.42) - c.position.z) * (1 - Math.exp(-dt * 8));
      });
      pup.scale.y = 1 + Math.sin(t * 1.8) * 0.025; // asleep, breathing
    },
    reset() {
      inUse = false;
      chosen = -1;
      view = "workout";
      drawBig();
    },
  };
  return {
    ...room,
    /** the hobby to open first */
    get view() {
      return view;
    },
    setHobby(v: Hobby, m?: Move) {
      inUse = true;
      setView(v, m);
      if (v === "games")
        logos.forEach((img, i) => {
          if (img.src) return;
          img.onload = drawBig;
          img.src = logoUrl(GAMES[i].logo);
        });
      drawBig();
    },
    setSkill(name: string) {
      chosen = SKILL_GROUPS.findIndex((g) => g.name === name);
    },
    setPlaying(on: boolean) {
      playing = on;
    },
  };
}
