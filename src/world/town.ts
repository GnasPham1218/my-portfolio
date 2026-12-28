import * as THREE from "three";
import { Kit, plank, polygon, roundedRect, seeded, solid } from "./kit";
import { atDoor, ISLAND_RADIUS, PLACES, type Circle, type Place } from "./places";

export interface Town {
  group: THREE.Group;
  /** middle line of the stream: the dog wades through it or jumps over */
  stream: [number, number][];
  /** round things the dog cannot walk through (buildings are handled from PLACES) */
  blocks: Circle[];
  update: (t: number, dt: number) => void;
}

const BASE = import.meta.env.BASE_URL;
const place = (id: Place["id"]) => PLACES.find((p) => p.id === id)!;
type P2 = [number, number];

const GRASS = "#9cbf5b";
const STONE = ["#cbbda9", "#bfb09b", "#d5c8b5", "#b7a893"];
const WOOD = "#9a6236";
const LEAF = ["#7fa647", "#8bb150", "#749a40"];

// ─── Ground ──────────────────────────────────────────────────────────────────
function island(k: Kit) {
  const rand = seeded(7);
  const n = 40;
  const wobble = Array.from({ length: n }, () => 0.955 + rand() * 0.07);
  const ring = (radius: number, y: number, rough = 0, bump = 0) =>
    wobble.map((w, i) => {
      const a = (i / n) * Math.PI * 2;
      const r = radius * w * (1 + (rand() - 0.5) * rough);
      return new THREE.Vector3(Math.sin(a) * r, y + (rand() - 0.5) * bump, Math.cos(a) * r);
    });
  const skin = (top: THREE.Vector3[], bottom: THREE.Vector3[], color: string, vary: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      pts.push(top[i], bottom[i], bottom[j], top[i], bottom[j], top[j]);
    }
    k.add(new THREE.BufferGeometry().setFromPoints(pts), color, [0, 0, 0], { vary });
  };
  // flat top, in rings so the green changes slightly
  const radii = [0.01, 0.2, 0.4, 0.6, 0.8, 1].map((f) => ring(ISLAND_RADIUS * f, 0));
  for (let i = 0; i < radii.length - 1; i++) skin(radii[i], radii[i + 1], GRASS, 0.025);
  const lip = ring(ISLAND_RADIUS * 1.005, -1.1, 0.01, 0.5);
  skin(radii[5], lip, "#86a94b", 0.06);
  const layers: [number, number, string][] = [
    [0.97, -3, "#8a6246"],
    [0.86, -5.2, "#765240"],
    [0.62, -8, "#815c45"],
    [0.34, -10.6, "#6d4b3a"],
    [0.02, -12.6, "#7a5642"],
  ];
  // how far the grass reaches in a given direction
  const edge = (a: number) => {
    const f = ((a / (Math.PI * 2) + 1) % 1) * n;
    const i = Math.floor(f) % n;
    return ISLAND_RADIUS * (wobble[i] + (wobble[(i + 1) % n] - wobble[i]) * (f % 1));
  };
  let last = lip;
  for (const [f, y, color] of layers) {
    const next = ring(ISLAND_RADIUS * f, y, 0.09, 1);
    skin(last, next, color, 0.09);
    last = next;
  }
  return edge;
}

function paving(k: Kit) {
  const rand = seeded(21);
  const stone = (x: number, z: number, w: number, d: number, rot: number) =>
    k.box(w, 0.1, d, STONE[Math.floor(rand() * STONE.length)], [x, 0.02 + rand() * 0.02, z], { rot: [0, rot, 0], vary: 0.03 });

  // round plaza
  k.cyl(8.2, 8.2, 0.06, 40, "#a99a86", [0, 0, 0], { vary: 0 });
  for (let r = 3.3; r < 8.1; r += 0.8) {
    const count = Math.round((Math.PI * 2 * r) / 1.15);
    for (let i = 0; i < count; i++) {
      const a = ((i + (r * 3.7) % 1) / count) * Math.PI * 2;
      stone(Math.sin(a) * r, Math.cos(a) * r, 1.05, 0.7, a);
    }
  }
  // roads
  const road = (pts: P2[], width: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const turn = Math.atan2(bx - ax, bz - az);
      k.at((ax + bx) / 2, 0, (az + bz) / 2, turn, () => {
        k.box(width + 0.12, 0.05, len + 0.4, "#a99a86", [0, 0, 0], { vary: 0 });
        const across = Math.round(width / 0.85);
        const w = width / across;
        for (let z = -len / 2 + 0.35; z < len / 2; z += 0.72)
          for (let c = 0; c < across; c++) stone(-width / 2 + w * (c + 0.5), z, w - 0.09 - rand() * 0.06, 0.62, (rand() - 0.5) * 0.06);
      });
    }
  };
  const door = (id: Place["id"], out: number): P2 => {
    const d = atDoor(place(id), out);
    return [d.x, d.z];
  };
  road([door("home", 0.4), [0, -7.6]], 2.6);
  road([door("maifit", 0), [-6.2, -4.6]], 2.6);
  road([door("organic", 0), [6.2, -4.6]], 2.6);
  road([[-29.4, 0.6], [-7.6, 0.6]], 2.6);
  road([[29.4, 0.6], [7.6, 0.6]], 2.6);
  road([[0, 7.6], [0, 29.4]], 3.4);
  road([door("mesub", 0), [-8.4, 18.4], [-1.4, 18.4]], 2.4);
  road([door("contact", 0), [10.6, 11.2], [5.9, 5.4]], 2.4);
}

// ─── Shared building parts ───────────────────────────────────────────────────
function gable(k: Kit, w: number, d: number, y: number, rise: number, over: number, color: string) {
  // two slopes made of rows of shingles
  const rand = seeded(Math.round(w * 100));
  const half = w / 2 + over;
  const slope = Math.hypot(half, rise);
  const angle = Math.atan2(rise, half);
  const long = d + over * 1.6;
  for (const s of [-1, 1]) {
    const mid: [number, number, number] = [(s * half) / 2, y + rise / 2, 0];
    k.box(slope, 0.18, long, color, mid, { rot: [0, 0, -s * angle], vary: 0.03 });
    const rows = Math.round(slope / 0.85);
    for (let r = 0; r < rows; r++) {
      const f = (r + 0.5) / rows;
      const cols = Math.round(long / 1.05);
      for (let c = 0; c < cols; c++) {
        const lift = 0.13 + rand() * 0.05;
        const z = -long / 2 + ((c + 0.5) / cols) * long;
        const x = s * half * (1 - f) + Math.sin(angle) * s * lift;
        k.box(slope / rows + 0.07, 0.1, long / cols - 0.03, color, [x, y + rise * f + Math.cos(angle) * lift, z], { rot: [0, 0, -s * (angle - 0.05)], vary: 0.09 });
      }
    }
  }
  k.box(0.34, 0.22, long + 0.05, color, [0, y + rise + 0.17, 0], { rot: [0, 0, 0], vary: 0.04 });
}

function flatRoof(k: Kit, w: number, d: number, y: number, rim: string, top: string) {
  k.box(w, 0.2, d, top, [0, y, 0]);
  const t = 0.42;
  k.box(w + 0.5, 0.75, t, rim, [0, y + 0.12, d / 2 + 0.02]);
  k.box(w + 0.5, 0.75, t, rim, [0, y + 0.12, -d / 2 - 0.02]);
  k.box(t, 0.75, d + 0.4, rim, [w / 2 + 0.03, y + 0.12, 0]);
  k.box(t, 0.75, d + 0.4, rim, [-w / 2 - 0.03, y + 0.12, 0]);
}

function airCon(k: Kit, x: number, y: number, z: number) {
  k.box(1.4, 0.5, 1.1, "#a9aba9", [x, y + 0.3, z]);
  k.cyl(0.36, 0.36, 0.06, 10, "#6f7371", [x, y + 0.58, z]);
  k.cyl(0.13, 0.13, 0.09, 6, "#c9cbc9", [x, y + 0.6, z]);
}

function window4(k: Kit, x: number, y: number, z: number, w: number, h: number, frame: string, turn = 0) {
  k.at(x, y, z, turn, () => {
    k.box(w + 0.24, h + 0.24, 0.12, frame, [0, 0, 0]);
    k.box(w, h, 0.08, "#7fa9b8", [0, 0, 0.05]);
    k.box(0.08, h, 0.1, frame, [0, 0, 0.07]);
    k.box(w, 0.08, 0.1, frame, [0, 0, 0.07]);
    k.box(w + 0.4, 0.12, 0.28, frame, [0, -h / 2 - 0.14, 0.06]);
  });
}

function crate(k: Kit, x: number, z: number, turn: number, goods: string, kind: "round" | "long") {
  k.at(x, 0, z, turn, () => {
    k.box(1.5, 0.1, 1, WOOD, [0, 0.14, 0]);
    for (const s of [-1, 1]) {
      for (const y of [0.24, 0.5]) k.box(1.55, 0.2, 0.08, WOOD, [0, y, s * 0.5], { vary: 0.08 });
      for (const y of [0.24, 0.5]) k.box(0.08, 0.2, 1, WOOD, [s * 0.75, y, 0], { vary: 0.08 });
    }
    k.box(1.4, 0.3, 0.9, "#6d4526", [0, 0.32, 0]);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const px = -0.52 + i * 0.35;
        const pz = -0.29 + j * 0.29;
        if (kind === "round") {
          k.ball(0.19, goods, [px, 0.6 + ((i + j) % 2) * 0.05, pz], { detail: 0, vary: 0.1 });
          k.cyl(0.02, 0.02, 0.08, 4, "#5b7d34", [px, 0.8 + ((i + j) % 2) * 0.05, pz]);
        } else {
          k.cyl(0.1, 0.02, 0.5, 5, goods, [px, 0.62, pz], { rot: [0.95, 0, 0.1], vary: 0.1 });
          k.cyl(0, 0.07, 0.2, 4, "#6f9a3c", [px, 0.78, pz + 0.25], { rot: [0.95, 0, 0] });
        }
      }
  });
}

// ─── Buildings (each one drawn with its door towards +z) ─────────────────────
function house(k: Kit, glow: Kit) {
  const w = 8.2;
  const d = 6.6;
  k.box(w + 0.7, 0.6, d + 0.7, "#8f8880", [0, 0.2, 0], { vary: 0.05 });
  k.box(w - 0.5, 4.3, d - 0.5, "#8b5730", [0, 2.6, 0]);
  const rows = 8;
  for (let r = 0; r < rows; r++) {
    const y = 0.78 + r * 0.53;
    const odd = r % 2 ? 0.24 : 0;
    for (const s of [-1, 1]) {
      k.cyl(0.29, 0.29, w + 1.1, 7, "#a86d3d", [0, y, s * (d / 2 - 0.2)], { rot: [0, 0, Math.PI / 2], vary: 0.07 });
      k.cyl(0.29, 0.29, d + 1.1, 7, "#a0673a", [s * (w / 2 - 0.2), y + odd * 0.4, 0], { rot: [Math.PI / 2, 0, 0], vary: 0.07 });
      for (const e of [-1, 1]) k.cyl(0.2, 0.2, 0.04, 7, "#d9a263", [s * (w / 2 + 0.56), y, e * (d / 2 - 0.2)], { rot: [0, 0, Math.PI / 2] });
    }
  }
  // plank gable
  for (const s of [-1, 1])
    k.add(plank(polygon([[-w / 2 - 0.1, 0], [w / 2 + 0.1, 0], [0, 3.8]]), 0.25), "#8a5831", [0, 4.85, s > 0 ? d / 2 - 0.35 : -d / 2 + 0.1]);
  for (let i = -5; i <= 5; i++) {
    const h = 3.7 * (1 - Math.abs(i * 0.68) / (w / 2 + 0.1));
    if (h > 0.2) k.box(0.6, h, 0.08, "#955f35", [i * 0.68, 4.85 + h / 2, d / 2 - 0.07], { vary: 0.07 });
  }
  gable(k, w, d + 0.6, 4.75, 4.1, 0.85, "#e27632");
  // chimney
  k.box(1.25, 4.2, 1.25, "#8d8883", [2.5, 7.6, -1], { vary: 0.06 });
  for (let i = 0; i < 12; i++) k.box(0.6, 0.27, 0.06, i % 3 ? "#7b7671" : "#a29c96", [2.5 + ((i % 2) - 0.5) * 0.56, 6.6 + Math.floor(i / 2) * 0.42, -0.35]);
  k.box(1.6, 0.3, 1.6, "#6f6a66", [2.5, 9.75, -1]);
  // door, step and lit window with a desk
  const f = d / 2 + 0.12;
  k.box(1.9, 3.1, 0.2, "#6f431f", [-1.2, 2.05, f]);
  k.box(1.5, 2.75, 0.2, "#935a2c", [-1.2, 1.95, f + 0.08], { vary: 0.05 });
  k.box(0.75, 0.75, 0.1, "#54707f", [-1.2, 2.65, f + 0.18]);
  k.ball(0.08, "#d9b25a", [-0.65, 1.85, f + 0.24]);
  k.box(2.7, 0.42, 1.2, "#a19a91", [-1.2, 0.15, f + 0.55], { vary: 0.05 });
  k.box(2.7, 0.22, 0.7, "#b0a99f", [-1.2, 0.08, f + 1.3], { vary: 0.05 });
  k.box(3, 2.2, 0.16, "#6f431f", [1.95, 2.55, f]);
  glow.box(2.6, 1.8, 0.1, "#ffd08a", [1.95, 2.55, f + 0.06], { vary: 0 });
  k.box(2.5, 0.12, 0.34, "#7b4a22", [1.95, 1.98, f + 0.22]);
  k.box(1.0, 0.64, 0.07, "#2b2d33", [1.95, 2.52, f + 0.2]);
  glow.box(0.86, 0.5, 0.04, "#8fe3ef", [1.95, 2.53, f + 0.25], { vary: 0 });
  k.box(0.12, 0.2, 0.08, "#2b2d33", [1.95, 2.12, f + 0.2]);
  k.box(0.22, 0.42, 0.16, "#2b2d33", [1.12, 2.22, f + 0.22]);
  k.box(0.7, 0.05, 0.18, "#d9d3c8", [1.95, 2.06, f + 0.34]);
  k.box(3.2, 0.18, 0.5, "#7b4a22", [1.95, 1.4, f + 0.12]);
  k.box(0.12, 2.2, 0.12, "#6f431f", [3.4, 2.55, f + 0.1]);
  // blank board for the sign
  k.box(3.1, 1.0, 0.16, "#c99a5f", [0, 6.0, d / 2 + 0.12], { vary: 0.03 });
}

function gym(k: Kit, glass: Kit) {
  const s = 8.6;
  const h = s / 2;
  const blue = "#3f86c4";
  const light = "#65a8dc";
  k.box(s + 0.3, 0.5, s + 0.3, "#2f6ba3", [0, 0.2, 0]);
  k.box(s - 0.4, 0.1, s - 0.4, "#6d7780", [0, 0.5, 0]);
  // solid back and right walls, glass front and left
  k.box(s, 4.2, 0.3, light, [0, 2.5, -h + 0.15]);
  k.box(0.3, 4.2, s, light, [h - 0.15, 2.5, 0]);
  window4(k, h + 0.02, 2.5, -1.6, 2.4, 2, blue, Math.PI / 2);
  const wall = (posts: number[]) => {
    k.box(s, 0.95, 0.34, blue, [0, 4.15, h - 0.15]);
    k.box(s, 0.35, 0.34, blue, [0, 0.65, h - 0.15]);
    for (const x of posts) k.box(0.34, 4, 0.36, blue, [x, 2.5, h - 0.15]);
    glass.box(s - 0.4, 3, 0.06, "#cfeaf5", [0, 2.3, h - 0.15], { vary: 0 });
  };
  wall([-h + 0.17, -1.35, 1.35, h - 0.17]);
  k.at(0, 0, 0, -Math.PI / 2, () => wall([-h + 0.17, 0, h - 0.17]));
  // double door
  for (const x of [-1.15, 0, 1.15]) k.box(0.12, 3, 0.14, "#dbe6ee", [x, 2.05, h + 0.08]);
  k.box(2.4, 0.14, 0.14, "#dbe6ee", [0, 3.5, h + 0.08]);
  for (const x of [-0.18, 0.18]) k.box(0.06, 0.8, 0.12, "#39424b", [x, 2, h + 0.16]);
  k.box(2.9, 0.24, 1.2, "#a9b2ba", [0, 0.08, h + 0.6]);
  // inside: dumbbell racks and a squat rack, seen through the glass
  const rack = (x: number, z: number, turn: number) =>
    k.at(x, 0.5, z, turn, () => {
      for (const y of [0.45, 1.05, 1.65]) {
        k.box(2.5, 0.08, 0.5, "#4c545c", [0, y, 0]);
        for (let i = -2; i <= 2; i++) {
          k.cyl(0.05, 0.05, 0.42, 5, "#c2c9cf", [i * 0.48, y + 0.18, 0], { rot: [Math.PI / 2, 0, 0] });
          for (const e of [-1, 1]) k.cyl(0.15, 0.15, 0.13, 7, y > 1 ? "#33383e" : "#ee7f22", [i * 0.48, y + 0.18, e * 0.19], { rot: [Math.PI / 2, 0, 0] });
        }
      }
      for (const x2 of [-1.25, 1.25]) k.box(0.1, 1.9, 0.5, "#4c545c", [x2, 0.9, 0]);
    });
  rack(-3.2, -1.9, -Math.PI / 2);
  rack(-3.2, 1.9, -Math.PI / 2);
  k.at(2.4, 0.5, 1.6, 0.2, () => {
    for (const x of [-0.8, 0.8]) k.box(0.13, 2.6, 0.13, "#e9eef2", [x, 1.3, 0]);
    k.box(1.7, 0.13, 0.13, "#e9eef2", [0, 2.6, 0]);
    k.cyl(0.045, 0.045, 2.8, 6, "#c2c9cf", [0, 1.75, 0.15], { rot: [0, 0, Math.PI / 2] });
    for (const x of [-1.2, 1.2]) k.cyl(0.42, 0.42, 0.14, 12, "#33383e", [x, 1.75, 0.15], { rot: [0, 0, Math.PI / 2] });
  });
  flatRoof(k, s, s, 4.85, blue, "#454a50");
  airCon(k, -0.6, 4.9, -1);
}

function shop(k: Kit, glow: Kit) {
  const w = 8.6;
  const d = 7.8;
  const green = "#8dbb6c";
  const pale = "#b7d79c";
  k.box(w + 0.3, 0.5, d + 0.3, "#6e9652", [0, 0.2, 0]);
  k.box(w, 4.4, d, green, [0, 2.5, 0]);
  for (const x of [-w / 2, w / 2]) k.box(0.4, 4.4, 0.4, pale, [x, 2.5, d / 2]);
  const f = d / 2;
  // shop window, door and produce behind
  for (const x of [-2.6, 2.6]) {
    k.box(2.9, 2.2, 0.16, pale, [x, 2.2, f + 0.02]);
    k.box(2.6, 1.9, 0.12, "#5f4630", [x, 2.2, f + 0.08]);
    for (let i = 0; i < 6; i++)
      for (const y of [1.6, 2.35]) k.ball(0.19, ["#d8452f", "#f0a030", "#7fae3c", "#e87b25", "#c8d44a", "#a9336b"][(i + Math.round(y)) % 6], [x - 1.05 + i * 0.42, y, f + 0.16], { detail: 0, vary: 0.1 });
    for (const y of [1.38, 2.12]) k.box(2.6, 0.08, 0.3, "#b98550", [x, y, f + 0.14]);
  }
  k.box(1.7, 3, 0.16, pale, [0, 2, f + 0.04]);
  k.box(1.4, 2.7, 0.12, "#4f7a3c", [0, 1.9, f + 0.12]);
  k.box(1.05, 1.5, 0.1, "#a9ced4", [0, 2.35, f + 0.18]);
  k.ball(0.07, "#e8e2d0", [0.52, 1.75, f + 0.24]);
  k.box(2.4, 0.22, 1, "#b9b2a6", [0, 0.06, f + 0.5]);
  // striped awning
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    const x = -w / 2 + ((i + 0.5) / stripes) * w;
    const c = i % 2 ? "#f6f4ea" : "#6fa650";
    k.box(w / stripes, 0.12, 1.9, c, [x, 3.55, f + 0.85], { rot: [0.42, 0, 0], vary: 0.01 });
    k.box(w / stripes, 0.42, 0.1, c, [x, 2.98, f + 1.72], { vary: 0.01 });
  }
  // wide board for the logo
  k.box(6.2, 2.5, 0.3, "#6fa650", [0, 5.7, f + 0.1]);
  glow.box(5.8, 2.1, 0.12, "#f3efdc", [0, 5.7, f + 0.26], { vary: 0 });
  for (const s of [-1, 1]) {
    window4(k, s * (w / 2 + 0.03), 2.6, -1.8, 1.4, 1.7, "#f1f3e6", (s * Math.PI) / 2);
    window4(k, s * (w / 2 + 0.03), 2.6, 1.2, 1.4, 1.7, "#f1f3e6", (s * Math.PI) / 2);
  }
  flatRoof(k, w, d, 4.85, pale, "#7fae5e");
  airCon(k, -1, 4.9, -1.6);
  crate(k, -3.4, f + 1.5, 0.05, "#ef8526", "long");
  crate(k, -1.9, f + 2.5, 0.2, "#d63a2b", "round");
  crate(k, 3.3, f + 1.5, -0.08, "#f09a2c", "round");
}

function library(k: Kit) {
  const w = 8;
  const d = 7.6;
  const wall = "#a32d68";
  const trim = "#8b57ad";
  k.box(w + 0.4, 0.6, d + 0.4, "#6d2350", [0, 0.22, 0]);
  k.box(w, 4.4, d, wall, [0, 2.5, 0], { vary: 0.03 });
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) k.box(0.55, 4.5, 0.55, "#8a2559", [x, 2.5, z]);
  const arch = (x: number, z: number, turn: number) =>
    k.at(x, 0, z, turn, () => {
        const shape = (r: number, h: number) => {
          const s = new THREE.Shape();
          s.moveTo(-r, 0);
          s.lineTo(r, 0);
          s.lineTo(r, h);
          s.absarc(0, h, r, 0, Math.PI, false);
          return s;
        };
        k.add(plank(shape(0.78, 1.45), 0.14), "#f0dfb8", [0, 1.35, 0]);
        k.add(plank(shape(0.62, 1.42), 0.05), "#ffcf85", [0, 1.48, 0.12], { vary: 0.02 });
        for (const bx of [-0.21, 0.21]) k.box(0.07, 1.9, 0.06, "#f0dfb8", [bx, 2.4, 0.19]);
        for (const y of [2.0, 2.55, 3.05]) k.box(1.2, 0.07, 0.06, "#f0dfb8", [0, y, 0.19]);
        k.box(1.8, 0.16, 0.34, "#f0dfb8", [0, 1.3, 0.1]);
    });
  arch(-2.6, d / 2, 0);
  arch(2.6, d / 2, 0);
  for (const s of [-1, 1]) for (const z of [-2.3, 0, 2.3]) arch((s * w) / 2, z, (s * Math.PI) / 2);
  // door with a small pediment
  const f = d / 2;
  for (const x of [-1.05, 1.05]) k.box(0.32, 2.9, 0.4, trim, [x, 1.95, f + 0.12]);
  k.add(plank(polygon([[-1.5, 0], [1.5, 0], [0, 0.75]]), 0.55), trim, [0, 3.4, f]);
  k.box(1.8, 2.8, 0.14, "#43296a", [0, 1.9, f + 0.06]);
  k.box(0.06, 2.7, 0.06, "#2c1a49", [0, 1.9, f + 0.15]);
  for (const x of [-0.45, 0.45]) for (const y of [1.3, 2.4]) k.box(0.6, 0.85, 0.05, "#543487", [x, y, f + 0.14]);
  for (const x of [-0.14, 0.14]) k.ball(0.06, "#e6c25c", [x, 1.8, f + 0.2]);
  k.box(3.1, 0.4, 1.0, "#a08fae", [0, 0.16, f + 0.5]);
  k.box(3.1, 0.2, 0.6, "#b3a4bf", [0, 0.08, f + 1.2]);
  flatRoof(k, w, d, 4.85, trim, "#6b3b86");
}

function postOffice(k: Kit) {
  const w = 5.4;
  const d = 4.6;
  const yellow = "#f2c33c";
  k.box(w + 0.4, 0.6, d + 0.4, "#d8cfbd", [0, 0.2, 0]);
  k.box(w, 3.3, d, yellow, [0, 2.05, 0], { vary: 0.03 });
  for (const s of [-1, 1]) k.add(plank(polygon([[-w / 2, 0], [w / 2, 0], [0, 2.1]]), 0.2), yellow, [0, 3.68, s > 0 ? d / 2 - 0.2 : -d / 2]);
  gable(k, w, d, 3.6, 2.3, 0.5, "#4a4648");
  const f = d / 2;
  k.box(1.5, 2.7, 0.14, "#fdf6e3", [0, 1.75, f + 0.02]);
  k.box(1.2, 2.4, 0.12, "#9a6236", [0, 1.65, f + 0.1]);
  k.box(0.8, 0.85, 0.08, "#7fa9b8", [0, 2.25, f + 0.16]);
  k.ball(0.06, "#e6c25c", [0.44, 1.55, f + 0.2]);
  for (const x of [-1.75, 1.75]) window4(k, x, 2.2, f + 0.03, 0.85, 1.25, "#fdf6e3");
  for (const s of [-1, 1]) window4(k, s * (w / 2 + 0.03), 2.2, 0, 1.3, 1.25, "#fdf6e3", (s * Math.PI) / 2);
  k.box(2.7, 0.8, 0.14, "#e9d6a8", [0, 3.85, f + 0.12], { vary: 0.02 });
  k.box(2, 0.24, 0.9, "#c7beae", [0, 0.06, f + 0.45]);
  // big mailbox beside the path
  k.at(2.7, 0, f + 1.9, 0.15, () => {
    for (const x of [-0.42, 0.42]) for (const z of [-0.32, 0.32]) k.box(0.16, 0.5, 0.16, "#2d4f8e", [x, 0.25, z]);
    k.box(1.15, 1.15, 0.95, "#d8322f", [0, 1.05, 0]);
    k.cyl(0.475, 0.475, 1.15, 12, "#d8322f", [0, 1.62, 0], { rot: [0, 0, Math.PI / 2] });
    k.box(0.75, 0.1, 0.06, "#7e1715", [0, 1.62, 0.47]);
    k.box(0.8, 0.5, 0.04, "#f4efe4", [0, 1.12, 0.49]);
    k.add(plank(polygon([[-0.4, 0.25], [0.4, 0.25], [0, -0.08]]), 0.02), "#d9d0bf", [0, 1.12, 0.51]);
  });
}

// ─── Nature and street furniture ─────────────────────────────────────────────
function tree(k: Kit, x: number, z: number, size: number, blocks: Circle[]) {
  const rand = seeded(Math.round(x * 31 + z * 17 + 900));
  k.at(x, 0, z, rand() * 6, () => {
    k.cyl(0.2 * size, 0.36 * size, 2.6 * size, 6, "#80522f", [0, 1.3 * size, 0]);
    k.cyl(0.08 * size, 0.14 * size, 1.3 * size, 5, "#80522f", [0.5 * size, 2.4 * size, 0], { rot: [0, 0, -0.8] });
    const blob = (r: number, bx: number, by: number, bz: number) =>
      k.ball(r * size, LEAF[Math.floor(rand() * 3)], [bx * size, by * size, bz * size], { scale: [1, 1.08, 1], vary: 0.11, rot: [rand() * 3, rand() * 3, 0] });
    blob(1.45, 0, 4.1, 0);
    blob(0.95, 1.15, 3.2, 0.3);
    blob(0.85, -1.05, 3.25, -0.3);
    blob(0.8, 0.1, 3.1, 1.0);
  });
  blocks.push({ x, z, r: 0.55 * size });
}

function bush(k: Kit, x: number, z: number, r = 0.75) {
  k.ball(r, LEAF[1], [x, r * 0.62, z], { scale: [1, 0.85, 1], vary: 0.1 });
  k.ball(r * 0.7, LEAF[2], [x + r * 0.85, r * 0.42, z + r * 0.25], { scale: [1, 0.85, 1], vary: 0.1 });
}

function flowers(k: Kit, x: number, z: number, turn: number, len: number) {
  const rand = seeded(Math.round(x * 50 + z * 9 + 500));
  k.at(x, 0, z, turn, () => {
    k.box(len, 0.3, 1.0, "#7b4b28", [0, 0.12, 0]);
    k.box(len - 0.2, 0.3, 0.8, "#5a3a22", [0, 0.17, 0]);
    for (let i = 0; i < len * 7; i++) {
      const px = (rand() - 0.5) * (len - 0.4);
      const pz = (rand() - 0.5) * 0.6;
      const h = 0.25 + rand() * 0.25;
      k.ball(0.14, "#7da548", [px, 0.34, pz], { detail: 0, vary: 0.12 });
      k.ball(0.09, ["#fff6ec", "#f3b8c4", "#f7d774"][Math.floor(rand() * 3)], [px, 0.3 + h, pz], { detail: 0, vary: 0.05 });
    }
  });
}

function lamp(k: Kit, glow: Kit, x: number, z: number, blocks: Circle[]) {
  k.cyl(0.13, 0.22, 0.4, 6, "#33363b", [x, 0.2, z]);
  k.cyl(0.06, 0.08, 2.7, 6, "#33363b", [x, 1.6, z]);
  k.box(0.42, 0.06, 0.42, "#33363b", [x, 2.95, z]);
  glow.cyl(0.2, 0.14, 0.42, 4, "#ffe2a0", [x, 3.18, z], { vary: 0 });
  k.cyl(0.05, 0.34, 0.24, 4, "#33363b", [x, 3.5, z]);
  blocks.push({ x, z, r: 0.28 });
}

function bench(k: Kit, x: number, z: number, turn: number, blocks: Circle[]) {
  k.at(x, 0, z, turn, () => {
    for (const sx of [-0.85, 0.85]) {
      k.box(0.1, 0.5, 0.6, "#3b3b3d", [sx, 0.25, 0]);
      k.box(0.1, 0.75, 0.1, "#3b3b3d", [sx, 0.8, -0.3], { rot: [-0.15, 0, 0] });
    }
    for (const bz of [-0.2, 0.02, 0.24]) k.box(2.2, 0.08, 0.19, "#a5683a", [0, 0.53, bz], { vary: 0.06 });
    for (const by of [0.8, 1.05]) k.box(2.2, 0.18, 0.07, "#a5683a", [0, by, -0.33], { rot: [-0.15, 0, 0], vary: 0.06 });
  });
  blocks.push({ x, z, r: 0.85 });
}

function fences(k: Kit) {
  const run = (from: number, to: number) => {
    const r = 28.7;
    const n = Math.round(((to - from) * r) / 2.3);
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      k.box(0.26, 1.15, 0.26, "#8a5830", [Math.sin(a) * r, 0.55, Math.cos(a) * r], { rot: [0, a, 0], vary: 0.06 });
      if (i === n) continue;
      const b = a + (to - from) / n / 2;
      for (const y of [0.42, 0.85]) k.box(2.35, 0.17, 0.1, "#9d673a", [Math.sin(b) * r, y, Math.cos(b) * r], { rot: [0, b, 0], vary: 0.07 });
    }
  };
  run(-1.42, -0.12); // front left
  run(0.78, 1.42); // front right
  run(1.72, 2.5); // back right
  run(2.72, 3.56); // behind the house
  run(3.78, 4.56); // back left
}

const STREAM: P2[] = [[4.6, 11.4], [7.2, 14.6], [9.2, 17.6], [11.6, 20.4], [13.2, 23.6], [14.6, 26.2]];

/** A ribbon that follows points, for the stream and the falls. */
function ribbon(points: THREE.Vector3[], widths: number[], side: THREE.Vector3) {
  const pos: number[] = [];
  const uv: number[] = [];
  let v = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const l = a.distanceTo(b);
    const p = [
      a.clone().addScaledVector(side, -widths[i]),
      a.clone().addScaledVector(side, widths[i]),
      b.clone().addScaledVector(side, -widths[i + 1]),
      b.clone().addScaledVector(side, widths[i + 1]),
    ];
    const t = [[0, v], [1, v], [0, v + l], [1, v + l]];
    for (const q of [0, 2, 1, 1, 2, 3]) {
      pos.push(p[q].x, p[q].y, p[q].z);
      uv.push(t[q][0], t[q][1] / 4);
    }
    v += l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function waterTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#7fc4d4";
  g.fillRect(0, 0, 64, 128);
  const rand = seeded(5);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = rand() > 0.45 ? "rgba(214,243,248,.75)" : "rgba(84,163,186,.55)";
    g.fillRect(rand() * 60, rand() * 118, 2 + rand() * 5, 8 + rand() * 26);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ─── Signs ───────────────────────────────────────────────────────────────────
function textSign(text: string, w: number, h: number, color: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = c.height * 0.62;
  const font = () => `800 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;
  g.font = font();
  while (g.measureText(text).width > 460 && size > 20) {
    size -= 4;
    g.font = font();
  }
  g.fillText(text, 256, c.height * 0.54);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}

function imageSign(file: string, w: number, h: number) {
  const t = new THREE.TextureLoader().load(`${BASE}world/${file}`);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}

/** The outdoor screen plays bilingual subtitles, one word lighting up at a time, like meSub does. */
function subtitleScreen() {
  const lines = [
    ["Small steps every day add up.", "Mỗi ngày một bước nhỏ rồi sẽ thành xa."],
    ["Learn from any video you like.", "Học từ bất kỳ video nào bạn thích."],
    ["Read it, hear it, remember it.", "Đọc, nghe và ghi nhớ."],
  ];
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 432;
  const g = c.getContext("2d")!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  let last = -1;
  const row = (text: string, y: number, size: number, progress: number, on: string) => {
    const words = text.split(" ");
    do {
      g.font = `700 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;
      size -= 2;
    } while (g.measureText(text).width > 690);
    let x = 384 - g.measureText(text).width / 2;
    words.forEach((w, i) => {
      g.fillStyle = i <= progress * words.length ? on : "rgba(255,255,255,.55)";
      g.fillText(w, x, y);
      x += g.measureText(`${w} `).width;
    });
  };
  const draw = (t: number) => {
    const step = Math.floor(t * 6);
    if (step === last) return;
    last = step;
    const time = step / 6;
    const [en, vi] = lines[Math.floor(time / 5) % lines.length];
    const p = Math.min(1, (time % 5) / 3.6);
    const sky = g.createLinearGradient(0, 0, 768, 432);
    sky.addColorStop(0, "#3b0a75");
    sky.addColorStop(0.6, "#a11c86");
    sky.addColorStop(1, "#f0386b");
    g.fillStyle = sky;
    g.fillRect(0, 0, 768, 432);
    g.fillStyle = "rgba(255,255,255,.92)";
    for (let i = 0; i < 25; i++) {
      const h = 24 + Math.abs(Math.sin(time * 3 + i * 0.75) * Math.cos(i * 0.4 + time)) * 120;
      g.fillRect(172 + i * 17, 140 - h / 2, 9, h);
    }
    g.fillStyle = "rgba(20,4,44,.6)";
    g.fillRect(24, 262, 720, 146);
    row(en, 322, 44, p, "#ffffff");
    row(vi, 384, 38, p, "#facc15");
    texture.needsUpdate = true;
  };
  draw(0);
  return { texture, draw };
}

// ─── Everything together ─────────────────────────────────────────────────────
export function createTown(): Town {
  const group = new THREE.Group();
  const blocks: Circle[] = [];
  const ground = new Kit(11);
  const k = new Kit(12);
  const glow = new Kit(13);
  const glass = new Kit(14);

  const edge = island(ground);
  paving(ground);

  const draw: Record<Place["id"], () => void> = {
    home: () => house(k, glow),
    maifit: () => gym(k, glass),
    organic: () => shop(k, glow),
    mesub: () => library(k),
    contact: () => postOffice(k),
  };
  for (const p of PLACES) k.at(p.x, 0, p.z, p.turn, () => glow.at(p.x, 0, p.z, p.turn, () => glass.at(p.x, 0, p.z, p.turn, draw[p.id])));

  // signs
  const sign = (id: Place["id"], mesh: THREE.Object3D, y: number, out: number, side = 0) => {
    const p = place(id);
    const at = atDoor(p, out - p.hd, side);
    mesh.position.set(at.x, y, at.z);
    mesh.rotation.y = p.turn;
    group.add(mesh);
  };
  const squareBoard = (id: Place["id"], rim: string, y: number, out: number, side: number) => {
    const p = place(id);
    k.at(p.x, 0, p.z, p.turn, () => {
      k.add(plank(roundedRect(2.9, 2.9, 0.6), 0.34), rim, [side, y, out - 0.38], { vary: 0.02 });
    });
  };
  sign("home", textSign("ABOUT ME", 2.8, 0.85, "#5b3516"), 6.0, 3.3 + 0.22);
  squareBoard("maifit", "#2f6ba3", 5.45, 4.95, 0);
  sign("maifit", imageSign("sign-maifit.png", 2.45, 2.45), 5.45, 4.95);
  sign("organic", imageSign("sign-organic.png", 4.1, 1.96), 5.7, 3.9 + 0.36);
  squareBoard("mesub", "#c9a5dd", 5.65, 4.4, 0);
  sign("mesub", imageSign("sign-mesub.png", 2.45, 2.45), 5.65, 4.4);
  sign("contact", textSign("CONTACT", 2.4, 0.66, "#6b4a12"), 3.85, 2.3 + 0.21);
  {
    const p = place("contact");
    const m = atDoor(p, 1.9 - p.hd + 2.3, 2.7);
    blocks.push({ x: m.x, z: m.z, r: 0.85 });
    const s = place("organic");
    for (const [side, out, r] of [[-3.4, 1.5, 0.85], [-1.9, 2.5, 0.85], [3.3, 1.5, 0.85]]) {
      const c = atDoor(s, 3.9 + out - s.hd, side);
      blocks.push({ x: c.x, z: c.z, r });
    }
  }

  // fountain
  k.cyl(2.75, 2.9, 0.75, 16, "#b9b4ac", [0, 0.37, 0], { vary: 0.05 });
  k.cyl(2.95, 2.95, 0.2, 16, "#cdc8c0", [0, 0.8, 0], { vary: 0.04 });
  k.cyl(0.4, 0.6, 1.7, 8, "#b9b4ac", [0, 1.4, 0]);
  k.cyl(1.35, 0.6, 0.5, 12, "#c7c2ba", [0, 2.1, 0]);
  k.cyl(0.18, 0.28, 0.8, 8, "#b9b4ac", [0, 2.6, 0]);
  blocks.push({ x: 0, z: 0, r: 3.1 });

  // movie screen next to the library
  const screenAt = { x: -7.6, z: 12.4, turn: 0.42 };
  k.at(screenAt.x, 0, screenAt.z, screenAt.turn, () => {
    for (const x of [-2.15, 2.15]) {
      k.box(0.2, 3.3, 0.2, "#2f3136", [x, 1.65, 0]);
      k.box(0.24, 0.14, 1.1, "#2f3136", [x, 0.07, 0]);
    }
    k.box(4.5, 2.7, 0.18, "#2f3136", [0, 2, 0]);
  });
  const screen = subtitleScreen();
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.3), new THREE.MeshBasicMaterial({ map: screen.texture }));
  picture.position.set(screenAt.x + Math.sin(screenAt.turn) * 0.1, 2, screenAt.z + Math.cos(screenAt.turn) * 0.1);
  picture.rotation.y = screenAt.turn;
  group.add(picture);
  for (const s of [-1.6, 0, 1.6]) blocks.push({ x: screenAt.x + Math.cos(screenAt.turn) * s, z: screenAt.z - Math.sin(screenAt.turn) * s, r: 0.75 });

  // plants and furniture
  const trees: [number, number, number][] = [
    [-8.6, -20.5, 1.25], [8.6, -20.5, 1.2], [-26.2, -4.6, 1], [26.4, -4.2, 1.05], [-24.5, 6.2, 0.95], [25, 7.4, 1],
    [-13.5, -20.5, 0.8], [14.5, -21, 0.85], [-6.5, 25, 0.8], [21.6, 17.6, 0.9], [-17.5, 21, 0.85],
  ];
  for (const [x, z, s] of trees) tree(k, x, z, s, blocks);
  for (const [x, z, r] of [[-5.6, -17, 1], [5.7, -17, 1], [-10.2, -9.2, 0.75], [-14.6, -2.6, 0.8], [10.2, -9.8, 0.8], [23.4, -5.2, 0.9], [-10.8, 9.8, 0.7], [-16.5, 17.2, 0.8], [12.2, 9.2, 0.7], [21.8, 12.6, 0.8], [6.4, 21, 0.8], [4.2, 25.5, 0.6]])
    bush(k, x, z, r);
  flowers(k, 3.4, -14.3, 0, 3);
  flowers(k, -20.4, -1.6, 0.5, 3);
  flowers(k, 21.6, -1.6, -0.2, 3);
  for (const [x, z] of [[-4.2, -9.4], [4.2, -9.4], [-9.4, -2.2], [9.4, 2.9], [-2.9, 9.2], [2.9, 9.2], [-2.9, 20.4]]) lamp(k, glow, x, z, blocks);
  bench(k, -3.2, -11.2, 0.35, blocks);
  bench(k, 5.6, -10.2, -0.45, blocks);
  bench(k, -7.4, 6.6, Math.PI - 0.9, blocks);
  bench(k, 9.3, 5.2, -1.9 + Math.PI * 2, blocks);
  fences(k);
  for (const [x, z, s] of [[5.4, 14.6, 0.55], [11, 18, 0.6], [9.4, 21.6, 0.45], [16.4, 25.4, 0.5], [3.4, 12.4, 0.4]])
    k.ball(s, "#a7a39c", [x, s * 0.35, z], { detail: 0, scale: [1.2, 0.7, 1], vary: 0.08 });
  const rand = seeded(77);
  for (let i = 0; i < 130; i++) {
    const a = rand() * 6.28;
    const r = 9 + rand() * 18.5;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (Math.abs(z - 0.6) < 2 || Math.abs(x) < 2.4) continue;
    // none in the stream
    const inWater = STREAM.some(([ax, az], j) => {
      const [bx, bz] = STREAM[Math.min(j + 1, STREAM.length - 1)];
      return [0, 0.25, 0.5, 0.75, 1].some((f) => Math.hypot(ax + (bx - ax) * f - x, az + (bz - az) * f - z) < 1.9);
    });
    if (inWater) continue;
    for (const t of [-0.35, 0, 0.35]) ground.cyl(0, 0.05, 0.34, 3, "#7da048", [x + t * 0.25, 0.15, z], { rot: [0, 0, -t] });
  }
  for (let i = 0; i < STREAM.length - 1; i++) {
    const [ax, az] = STREAM[i];
    const [bx, bz] = STREAM[i + 1];
    if (i < STREAM.length - 2) ground.cyl(1.55, 1.55, 0.05, 12, "#b49468", [bx, 0, bz], { vary: 0.04 });
    ground.box(3.1, 0.05, Math.hypot(bx - ax, bz - az), "#b49468", [(ax + bx) / 2, 0, (az + bz) / 2], { rot: [0, Math.atan2(bx - ax, bz - az), 0], vary: 0.04 });
  }

  const base = solid();
  const groundMesh = ground.build(base);
  groundMesh.castShadow = false;
  group.add(groundMesh, k.build(base));
  group.add(glow.build(new THREE.MeshBasicMaterial({ vertexColors: true }), false));
  group.add(glass.build(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.1 }), false));

  // ── moving parts ──
  const flow = waterTexture();
  const water = new THREE.MeshStandardMaterial({ map: flow, roughness: 0.35, side: THREE.DoubleSide, transparent: true, opacity: 0.93 });
  const side = new THREE.Vector3(1, 0, -0.62).normalize();
  const stream = ribbon(STREAM.map(([x, z]) => new THREE.Vector3(x, 0.06, z)), [0.5, 1, 0.95, 1.15, 1.2, 1.3], side);
  const fall = (a: number, w: number, len: number) => {
    // starts a little inland, bends over the edge of the island and drops
    const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const r = edge(a);
    const p = (d: number, y: number) => out.clone().multiplyScalar(r + d).setY(y);
    return ribbon([p(-2.2, 0.07), p(0.05, 0.05), p(0.55, -0.7), p(0.85, -2.2), p(1, -len)], [w, w, w, w, w * 1.1], new THREE.Vector3(-out.z, 0, out.x));
  };
  for (const g of [stream, fall(Math.atan2(14.6, 26.2), 1.3, 9), fall(-1.32, 1.0, 7), fall(1.32, 1.0, 7)]) {
    const m = new THREE.Mesh(g, water);
    m.receiveShadow = true;
    group.add(m);
  }
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#79c3d6", roughness: 0.25 }));
  pool.position.y = 0.915;
  const bowl = new THREE.Mesh(new THREE.CircleGeometry(1.2, 14).rotateX(-Math.PI / 2), pool.material);
  bowl.position.y = 2.365;
  group.add(pool, bowl);

  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshStandardMaterial({ color: "#d3f2f8", roughness: 0.3, flatShading: true }), 90);
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#f4f2ef", roughness: 1, flatShading: true }), 6);
  group.add(drops, smoke);

  const clouds: THREE.Mesh[] = [];
  const cloudMat = solid();
  const puffs: [number, number, number, number][] = [[-34, 13, -20, 1.5], [33, 14, -22, 1.7], [-37, -5, 12, 1.5], [38, -6, 14, 1.6], [-4, 20, -44, 1.5], [52, 4, -10, 1.2], [-54, 3, -14, 1.2]];
  puffs.forEach(([x, y, z, s], i) => {
    const c = new Kit(60 + i);
    c.ball(2, "#fbfaf8", [0, 0, 0], { vary: 0.03 });
    c.ball(1.5, "#fbfaf8", [2.1, -0.35, 0.2], { vary: 0.03 });
    c.ball(1.35, "#fbfaf8", [-2.1, -0.45, 0.1], { vary: 0.03 });
    c.ball(0.9, "#fbfaf8", [3.5, -0.7, 0], { vary: 0.03 });
    c.ball(1.1, "#fbfaf8", [0.6, 0.2, 1.2], { vary: 0.03 });
    const mesh = c.build(cloudMat, false);
    mesh.scale.setScalar(s);
    mesh.position.set(x, y, z);
    mesh.userData.x = x;
    clouds.push(mesh);
    group.add(mesh);
  });

  const m = new THREE.Matrix4();
  const chimney = new THREE.Vector3(2.5, 10.1, -20);
  const update = (t: number, dt: number) => {
    flow.offset.y -= dt * 0.34;
    screen.draw(t);
    for (let i = 0; i < 90; i++) {
      const f = (t * 0.85 + i / 90) % 1;
      const a = i * 2.399;
      const high = i % 3 === 0;
      const r = (high ? 0.55 : 1.9) * f;
      const y = high ? 2.9 + 3.4 * f - 4.0 * f * f : 2.45 + 0.9 * f - 2.5 * f * f;
      m.makeScale(1, 1.4, 1).setPosition(Math.sin(a) * r, y, Math.cos(a) * r);
      drops.setMatrixAt(i, m);
    }
    drops.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 6; i++) {
      const f = (t * 0.11 + i / 6) % 1;
      const s = Math.sin(Math.PI * Math.min(1, f * 1.15)) * 0.62 + 0.001;
      m.makeRotationY(i + t * 0.2).scale(new THREE.Vector3(s, s, s)).setPosition(chimney.x + f * 1.9, chimney.y + f * 4.2, chimney.z);
      smoke.setMatrixAt(i, m);
    }
    smoke.instanceMatrix.needsUpdate = true;
    clouds.forEach((c, i) => {
      c.position.x = c.userData.x + Math.sin(t * 0.05 + i * 1.7) * 3;
    });
  };
  update(0, 0);
  return { group, blocks, stream: STREAM, update };
}
