import * as THREE from "three";
import { Kit, plank, roundedRect, seeded, solid } from "./kit";
import type { Block, Circle, Spot } from "./places";
import { HALF as S, screen, type Room } from "./room";
import { APP, count, EMPTY_SHOP, invoice, left as stockLeft, lines, money, PRODUCTS, STEPS, type ProductId, type Shop } from "./shopData";
import { BLACK, clear, createShell, pickFrom, target, write, type Palette, type Target } from "./shell";

const LOOK: Palette = {
  side: "#7d9e63", sideDark: "#6b8b54", sideTop: "#93b578", back: "#f0e2c4", trim: "#2f5d43", trimTop: "#3f7355",
  floor: ["#efe5cd", "#cfd9b8"], frame: "#2f5d43", mat: ["#8b6b45", "#d8b478"], door: "#f4ecd8",
};
const WOOD = "#b9804e";
const WOOD_TOP = "#cd9560";
const WOOD_DARK = "#8a5d3a";
const CARD = "#c99a68";
const CARD_DARK = "#b98853";
const GREEN = "#2f7d4a";
const STEEL = "#aeb4b8";

/** the centre of the phone */
const PHONE = { x: 0.1, y: 2.75, z: -1.0, turn: 0.42, w: 1.86, h: 1.86 / 0.45 };
/** a crate: 3 rows of 3 on the left wall; x runs from the door to the back */
const CRATE = { x: [-1.75, -0.65, 0.45], y: [2.62, 1.68, 0.74], z: [0.75, 1.15, 1.55], w: 1.0, d: 0.86 };

const SPOTS: Spot[] = [
  { id: "basket", x: -3.9, z: 0.8, r: 1.5, action: "Fill your basket" },
  { id: "pay", x: -4.1, z: 4.6, r: 1.4, action: "Go to the counter" },
  { id: "phone", x: 1.4, z: 1.7, r: 1.3, action: "Try the mobile app" },
  { id: "stock", x: 3.6, z: -3.6, r: 1.6, action: "Follow the order" },
  { id: "door", x: 0.4, z: 6.2, r: 1.0, action: "Back to town" },
];
const BLOCKS: Block[] = [
  { id: "basket", x: -5.9, z: 0.65, turn: 0, hw: 1.0, hd: 1.75, h: 3.4 },
  { id: null, x: -6.3, z: -2.1, turn: 0, hw: 0.7, hd: 0.8, h: 4 },
  { id: "pay", x: -6.1, z: 5.1, turn: 0, hw: 0.7, hd: 1.7, h: 1.6 },
  { id: "stock", x: 5.6, z: -5.8, turn: 0, hw: 1.3, hd: 1.0, h: 2 },
  { id: "stock", x: 5.6, z: -3.3, turn: 0, hw: 0.45, hd: 1.0, h: 1.6 },
  { id: null, x: 5.4, z: 0.6, turn: 0, hw: 0.75, hd: 1.3, h: 1.6 },
  { id: null, x: 3.6, z: 4.2, turn: 0, hw: 0.75, hd: 1.6, h: 2.2 },
];
const CIRCLES: Circle[] = [
  { x: PHONE.x, z: PHONE.z, r: 1.35 },
  { x: -4.3, z: -2.2, r: 0.55 },
  { x: -5.9, z: 3.0, r: 0.4 },
  { x: 5.2, z: 4.3, r: 0.5 },
  { x: -6.0, z: -6.0, r: 0.5 },
];
const n = [Math.sin(PHONE.turn), Math.cos(PHONE.turn)];
const SHOTS: Room["shots"] = {
  basket: { pos: [0.6, 3.5, 0.75], look: [-S, 1.9, 0.75], side: 2.0 },
  pay: { pos: [-1.9, 2.7, 4.9], look: [-6.3, 1.6, 4.9], side: 1.0 },
  phone: { pos: [PHONE.x + n[0] * 6.6, 3.0, PHONE.z + n[1] * 6.6], look: [PHONE.x, PHONE.y, PHONE.z], side: 1.75, back: 0.75, drop: 0.3 },
  stock: { pos: [3.9, 3.7, 1.6], look: [5.3, 2.5, -S], side: 2.6 },
};
const STANDS: Room["stands"] = {
  basket: { x: -4.0, z: 3.2, heading: -Math.PI / 2 - 0.4 },
  pay: { x: -4.6, z: 3.4, heading: -Math.PI / 2 + 0.7 },
  phone: { x: -1.6, z: 1.0, heading: 2.2 },
  stock: { x: 3.4, z: -5.0, heading: 1.9 },
};

/** One crate of vegetables; the crate stands at the origin, open to the top. */
function fill(k: Kit, id: ProductId, rand: () => number) {
  const each = (cols: number, rows: number, fn: (x: number, z: number, i: number) => void) => {
    for (let i = 0; i < cols * rows; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      fn(((c + 0.5) / cols - 0.5) * 0.84 + (rand() - 0.5) * 0.05, ((r + 0.5) / rows - 0.5) * 0.68 + (rand() - 0.5) * 0.05, i);
    }
  };
  const round = (color: string, r: number, cols: number, rows: number, stem: string, scale: [number, number, number] = [1, 0.92, 1]) =>
    each(cols, rows, (x, z) => {
      k.ball(r, color, [x, 0.3, z], { scale, vary: 0.1 });
      k.cyl(0.015, 0.02, 0.09, 4, stem, [x, 0.3 + r * scale[1], z]);
    });
  if (id === "carrots")
    each(6, 1, (x, _, i) => {
      k.cyl(0.085, 0.02, 0.66, 7, i % 2 ? "#e8792b" : "#dc6a20", [x, 0.36, 0.08], { rot: [-1.15, 0, (rand() - 0.5) * 0.3] });
      for (const a of [-0.35, 0, 0.35]) k.cyl(0.0, 0.035, 0.32, 4, "#5c9a3f", [x + a * 0.14, 0.56, -0.29], { rot: [-0.8, 0, -a] });
    });
  else if (id === "squash")
    each(3, 1, (x, _, i) => {
      k.ball(0.19, "#dd9a4c", [x, 0.33, 0.13], { scale: [0.85, 0.9, 1.05] });
      k.cyl(0.11, 0.14, 0.42, 8, "#e0a45a", [x, 0.36, -0.12], { rot: [Math.PI / 2 - 0.15, 0, i * 0.1 - 0.1] });
      k.cyl(0.03, 0.04, 0.08, 5, "#7a6a3a", [x, 0.39, -0.36], { rot: [Math.PI / 2, 0, 0] });
    });
  else if (id === "apples") round("#c33a34", 0.145, 4, 3, "#6b4a2a");
  else if (id === "tomatoes") round("#d9452f", 0.17, 3, 3, "#4d8a3a", [1.05, 0.8, 1.05]);
  else if (id === "oranges") round("#e08a2c", 0.155, 4, 3, "#5b8f3c");
  else if (id === "peppers") round("#4f9a3f", 0.16, 4, 2, "#3c6e2c", [0.85, 1.15, 0.9]);
  else if (id === "cabbage")
    each(3, 2, (x, z) => {
      k.ball(0.21, "#b9d48c", [x, 0.32, z], { scale: [1, 0.85, 1], vary: 0.1 });
      for (let a = 0; a < 5; a++) k.ball(0.15, "#93b967", [x + Math.sin(a * 1.26) * 0.13, 0.27, z + Math.cos(a * 1.26) * 0.13], { scale: [0.8, 0.7, 0.8] });
    });
  else {
    const [a, b] = id === "romaine" ? ["#7fb24a", "#a9cf73"] : ["#3f7a3c", "#4f8f45"];
    each(4, 2, (x, z, i) => {
      for (let j = 0; j < 4; j++)
        k.ball(id === "romaine" ? 0.2 : 0.15, (i + j) % 2 ? a : b, [x + (j - 1.5) * 0.06, 0.4 + rand() * 0.08, z], { scale: id === "romaine" ? [0.42, 1.15, 0.36] : [0.85, 0.95, 0.6], rot: [-0.3, j, (j - 1.5) * 0.25], vary: 0.14 });
    });
  }
}

export function createShop() {
  const shell = createShell(LOOK, 501);
  const { group, k, glow, glass, left, big } = shell;
  const rand = seeded(91);
  const targets: Target[] = [];

  // ── vegetable shelf, fridge and counter on the left wall ──
  left(() => {
    const mid = CRATE.x[1];
    for (const x of [mid - 1.68, mid + 1.68]) {
      k.box(0.12, 3.5, 0.14, WOOD_DARK, [x, 1.72, -S + 0.62], { rot: [-0.24, 0, 0] });
      k.box(0.12, 3.2, 0.12, WOOD_DARK, [x, 1.6, -S + 0.16]);
    }
    CRATE.y.forEach((y, r) => {
      const z = -S + CRATE.z[r];
      k.box(3.4, 0.08, 1.0, WOOD, [mid, y - 0.08, z], { rot: [0.3, 0, 0] });
      k.box(3.4, y - 0.1, 0.08, WOOD_DARK, [mid, (y - 0.1) / 2, z - 0.4]);
    });
    k.box(3.4, 0.45, 1.2, WOOD, [mid, 0.23, -S + 1.3]);
    PRODUCTS.forEach((p, i) => {
      const [x, y, z] = [CRATE.x[i % 3], CRATE.y[Math.floor(i / 3)], -S + CRATE.z[Math.floor(i / 3)]];
      // crates lean towards the visitor
      const tilt = new Kit(520 + i);
      tilt.box(CRATE.w, 0.05, CRATE.d, WOOD_TOP, [0, 0.03, 0]);
      for (const s of [-1, 1]) {
        for (const h of [0.13, 0.28]) {
          tilt.box(CRATE.w, 0.12, 0.05, WOOD_TOP, [0, h, (s * CRATE.d) / 2]);
          tilt.box(0.05, 0.12, CRATE.d, WOOD_TOP, [(s * CRATE.w) / 2, h, 0]);
        }
      }
      fill(tilt, p.id, rand);
      const mesh = tilt.build(solid());
      mesh.rotation.set(0.3, 0, 0);
      const holder = new THREE.Group();
      holder.add(mesh);
      mesh.position.set(x, y, z);
      holder.rotation.y = Math.PI / 2;
      group.add(holder);
      // the price tag on the front board
      const tag = screen(0.62, 0.2, 248);
      clear(tag, "#fffaf1");
      write(tag, money(p.price), tag.W / 2, tag.H / 2 + 3, { size: 46, color: GREEN, weight: 800 });
      tag.done();
      tag.mesh.rotation.set(0.3, 0, 0);
      tag.mesh.position.set(x, y + 0.06, z + CRATE.d / 2 + 0.085);
      holder.add(tag.mesh);
      // in the room: x = z on the wall, z = -x on the wall
      targets.push(target("basket", [z - 0.5, y - 0.1, -x - 0.52], [z + 0.55, y + 0.75, -x + 0.52], p.id));
    });

    // fridge
    const f = 2.1;
    k.box(1.5, 3.9, 1.2, STEEL, [f, 1.97, -S + 0.65], { vary: 0 });
    k.box(1.3, 0.42, 0.04, "#eef2f2", [f, 3.62, -S + 1.27], { vary: 0 });
    k.box(1.26, 2.9, 0.05, "#dfe9ea", [f, 1.82, -S + 1.26], { vary: 0 });
    for (let r = 0; r < 4; r++) {
      const y = 0.5 + r * 0.72;
      k.box(1.24, 0.04, 0.2, "#c3cacc", [f, y, -S + 1.36]);
      for (let i = 0; i < 6; i++) {
        const c = [["#f3f0e6", "#e8e2d0"], ["#d9a441", "#e6c36a"], ["#7c3f63", "#a14f3a"], ["#6fa86a", "#e08a3c"]][r][i % 2];
        const x = f - 0.5 + i * 0.2;
        k.cyl(0.07, 0.07, 0.32, 7, c, [x, y + 0.18, -S + 1.36]);
        k.cyl(0.035, 0.04, 0.1, 6, "#f4f1ea", [x, y + 0.39, -S + 1.36]);
      }
    }
    glass.box(1.3, 2.95, 0.03, "#d8eef0", [f, 1.82, -S + 1.5], { vary: 0 });
    for (const x of [f - 0.66, f + 0.66]) k.box(0.07, 2.95, 0.28, STEEL, [x, 1.82, -S + 1.38], { vary: 0 });
    k.box(0.05, 0.8, 0.08, "#7d8488", [f + 0.55, 1.9, -S + 1.56]);

    // counter: cash register, card reader, QR stand
    k.box(3.3, 1.05, 1.15, WOOD, [-5.1, 0.55, -S + 0.85]);
    k.box(3.45, 0.12, 1.3, WOOD_TOP, [-5.1, 1.12, -S + 0.87]);
    k.box(0.85, 0.26, 0.7, "#d8d5cc", [-5.9, 1.31, -S + 0.8]);
    k.box(0.75, 0.3, 0.34, "#c8c4ba", [-5.9, 1.55, -S + 0.66], { rot: [-0.3, 0, 0] });
    k.box(0.5, 0.3, 0.06, "#3d4a44", [-5.9, 1.92, -S + 0.6], { rot: [-0.2, 0, 0] });
    for (let i = 0; i < 9; i++) k.box(0.09, 0.03, 0.07, "#7f857e", [-6.1 + (i % 3) * 0.14, 1.46, -S + 0.98 + Math.floor(i / 3) * 0.09]);
    k.box(0.26, 0.09, 0.42, "#3b3f42", [-5.1, 1.24, -S + 1.05], { rot: [0.12, 0.2, 0] });
    k.box(0.18, 0.02, 0.14, "#9ed0b0", [-5.1, 1.3, -S + 0.95], { rot: [0.12, 0.2, 0] });
    k.box(0.8, 1.02, 0.06, "#fbf7ec", [-4.2, 1.72, -S + 0.94], { rot: [-0.12, 0, 0], vary: 0 });
    k.box(0.5, 0.06, 0.34, WOOD_DARK, [-4.2, 1.2, -S + 0.95]);
  });

  // fern, robot with a crate, plant
  k.cyl(0.32, 0.24, 0.5, 9, "#b5643a", [-5.9, 0.28, 3.0]);
  for (let i = 0; i < 14; i++) k.ball(0.3, i % 2 ? "#4f8f45" : "#3f7d3b", [-5.9 + Math.sin(i * 2.4) * 0.3, 0.82 + (i % 4) * 0.13, 3.0 + Math.cos(i * 2.4) * 0.3], { scale: [0.2, 1.1, 0.1], rot: [Math.cos(i * 2.4) * 1.0, i * 2.4, 0], vary: 0.12 });
  shell.plant(-6.0, -6.0, 1.1);
  k.at(-4.3, 0, -2.2, 0.9, () => {
    for (const s of [-1, 1]) {
      k.box(0.26, 0.14, 0.4, GREEN, [s * 0.18, 0.12, 0.05]);
      k.cyl(0.1, 0.12, 0.55, 8, "#eef0ea", [s * 0.18, 0.44, 0]);
      k.cyl(0.085, 0.085, 0.5, 8, "#eef0ea", [s * 0.4, 1.12, 0.2], { rot: [-1.0, 0, 0] });
      k.ball(0.12, GREEN, [s * 0.38, 1.3, 0]);
      k.cyl(0.12, 0.12, 0.08, 10, GREEN, [s * 0.4, 1.88, 0], { rot: [0, 0, Math.PI / 2] });
    }
    k.cyl(0.32, 0.25, 0.65, 10, "#eef0ea", [0, 1.05, 0]);
    k.ball(0.4, "#f3f4ee", [0, 1.86, 0], { scale: [1, 0.88, 0.95], detail: 2, vary: 0.02 });
    k.ball(0.33, "#25453a", [0, 1.85, 0.12], { scale: [1, 0.72, 0.9], detail: 2, vary: 0.02 });
    for (const s of [-1, 1]) glow.at(-4.3, 0, -2.2, 0.9, () => glow.ball(0.05, "#b8f5cf", [s * 0.12, 1.88, 0.4], { vary: 0 }));
    k.box(0.8, 0.28, 0.46, WOOD_TOP, [0, 0.98, 0.55]);
    ["#d9452f", "#e8792b", "#5c9a3f", "#e0b33c", "#c33a34", "#4f9a3f"].forEach((c, i) => k.ball(0.12, c, [-0.27 + (i % 3) * 0.27, 1.17, 0.45 + Math.floor(i / 3) * 0.2]));
  });

  // ── hanging plants and lamps ──
  for (const [x, z] of [[-5.1, -6.4], [-6.4, 6.0]]) shell.lamp(x, z);
  for (const [x, z] of [[-6.3, 2.0], [-6.3, -1.0], [-3.2, -6.2]]) {
    for (const a of [0, 2.1, 4.2]) k.cyl(0.012, 0.012, 1.0, 3, "#8a6a45", [x + Math.sin(a) * 0.1, 5.3, z + Math.cos(a) * 0.1], { rot: [Math.cos(a) * -0.2, 0, Math.sin(a) * 0.2] });
    k.cyl(0.26, 0.18, 0.3, 8, "#b5643a", [x, 4.72, z]);
    for (let i = 0; i < 12; i++) k.ball(0.14, i % 2 ? "#5b9a4b" : "#478541", [x + Math.sin(i * 2.4) * 0.26, 4.9 - (i % 4) * 0.17, z + Math.cos(i * 2.4) * 0.26], { scale: [0.8, 1.1, 0.6], vary: 0.12 });
  }

  // ── the phone on its podium ──
  shell.rug(PHONE.x, PHONE.z, [[2.35, "#b99667"], [2.15, "#cdac7c"], [1.95, "#b99667"], [1.75, "#cdac7c"], [1.55, "#b99667"]]);
  k.cyl(1.25, 1.3, 0.42, 28, WOOD_TOP, [PHONE.x, 0.28, PHONE.z], { vary: 0.03 });
  k.at(PHONE.x, 0, PHONE.z, PHONE.turn, () => {
    k.add(plank(roundedRect(PHONE.w + 0.2, PHONE.h + 0.2, 0.24), 0.2), "#34383c", [0, PHONE.y, -0.12], { vary: 0 });
    k.box(0.05, 0.5, 0.1, "#23262a", [PHONE.w / 2 + 0.12, PHONE.y + 0.8, -0.02]);
  });
  const phone = screen(PHONE.w, PHONE.h, 576);
  phone.mesh.position.set(PHONE.x + n[0] * 0.1, PHONE.y, PHONE.z + n[1] * 0.1);
  phone.mesh.rotation.y = PHONE.turn;
  group.add(phone.mesh);
  targets.push(target("phone", [PHONE.x - 1, 0.5, PHONE.z - 0.5], [PHONE.x + 1, 4.9, PHONE.z + 0.5], "next"));

  // ── back wall on the right: stock screen, notes, boxes, scooter ──
  k.box(2.3, 1.5, 0.12, BLACK, [5.35, 4.3, -S + 0.08], { vary: 0 });
  const stock = screen(2.1, 1.3, 840);
  stock.mesh.position.set(5.35, 4.3, -S + 0.15);
  group.add(stock.mesh);
  k.box(2.0, 1.25, 0.1, WOOD_DARK, [5.35, 2.75, -S + 0.06]);
  k.box(1.85, 1.1, 0.12, "#c89562", [5.35, 2.75, -S + 0.07], { vary: 0 });
  for (let i = 0; i < 6; i++) {
    const [x, y] = [4.75 + (i % 3) * 0.58, 3.0 - Math.floor(i / 3) * 0.5];
    k.box(0.36, 0.4, 0.02, i % 2 ? "#fffaf1" : "#f6ecd6", [x, y, -S + 0.15], { rot: [0, 0, (rand() - 0.5) * 0.2], vary: 0 });
    k.ball(0.03, "#c2553d", [x, y + 0.15, -S + 0.17]);
  }
  targets.push(target("stock", [4.2, 1.2, -S], [6.7, 5.1, -S + 0.3]));
  const carton = (x: number, y: number, z: number, w: number, h: number, d: number, turn = 0) =>
    k.at(x, 0, z, turn, () => {
      k.box(w, h, d, CARD, [0, y + h / 2, 0]);
      k.box(w * 0.16, h + 0.01, d + 0.01, CARD_DARK, [0, y + h / 2, 0]);
    });
  carton(6.0, 0.03, -6.1, 1.4, 1.1, 1.2);
  carton(6.0, 1.13, -6.1, 1.1, 0.8, 0.95, 0.12);
  carton(4.7, 0.03, -6.2, 1.0, 0.85, 1.0, -0.1);
  carton(6.1, 0.03, -4.95, 1.1, 0.75, 0.9, 0.06);
  carton(4.7, 0.88, -6.25, 0.7, 0.55, 0.7, 0.25);
  // scooter, facing the front
  k.at(5.6, 0, -3.3, 0.25, () => {
    const body = "#5f9b57";
    for (const z of [-0.75, 0.75]) {
      k.cyl(0.29, 0.29, 0.14, 14, "#2f3234", [0, 0.31, z], { rot: [0, 0, Math.PI / 2] });
      k.cyl(0.13, 0.13, 0.16, 10, "#c9ced0", [0, 0.31, z], { rot: [0, 0, Math.PI / 2] });
    }
    k.ball(0.45, body, [0, 0.66, -0.6], { scale: [0.7, 0.72, 1.15], detail: 2, vary: 0.03 });
    k.box(0.4, 0.09, 0.8, body, [0, 0.36, 0.12]);
    k.box(0.5, 0.85, 0.1, body, [0, 0.76, 0.52], { rot: [-0.25, 0, 0] });
    k.ball(0.26, body, [0, 0.52, 0.76], { scale: [0.6, 0.75, 1.25], vary: 0.03 });
    k.box(0.36, 0.13, 0.85, "#6d4a35", [0, 1.02, -0.55]);
    k.cyl(0.05, 0.05, 0.5, 6, STEEL, [0, 1.3, 0.42], { rot: [-0.25, 0, 0] });
    k.cyl(0.03, 0.03, 0.85, 6, "#3b3f42", [0, 1.5, 0.36], { rot: [0, 0, Math.PI / 2] });
    k.ball(0.16, body, [0, 1.4, 0.44]);
    k.ball(0.09, "#fff3d2", [0, 1.4, 0.58]);
    k.box(0.62, 0.55, 0.55, CARD, [0, 1.38, -0.75]);
    k.box(0.1, 0.56, 0.56, CARD_DARK, [0, 1.38, -0.75]);
  });

  // ── returns table with an open box and a camera ──
  k.box(1.3, 0.1, 2.5, WOOD_TOP, [5.4, 1.1, 0.6]);
  for (const x of [-0.55, 0.55]) for (const z of [-1.1, 1.1]) k.box(0.09, 1.08, 0.09, "#565c63", [5.4 + x, 0.55, 0.6 + z]);
  carton(5.4, 0.03, 0.6, 0.8, 0.5, 0.8, 0.2);
  k.at(5.4, 0, 1.1, 0.15, () => {
    for (const s of [-1, 1]) {
      k.box(0.9, 0.5, 0.04, CARD, [0, 1.4, s * 0.42]);
      k.box(0.04, 0.5, 0.84, CARD, [s * 0.45, 1.4, 0]);
      k.box(0.88, 0.04, 0.34, CARD, [0, 1.7, s * 0.56], { rot: [s * 0.5, 0, 0] });
      k.box(0.34, 0.04, 0.82, CARD, [s * 0.59, 1.7, 0], { rot: [0, 0, s * -0.5] });
    }
    k.box(0.86, 0.04, 0.8, CARD_DARK, [0, 1.18, 0]);
  });
  k.cyl(0.14, 0.17, 0.05, 10, "#e6e7e4", [5.4, 1.18, -0.2]);
  k.cyl(0.03, 0.03, 0.35, 6, "#e6e7e4", [5.4, 1.36, -0.2]);
  k.box(0.2, 0.2, 0.46, "#f0f1ee", [5.4, 1.62, -0.12], { rot: [0.25, 0, 0] });
  k.cyl(0.07, 0.07, 0.06, 10, "#2f3234", [5.4, 1.56, 0.13], { rot: [Math.PI / 2 + 0.25, 0, 0] });

  // ── admin desk ──
  k.box(1.45, 0.1, 3.2, WOOD_TOP, [3.6, 1.15, 4.2]);
  k.box(1.25, 1.05, 0.85, WOOD, [3.6, 0.58, 5.3]);
  for (const y of [0.3, 0.62, 0.94]) k.box(0.04, 0.26, 0.7, WOOD_DARK, [4.24, y, 5.3]);
  k.box(1.25, 1.05, 0.12, WOOD, [3.6, 0.58, 2.75]);
  k.box(0.1, 1.05, 1.75, "#3b3f42", [3.28, 2.1, 4.1], { vary: 0 });
  k.box(0.12, 0.5, 0.14, STEEL, [3.2, 1.42, 4.1]);
  k.box(0.45, 0.05, 0.7, STEEL, [3.25, 1.23, 4.1]);
  k.box(0.32, 0.05, 0.95, "#efeee8", [3.98, 1.23, 4.05]);
  k.box(0.55, 0.32, 0.5, "#4a4f52", [3.6, 1.36, 3.05]);
  k.box(0.02, 0.3, 0.34, "#ffffff", [3.75, 1.6, 3.05], { rot: [0, 0, -0.3] });
  shell.deskLamp(3.35, 1.23, 5.45);
  k.box(0.75, 0.1, 0.75, WOOD_DARK, [5.2, 0.78, 4.3]);
  k.box(0.08, 0.6, 0.7, WOOD_DARK, [5.53, 1.35, 4.3], { rot: [0, 0, -0.1] });
  for (const x of [4.9, 5.5]) for (const z of [-0.3, 0.3]) k.box(0.07, 0.78, 0.07, WOOD_DARK, [x, 0.39, 4.3 + z]);
  const admin = screen(1.62, 0.92, 720);
  admin.mesh.position.set(3.34, 2.1, 4.1);
  admin.mesh.rotation.y = Math.PI / 2;
  group.add(admin.mesh);

  // striped awning over the door
  for (let i = 0; i < 9; i++) k.box(0.33, 0.05, 1.0, i % 2 ? "#f7f3e8" : GREEN, [-0.92 + i * 0.33, 3.22, S + 0.68], { rot: [0.5, 0, 0], vary: 0 });
  for (let i = 0; i < 9; i++) k.cyl(0.165, 0.165, 0.04, 12, i % 2 ? "#f7f3e8" : GREEN, [-0.92 + i * 0.33, 2.97, S + 1.13], { rot: [Math.PI / 2, 0, 0], vary: 0 });
  shell.finish();

  // ── things that move: QR stand, receipt, basket ──
  const qr = screen(0.7, 0.92, 420);
  const stand = new THREE.Group();
  stand.rotation.y = Math.PI / 2;
  qr.mesh.position.set(-4.2, 1.725, -S + 0.98);
  qr.mesh.rotation.x = -0.12;
  const paper = screen(0.52, 0.95, 312);
  paper.mesh.geometry.translate(0, 0.475, 0);
  paper.mesh.material.side = THREE.DoubleSide;
  paper.mesh.position.set(-5.9, 1.5, -S + 1.0);
  paper.mesh.rotation.x = -0.18;
  paper.mesh.visible = false;
  stand.add(qr.mesh, paper.mesh);
  group.add(stand);
  let printed = 0;

  const basket = new Kit(560);
  basket.cyl(0.52, 0.42, 0.45, 12, "#b98d57", [0, 0.25, 0], { vary: 0.12 });
  basket.cyl(0.46, 0.46, 0.02, 12, "#7b5a34", [0, 0.475, 0]);
  basket.add(new THREE.TorusGeometry(0.48, 0.035, 5, 16, Math.PI), "#a67a47", [0, 0.45, 0]);
  const basketMesh = basket.build(solid());
  basketMesh.position.set(-4.35, 0.03, -0.1);
  group.add(basketMesh);
  const COLORS: Record<ProductId, string> = { carrots: "#e8792b", squash: "#dd9a4c", apples: "#c33a34", tomatoes: "#d9452f", oranges: "#e08a2c", peppers: "#4f9a3f", romaine: "#8fbe57", cabbage: "#b9d48c", kale: "#3f7a3c" };
  const items = Array.from({ length: 14 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }));
    const ring = i < 7 ? 0.27 : i < 12 ? 0.15 : 0;
    m.position.set(Math.sin(i * 0.9 + (i > 6 ? 0.4 : 0)) * ring, 0.52 + (i > 6 ? 0.18 : 0) + (i > 11 ? 0.15 : 0), Math.cos(i * 0.9 + (i > 6 ? 0.4 : 0)) * ring);
    m.castShadow = true;
    m.visible = false;
    basketMesh.add(m);
    return m;
  });

  // ── pictures ──
  const drawAdmin = () => {
    clear(admin, "#f5f7f5");
    admin.g.fillStyle = GREEN;
    admin.g.fillRect(0, 0, 150, admin.H);
    write(admin, "Admin web", admin.W / 2 + 75, 70, { size: 44, color: "#24382c", weight: 800 });
    ["Products", "Orders", "Stock receipts", "Returns", "Roles and permissions"].forEach((t, i) => write(admin, t, 200, 150 + i * 56, { size: 32, align: "left", weight: 600, color: "#4a5a50" }));
    admin.done();
  };
  drawAdmin();

  /** A picture that looks like a QR code but holds no data. */
  const drawQr = (shop: Shop) => {
    const { g, W, H: h } = qr;
    clear(qr, "#fffdf6");
    if (shop.paid) {
      g.fillStyle = GREEN;
      g.beginPath();
      g.arc(W / 2, 220, 120, 0, 7);
      g.fill();
      write(qr, "✓", W / 2, 232, { size: 170, color: "#ffffff", weight: 800 });
      write(qr, "PAID", W / 2, 440, { size: 76, color: GREEN, weight: 800 });
      return qr.done();
    }
    const r = seeded(7);
    const cell = 14;
    const [x0, y0] = [(W - 25 * cell) / 2, 38];
    g.globalAlpha = shop.status === "PENDING" ? 1 : 0.22;
    g.fillStyle = "#24382c";
    for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) if (r() < 0.48) g.fillRect(x0 + i * cell, y0 + j * cell, cell, cell);
    for (const [i, j] of [[0, 0], [18, 0], [0, 18]]) {
      g.fillStyle = "#fffdf6";
      g.fillRect(x0 + (i - (i ? 1 : 0)) * cell, y0 + (j - (j ? 1 : 0)) * cell, 8 * cell, 8 * cell);
      g.fillStyle = "#24382c";
      g.fillRect(x0 + i * cell, y0 + j * cell, 7 * cell, 7 * cell);
      g.fillStyle = "#fffdf6";
      g.fillRect(x0 + (i + 1) * cell, y0 + (j + 1) * cell, 5 * cell, 5 * cell);
      g.fillStyle = "#24382c";
      g.fillRect(x0 + (i + 2) * cell, y0 + (j + 2) * cell, 3 * cell, 3 * cell);
    }
    g.globalAlpha = 1;
    g.fillStyle = "#fffdf6";
    g.fillRect(W / 2 - 92, y0 + 140, 184, 70);
    write(qr, "DEMO", W / 2, y0 + 178, { size: 60, color: "#c2553d", weight: 800 });
    write(qr, shop.status === "PENDING" ? money(invoice(shop.cart).total) : "Scan to pay", W / 2, h - 82, { size: 54, color: GREEN, weight: 800 });
    qr.done();
  };
  const drawReceipt = (shop: Shop) => {
    clear(paper, "#ffffff");
    const bill = invoice(shop.cart);
    write(paper, "ORGANIC FOOD", paper.W / 2, 44, { size: 30, weight: 800 });
    write(paper, "demo receipt", paper.W / 2, 78, { size: 20, weight: 600, color: "#7a7268" });
    const line = (a: string, b: string, y: number, weight = 600) => {
      write(paper, a, 14, y, { size: 18, align: "left", weight });
      write(paper, b, paper.W - 14, y, { size: 18, align: "right", weight });
    };
    const list = lines(shop.cart);
    list.slice(0, 6).forEach((l, i) => line(`${l.qty} × ${l.name}`, money(l.price * l.qty), 130 + i * 34));
    if (list.length > 6) line(`+ ${list.length - 6} more`, "", 130 + 6 * 34);
    line("VAT 8%", money(bill.tax), 400);
    line("Shipping", money(bill.shipping), 434);
    line("Total", money(bill.total), 482, 800);
    write(paper, "PAID", paper.W / 2, 530, { size: 30, weight: 800, color: GREEN });
    paper.done();
  };
  const drawBoard = (shop: Shop) => {
    const { g, W, H: h } = big;
    clear(big, "#fbf8ee");
    g.fillStyle = GREEN;
    g.fillRect(0, 0, W, 100);
    write(big, "Organic Food", 44, 54, { size: 48, align: "left", color: "#ffffff", weight: 800 });
    if (!shop.status) {
      write(big, "1,000+ products", W / 2, 215, { size: 92, weight: 800, color: "#24382c" });
      write(big, "Customer web, admin web and mobile app", W / 2, 320, { size: 40, weight: 600, color: "#4a5a50" });
      write(big, "13 use cases · 5 roles · team of 2", W / 2, 390, { size: 40, weight: 600, color: "#4a5a50" });
      write(big, "Fill a basket to place a demo order", W / 2, 500, { size: 34, weight: 700, color: GREEN });
    } else {
      write(big, "demo order", W - 44, 54, { size: 34, align: "right", color: "#ffffff", weight: 600 });
      const now = STEPS.findIndex((s) => s.status === shop.status);
      const x = (i: number) => 150 + (i * (W - 300)) / 3;
      g.fillStyle = "#d9dfd2";
      g.fillRect(x(0), 252, x(3) - x(0), 12);
      g.fillStyle = GREEN;
      if (now > 0) g.fillRect(x(0), 252, x(now) - x(0), 12);
      STEPS.forEach((s, i) => {
        g.fillStyle = i <= now ? GREEN : "#d9dfd2";
        g.beginPath();
        g.arc(x(i), 258, 44, 0, 7);
        g.fill();
        write(big, i <= now ? "✓" : String(i + 1), x(i), 262, { size: 44, color: "#ffffff", weight: 800 });
        write(big, s.label, x(i), 340, { size: 34, weight: i === now ? 800 : 600, color: i === now ? GREEN : "#4a5a50" });
      });
      if (shop.status === "CANCELLED") write(big, "Order cancelled", W / 2, 160, { size: 44, color: "#c2553d", weight: 800 });
      const total = `${count(shop.cart)} items · ${money(invoice(shop.cart).total)}`;
      write(big, total, W / 2, h - 125, { size: 46, weight: 800, color: "#24382c" });
    }
    big.done();
    shell.setBar(0, shop.status ? `Payment: ${shop.paid ? "SUCCESS" : shop.status === "CANCELLED" ? "CANCELLED" : "PENDING"}` : "Spring Boot · React · MySQL", shop.paid ? "#dcefd6" : "#fffaf1");
    shell.setBar(1, shop.status ? `Order: ${shop.status}` : "React Native · payOS", shop.status === "DELIVERED" ? "#dcefd6" : "#fffaf1");
  };
  const drawStock = (shop: Shop) => {
    clear(stock, "#24382c");
    write(stock, "Stock", 40, 56, { size: 46, align: "left", color: "#ffffff", weight: 800 });
    const picked = lines(shop.cart);
    (picked.length ? picked : PRODUCTS).slice(0, 5).forEach((p, i) => {
      const n = stockLeft(shop, p.id);
      write(stock, p.name, 40, 140 + i * 78, { size: 46, align: "left", color: "#dfeadb", weight: 600 });
      write(stock, String(n), stock.W - 40, 140 + i * 78, { size: 50, align: "right", color: n < 100 ? "#ffd977" : "#ffffff", weight: 800 });
    });
    stock.done();
  };

  // screenshots of the app load when the visitor comes close to the phone panel
  const photos = new Map<string, HTMLImageElement>();
  let page = -1;
  const drawPhone = () => {
    const shown = photos.get(APP[page]?.src);
    if (shown?.complete && shown.naturalWidth) phone.g.drawImage(shown, 0, 0, phone.W, phone.H);
    else {
      clear(phone, "#f4faf0");
      write(phone, "Organic Food", phone.W / 2, phone.H / 2 - 70, { size: 66, color: GREEN, weight: 800 });
      write(phone, page < 0 ? "React Native app" : APP[page].title, phone.W / 2, phone.H / 2 + 20, { size: 44, weight: 600, color: "#4a5a50" });
    }
    phone.done();
  };
  /** -1 is the resting picture */
  const setPage = (i: number) => {
    page = i;
    const src = APP[i]?.src;
    if (src && !photos.has(src)) {
      const img = new Image();
      img.crossOrigin = "anonymous"; // a canvas with a picture from another site cannot be drawn in 3D without this
      img.onload = drawPhone;
      img.src = src;
      photos.set(src, img);
    }
    drawPhone();
  };

  const setShop = (shop: Shop) => {
    drawQr(shop);
    drawBoard(shop);
    drawStock(shop);
    if (shop.paid && !paper.mesh.visible) {
      drawReceipt(shop);
      paper.mesh.visible = true;
      printed = 0;
    }
    if (!shop.paid) paper.mesh.visible = false;
    const colors = lines(shop.cart).flatMap((l) => Array.from({ length: l.qty }, () => COLORS[l.id]));
    items.forEach((m, i) => {
      m.visible = i < colors.length;
      if (m.visible) m.material.color.set(colors[i]);
    });
  };
  setShop(EMPTY_SHOP);
  setPage(-1);

  const room: Room = {
    place: "organic",
    group,
    spots: SPOTS,
    blocks: BLOCKS,
    circles: CIRCLES,
    shots: SHOTS,
    stands: STANDS,
    pick: pickFrom(targets),
    reset() {},
    update(_t, dt) {
      if (paper.mesh.visible && printed < 1) {
        printed = Math.min(1, printed + dt / 1.6);
        paper.mesh.scale.y = Math.max(0.01, printed);
      }
    },
  };
  return { ...room, setShop, setPage };
}
