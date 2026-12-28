import * as THREE from "three";
import { EMAIL } from "../data";
import { BRANDS, type Brand } from "./brands";
import { Kit, plank, seeded, solid } from "./kit";
import type { Block, Circle, Spot } from "./places";
import { HALF as S, screen, type Room } from "./room";
import { clear, createShell, pickFrom, target, write, type Palette, type Target } from "./shell";

const LOOK: Palette = {
  side: "#dcae48", sideDark: "#c99a38", sideTop: "#ecc764", back: "#f1e6cf", trim: "#b8692c", trimTop: "#cc7c3a",
  floor: ["#f3ead6", "#ecd596"], frame: "#b8692c", mat: ["#b8692c", "#e6b86a"], door: "#f6efe0",
};
const WOOD = "#8a5a3c";
const WOOD_TOP = "#a06a48";
const WOOD_DARK = "#6d452e";
const RED = "#cf3a30";
const RED_DARK = "#b02d26";

/** the mailbox turns a little towards the door */
const BOX = { x: 0.1, z: -0.7, turn: 0.35 };
/** where the two arches stand on the back wall */
const GATES: { id: Brand; x: number; color: string; light: string }[] = [
  { id: "github", x: 4.6, color: "#24292f", light: "#fff0c8" },
  { id: "linkedin", x: 6.05, color: "#0a66c2", light: "#bfe0ff" },
];

const SPOTS: Spot[] = [
  { id: "letter", x: 1.5, z: 1.7, r: 1.3, action: "Write me a letter" },
  { id: "files", x: -4.5, z: 0.0, r: 1.5, action: "Take my résumé" },
  { id: "bell", x: -4.2, z: 4.7, r: 1.4, action: "Ring the bell" },
  { id: "links", x: 5.0, z: -5.2, r: 1.4, action: "Find me online" },
  { id: "door", x: 0.4, z: 6.2, r: 1.0, action: "Back to town" },
];
const BLOCKS: Block[] = [
  { id: "bell", x: -6.1, z: 5.1, turn: 0, hw: 0.7, hd: 1.7, h: 1.3 },
  { id: "files", x: -6.45, z: 1.55, turn: 0, hw: 0.55, hd: 1.1, h: 3.7 },
  { id: "files", x: -6.3, z: -1.15, turn: 0, hw: 0.7, hd: 1.15, h: 2.0 },
  { id: null, x: 3.6, z: 4.3, turn: 0, hw: 1.25, hd: 0.65, h: 1.2 },
];
const CIRCLES: Circle[] = [
  { x: BOX.x, z: BOX.z, r: 1.3, h: 3.5 },
  { x: 3.3, z: -2.2, r: 0.75 },
  { x: 5.8, z: -2.0, r: 0.75 },
  { x: 4.0, z: 0.9, r: 0.75 },
  { x: 4.7, z: -0.8, r: 0.5 },
  { x: 2.4, z: 5.9, r: 0.35 },
  { x: 3.7, z: 5.5, r: 0.4 },
];
const n = [Math.sin(BOX.turn), Math.cos(BOX.turn)];
const SHOTS: Room["shots"] = {
  letter: { pos: [BOX.x + n[0] * 6.2, 3.2, BOX.z + n[1] * 6.2], look: [BOX.x, 1.9, BOX.z], side: 1.6, back: 0.8, drop: 0.27 },
  files: { pos: [-1.0, 3.2, 0.2], look: [-S, 1.75, 0.2], side: 1.1 },
  bell: { pos: [-2.2, 2.6, 4.9], look: [-6.3, 1.3, 4.9], side: 1.1 },
  links: { pos: [5.0, 2.6, -1.6], look: [5.35, 1.65, -S], side: 1.35, drop: 0.22 },
};
const STANDS: Room["stands"] = {
  letter: { x: -1.7, z: 0.9, heading: 2.2 },
  files: { x: -4.6, z: 2.9, heading: -Math.PI / 2 - 0.5 },
  bell: { x: -4.7, z: 3.3, heading: -Math.PI / 2 + 0.7 },
  links: { x: 3.7, z: -5.2, heading: 2.3 },
};

/** A folded paper plane that points towards +z. */
function paperPlane(k: Kit, size = 1) {
  const tri = (p: number[]) => k.add(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p.map((v) => v * size), 3)), "#fffdf6", [0, 0, 0], { vary: 0.05 });
  for (const s of [-1, 1]) {
    tri([0, 0, 0.5, s * 0.42, 0.06, -0.4, s * 0.05, 0, -0.4]);
    tri([0, 0, 0.5, s * 0.05, 0, -0.4, 0, -0.17, -0.36]);
  }
}
const paperMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.9 });

export function createPost() {
  const shell = createShell(LOOK, 701, (s) => {
    const { g, W, H: h } = s;
    clear(s, "#b02d26");
    g.fillStyle = "#fffaf1";
    g.fillRect(170, 90, W - 340, h - 180);
    g.strokeStyle = "#d9b98a";
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(170, 90);
    g.lineTo(W / 2, h / 2 + 30);
    g.lineTo(W - 170, 90);
    g.stroke();
    write(s, "Thanks for visiting", W / 2, h - 170, { size: 52, weight: 800, color: "#b02d26" });
    s.done();
  });
  const { group, k, glow, left, big } = shell;
  const rand = seeded(71);
  const targets: Target[] = [];
  const parcel = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    k.box(w, h, d, "#c99a68", [x, y + h / 2, z]);
    k.box(w * 0.14, h + 0.01, d + 0.01, "#b07f50", [x, y + h / 2, z]);
  };

  left(() => {
    // pigeonholes with letters
    const X = -1.55;
    k.box(2.15, 3.6, 0.08, WOOD_DARK, [X, 1.82, -S + 0.1]);
    for (const s of [-1, 1]) k.box(0.1, 3.6, 0.85, WOOD, [X + s * 1.05, 1.82, -S + 0.48]);
    k.box(2.3, 0.12, 0.95, WOOD_TOP, [X, 3.66, -S + 0.5]);
    for (let i = 1; i < 4; i++) k.box(0.05, 2.5, 0.76, WOOD, [X + (i - 2) * 0.52, 2.38, -S + 0.46]);
    for (let r = 0; r < 6; r++) k.box(2.05, 0.05, 0.78, WOOD_TOP, [X, 1.13 + r * 0.5, -S + 0.46]);
    for (const s of [-1, 1]) {
      k.box(0.98, 0.98, 0.06, WOOD_TOP, [X + s * 0.51, 0.6, -S + 0.88]);
      k.ball(0.04, "#d9b46a", [X + s * 0.1, 0.65, -S + 0.93]);
    }
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 4; c++) {
        const [x, y, kind] = [X + (c - 1.5) * 0.52, 1.17 + r * 0.5, rand()];
        if (kind < 0.35) parcel(x, y, -S + 0.6, 0.3, 0.22, 0.35);
        else if (kind < 0.9) for (let i = 0; i < 3; i++) k.box(0.36, 0.035, 0.42, ["#fffaf0", "#e8d6b4", "#d9c09a"][i], [x, y + i * 0.04, -S + 0.62], { rot: [0, (rand() - 0.5) * 0.3, 0] });
      }
    // rack with sloping trays
    const R = 1.15;
    for (const s of [-1, 1]) k.box(0.09, 1.75, 1.1, WOOD, [R + s * 1.12, 0.9, -S + 0.6]);
    k.box(2.3, 1.75, 0.08, WOOD_DARK, [R, 0.9, -S + 0.12]);
    for (const [y, z] of [[0.12, 0.62], [0.72, 0.75], [1.25, 0.45]]) k.box(2.2, 0.07, y < 0.2 ? 1.0 : 0.6, WOOD_TOP, [R, y, -S + z]);
    k.box(2.2, 0.22, 0.06, WOOD_TOP, [R, 0.86, -S + 1.06]);
    k.box(2.2, 0.22, 0.06, WOOD_TOP, [R, 1.38, -S + 0.76]);
    for (const [y, z] of [[0.75, 0.88], [1.28, 0.58]])
      for (let i = 0; i < 4; i++) k.box(0.42, 0.56, 0.05, ["#fffaf0", "#d9b98a", "#f3e6cb", "#c99a68"][(i + (y > 1 ? 1 : 0)) % 4], [R - 0.78 + i * 0.52, y + 0.3, -S + z], { rot: [-0.22, 0, (rand() - 0.5) * 0.08] });
    parcel(R + 0.55, 0.16, -S + 0.65, 0.6, 0.36, 0.55);
    for (let i = 0; i < 6; i++) k.box(0.62, 0.035, 0.5, i % 2 ? "#f3e6cb" : "#fffaf0", [R - 0.5, 0.18 + i * 0.037, -S + 0.68], { rot: [0, (rand() - 0.5) * 0.2, 0] });

    // counter with a bell
    k.box(3.3, 1.0, 1.1, WOOD, [-5.1, 0.53, -S + 0.85]);
    k.box(3.45, 0.11, 1.25, WOOD_TOP, [-5.1, 1.08, -S + 0.87]);
    for (const x of [-6.15, -5.1, -4.05]) k.box(0.92, 0.7, 0.04, WOOD_TOP, [x, 0.55, -S + 1.42]);
    k.cyl(0.2, 0.15, 0.3, 8, "#b5643a", [-6.2, 1.28, -S + 0.8]);
    for (let i = 0; i < 9; i++) k.ball(0.17, i % 2 ? "#5b9a4b" : "#478541", [-6.2 + Math.sin(i * 2.4) * 0.14, 1.6 + (i % 3) * 0.08, -S + 0.8 + Math.cos(i * 2.4) * 0.14], { scale: [0.4, 1.2, 0.2], rot: [Math.cos(i * 2.4) * 0.6, i * 2.4, 0] });
    k.cyl(0.27, 0.29, 0.06, 14, WOOD_DARK, [-4.5, 1.16, -S + 1.05]);
  });
  for (const [x, z] of [[-5.1, -6.4], [-6.4, 6.0], [5.35, -6.4]]) shell.lamp(x, z);

  // ── mailbox on its podium ──
  shell.rug(BOX.x, BOX.z, [[2.35, "#a97c4c"], [2.15, "#c79a66"], [1.95, "#a97c4c"], [1.75, "#c79a66"], [1.55, "#a97c4c"]]);
  k.cyl(1.25, 1.3, 0.3, 28, "#c08a55", [BOX.x, 0.22, BOX.z], { vary: 0.03 });
  const arch = (w: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    return s;
  };
  k.at(BOX.x, 0, BOX.z, BOX.turn, () => {
    for (const x of [-0.6, 0.6]) for (const z of [-0.65, 0.65]) k.box(0.18, 0.75, 0.18, RED_DARK, [x, 0.7, z]);
    k.add(plank(arch(1.5, 2.5), 1.6), RED, [0, 0.75, -0.8], { vary: 0.03 });
    k.add(plank(arch(1.62, 2.58), 0.1), RED_DARK, [0, 0.73, 0.76], { vary: 0.02 });
    k.add(plank(arch(1.4, 2.42), 0.04), RED, [0, 0.79, 0.85], { vary: 0.02 });
    k.box(0.95, 0.26, 0.05, "#5a1c18", [0, 2.38, 0.88], { vary: 0 });
    k.box(1.05, 0.07, 0.16, RED_DARK, [0, 2.55, 0.94]);
    k.box(1.0, 0.85, 0.05, RED_DARK, [0, 1.4, 0.89]);
    k.box(0.88, 0.73, 0.06, RED, [0, 1.4, 0.9]);
    k.ball(0.05, "#e6e0d6", [0.32, 1.45, 0.95]);
    k.box(0.05, 0.5, 0.1, RED_DARK, [0.8, 2.3, -0.1]);
    k.box(0.05, 0.22, 0.34, RED_DARK, [0.8, 2.6, -0.02]);
    // letters sticking out of the slot
    k.box(0.62, 0.02, 0.45, "#e9dcc0", [0.1, 2.33, 1.0], { rot: [0.2, -0.15, 0] });
    k.box(0.62, 0.02, 0.45, "#fffaf0", [-0.08, 2.39, 1.03], { rot: [0.15, 0.2, 0] });
  });
  targets.push(target("letter", [BOX.x - 1.1, 0.3, BOX.z - 1.1], [BOX.x + 1.1, 3.4, BOX.z + 1.1]));

  // ── two arches: GitHub and LinkedIn ──
  for (const g of GATES) {
    k.add(plank(arch(1.25, 2.55), 0.3), g.color, [g.x, 0.03, -S], { vary: 0 });
    glow.add(plank(arch(1.05, 2.42), 0.02), g.light, [g.x, 0.05, -S + 0.31], { vary: 0 });
    k.add(plank(arch(0.9, 2.3), 0.03), g.color, [g.x, 0.05, -S + 0.32], { vary: 0 });
    const s = screen(0.66, 0.66, 512);
    s.g.scale(s.W / 24, s.H / 24);
    s.g.fillStyle = "#fff";
    s.g.fill(new Path2D(BRANDS[g.id]));
    s.done();
    s.mesh.material.transparent = true;
    s.mesh.position.set(g.x, 1.6, -S + 0.37);
    group.add(s.mesh);
    targets.push(target("links", [g.x - 0.65, 0, -S], [g.x + 0.65, 2.6, -S + 0.5], g.id));
  }

  // ── chairs, table, writing desk ──
  const armchair = (x: number, z: number, turn: number, color: string, dark: string) =>
    k.at(x, 0, z, turn, () => {
      for (const a of [-0.42, 0.42]) for (const b of [-0.38, 0.38]) k.cyl(0.05, 0.035, 0.25, 6, WOOD_DARK, [a, 0.15, b]);
      k.box(1.15, 0.32, 1.0, color, [0, 0.42, 0], { vary: 0.05 });
      k.ball(0.45, color, [0, 0.62, 0.06], { scale: [0.95, 0.28, 0.95], detail: 2, vary: 0.04 });
      k.box(1.1, 0.85, 0.28, color, [0, 0.95, -0.45], { rot: [-0.14, 0, 0], vary: 0.05 });
      for (const s of [-1, 1]) {
        k.box(0.24, 0.42, 1.0, dark, [s * 0.58, 0.62, 0], { vary: 0.05 });
        k.cyl(0.14, 0.14, 1.0, 8, dark, [s * 0.58, 0.84, 0], { rot: [Math.PI / 2, 0, 0] });
      }
    });
  armchair(3.3, -2.2, 0.75, "#e3ad3c", "#d49d2e");
  armchair(5.8, -2.0, -0.75, "#4a78ad", "#3f6a9c");
  armchair(4.0, 0.9, 2.75, "#e3ad3c", "#d49d2e");
  k.cyl(0.62, 0.62, 0.08, 18, WOOD_TOP, [4.7, 0.68, -0.8]);
  for (let i = 0; i < 3; i++) k.cyl(0.045, 0.04, 0.66, 6, WOOD, [4.7 + Math.sin(i * 2.1) * 0.4, 0.34, -0.8 + Math.cos(i * 2.1) * 0.4]);
  for (const [x, z] of [[4.5, -0.95], [4.95, -0.65]]) {
    k.cyl(0.15, 0.13, 0.02, 10, "#f6f1e6", [x, 0.73, z]);
    k.cyl(0.085, 0.06, 0.12, 10, "#fffdf6", [x, 0.8, z]);
    k.cyl(0.07, 0.07, 0.01, 10, "#7a4b2c", [x, 0.86, z]);
  }
  k.box(2.5, 0.1, 1.3, WOOD_TOP, [3.6, 1.1, 4.3]);
  for (const x of [-1.1, 1.1]) for (const z of [-0.52, 0.52]) k.box(0.1, 1.06, 0.1, WOOD, [3.6 + x, 0.54, 4.3 + z]);
  k.box(2.2, 0.2, 0.05, WOOD, [3.6, 0.95, 4.3]);
  shell.deskLamp(2.75, 1.18, 4.1);
  k.box(0.5, 0.015, 0.66, "#fffdf6", [3.6, 1.16, 4.45], { rot: [0, 0.15, 0] });
  for (let i = 0; i < 5; i++) k.box(0.34, 0.003, 0.015, "#8a8f98", [3.6, 1.17, 4.25 + i * 0.09], { rot: [0, 0.15, 0] });
  k.cyl(0.018, 0.012, 0.34, 6, "#34507d", [4.0, 1.17, 4.45], { rot: [Math.PI / 2, 0, 0.4] });
  k.box(0.5, 0.12, 0.38, "#d9b46a", [4.45, 1.21, 4.1], { rot: [0, -0.2, 0] });
  k.at(3.7, 0, 5.5, 0.15, () => {
    k.box(0.72, 0.08, 0.7, WOOD_TOP, [0, 0.7, 0]);
    k.box(0.72, 0.62, 0.07, WOOD_TOP, [0, 1.12, 0.33], { rot: [0.1, 0, 0] });
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) k.box(0.07, 0.7, 0.07, WOOD, [x, 0.36, z]);
  });
  shell.plant(2.4, 5.9, 0.8);
  shell.finish();

  // ── planes on strings, and the one that carries the letter away ──
  const planes = [[-3.6, 4.4, -1.6, 0.6], [-2.5, 4.0, -2.9, 1.0], [-4.6, 4.7, -4.4, 0.4], [-3.0, 4.5, -5.4, 1.3]].map(([x, y, z, turn], i) => {
    const g = new THREE.Group();
    const p = new Kit(720 + i);
    paperPlane(p, 0.95);
    p.cyl(0.006, 0.006, 6.1 - y, 3, "#cdbf9f", [0, (6.1 - y) / 2, 0]);
    g.add(p.build(paperMaterial()));
    g.position.set(x, y, z);
    g.rotation.y = turn;
    group.add(g);
    return { g, turn };
  });
  const own = new Kit(730);
  paperPlane(own, 1.5);
  const letter = own.build(paperMaterial());
  letter.visible = false;
  group.add(letter);
  let flight = 9;
  const path = new THREE.CatmullRomCurve3(
    [[BOX.x + n[0], 2.5, BOX.z + n[1]], [0.1, 2.9, 1.0], [-0.7, 3.5, 0.5], [-1.5, 4.1, -1.8], [0.2, 4.6, -4.0], [2.2, 5.6, -4.4], [5, 8.5, -4]].map((p) => new THREE.Vector3(...(p as [number, number, number]))),
  );
  const ahead = new THREE.Vector3();

  const dome = new Kit(740);
  dome.add(new THREE.SphereGeometry(0.23, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), "#e0b23e", [0, 0, 0], { vary: 0.05 });
  dome.cyl(0.035, 0.035, 0.1, 8, "#f0cf6a", [0, 0.26, 0]);
  const bell = dome.build(solid());
  bell.position.set(-S + 1.05, 1.19, 4.5);
  group.add(bell);
  let rung = 9;
  targets.push(target("bell", [-S + 0.6, 1.0, 4.0], [-S + 1.5, 1.8, 5.0], "ring"));

  // ── screens ──
  clear(big, "#fffaf1");
  write(big, "Let's talk", big.W / 2, 190, { size: 130, weight: 800, color: RED_DARK });
  write(big, "Hiring a fresher Java developer?", big.W / 2, 340, { size: 50, weight: 700 });
  write(big, "Drop me a letter. I'll get back to you.", big.W / 2, 425, { size: 42, weight: 600, color: "#6b6056" });
  big.done();
  shell.setBar(0, EMAIL);
  shell.setBar(1, "Ho Chi Minh City");

  const room: Room = {
    place: "contact",
    group,
    sides: shell.sides,
    spots: SPOTS,
    blocks: BLOCKS,
    circles: CIRCLES,
    shots: SHOTS,
    stands: STANDS,
    pick: pickFrom(targets),
    reset() {},
    update(t, dt) {
      planes.forEach(({ g, turn }, i) => {
        g.rotation.y = turn + Math.sin(t * 0.5 + i * 1.7) * 0.25;
      });
      rung += dt;
      bell.rotation.z = rung < 1 ? Math.sin(rung * 38) * 0.12 * (1 - rung) : 0;
      flight += dt / 4.2;
      letter.visible = flight < 1;
      if (letter.visible) {
        path.getPointAt(flight, letter.position);
        letter.lookAt(group.localToWorld(path.getPointAt(Math.min(1, flight + 0.02), ahead)));
      }
    },
  };
  return {
    ...room,
    ring() {
      rung = 0;
    },
    /** the letter leaves the mailbox as a paper plane */
    fly() {
      flight = 0;
    },
  };
}
