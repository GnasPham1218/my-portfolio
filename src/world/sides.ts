import * as THREE from "three";
import { Kit, plank, solid } from "./kit";
import { HALF as S, screen, type Screen } from "./room";

export interface SideLook {
  wall: string;
  post: string;
  trim: string;
  trimTop: string;
  frame: string;
  door: string;
  ceiling: string;
}

export const WALL_H = 6.2;

export const arch = (r: number, h: number) => {
  const s = new THREE.Shape();
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, h);
  s.absarc(0, h, r, 0, Math.PI, false);
  return s;
};

/** An arched window on a wall that runs along x at z = -S. */
export function archWindow(k: Kit, glow: Kit, x: number, frame: string, sill: string) {
  k.add(plank(arch(0.98, 2.1), 0.12), frame, [x, 1.95, -S], { vary: 0 });
  glow.add(plank(arch(0.84, 2.08), 0.02), "#fff3d2", [x, 2.07, -S + 0.12], { vary: 0 });
  k.box(0.09, 2.95, 0.07, frame, [x, 3.5, -S + 0.16], { vary: 0 });
  for (const y of [2.75, 3.45, 4.15]) k.box(1.7, 0.08, 0.07, frame, [x, y, -S + 0.16], { vary: 0 });
  k.box(2.3, 0.16, 0.5, sill, [x, 1.88, -S + 0.2], { vary: 0 });
}

/**
 * The right wall, the front wall with the door, and the ceiling. The other two walls belong to the furniture of a room.
 * Each side is its own mesh, so a camera that has to stand outside can look through it.
 */
export function createSides(p: SideLook, seed: number, poster: (s: Screen) => void) {
  const group = new THREE.Group();
  const side = (n: number, hides: (at: THREE.Vector3) => boolean, draw: (k: Kit, glow: Kit, glass: Kit, g: THREE.Group) => void) => {
    const [k, glow, glass] = [new Kit(seed + n * 3), new Kit(seed + n * 3 + 1), new Kit(seed + n * 3 + 2)];
    const g = new THREE.Group();
    draw(k, glow, glass, g);
    const solidMesh = k.build(solid());
    solidMesh.castShadow = false; // the sunlight still has to reach the room
    g.add(solidMesh, glow.build(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false));
    if (n === 1) g.add(glass.build(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.35, roughness: 0.1 }), false));
    group.add(g);
    return { g, hides };
  };
  const trims = (k: Kit) => {
    k.box(S * 2, 0.5, 0.1, p.trim, [0, WALL_H - 0.25, -S + 0.04], { vary: 0 });
    for (const x of [-S + 0.15, S - 0.15]) k.box(0.34, WALL_H, 0.3, p.post, [x, WALL_H / 2, -S + 0.12], { vary: 0 });
  };

  const sides = [
    side(0, (at) => at.x > S - 0.05, (k, glow, _glass, g) => {
      k.at(0, 0, 0, -Math.PI / 2, () => glow.at(0, 0, 0, -Math.PI / 2, () => {
        k.box(S * 2, WALL_H, 0.3, p.wall, [0, WALL_H / 2, -S - 0.15], { vary: 0 });
        trims(k);
        k.box(S * 2, 0.34, 0.12, p.trim, [0, 0.19, -S + 0.05], { vary: 0 });
        for (const x of [-4.1, 4.1]) archWindow(k, glow, x, p.frame, p.trim);
        k.box(3.3, 2.3, 0.1, p.frame, [0, 3.6, -S + 0.05], { vary: 0 });
      }));
      const s = screen(3.06, 2.06, 918);
      s.mesh.position.set(S - 0.115, 3.6, 0);
      s.mesh.rotation.y = -Math.PI / 2;
      g.add(s.mesh);
      poster(s);
    }),
    side(1, (at) => at.z > S - 0.05, (k, glow, glass, g) => {
      // turned around, so x runs the other way: the door is at x = -0.4 here
      k.at(0, 0, 0, Math.PI, () => glow.at(0, 0, 0, Math.PI, () => {
        const part = (x0: number, x1: number, y0: number) => k.box(x1 - x0, WALL_H - y0, 0.3, p.wall, [(x0 + x1) / 2, (WALL_H + y0) / 2, -S - 0.15], { vary: 0 });
        part(-S, -1.75, 0);
        part(-1.75, 0.95, 3.35);
        part(0.95, S, 0);
        trims(k);
        for (const [x0, x1] of [[-S, -1.85], [1.05, S]]) k.box(x1 - x0, 0.34, 0.12, p.trim, [(x0 + x1) / 2, 0.19, -S + 0.05], { vary: 0 });
        for (const x of [-4.4, 4.0]) archWindow(k, glow, x, p.frame, p.trim);
        for (const x of [-1.75, 0.95]) k.box(0.24, 3.45, 0.44, p.trim, [x, 1.72, -S - 0.08], { vary: 0 });
        k.box(2.95, 0.26, 0.48, p.trimTop, [-0.4, 3.45, -S - 0.08], { vary: 0 });
        for (const x of [-1.55, -0.4, 0.75]) k.box(0.1, 3.2, 0.12, p.door, [x, 1.66, -S - 0.1]);
        for (const y of [0.12, 3.25]) k.box(2.4, 0.1, 0.12, p.door, [-0.4, y, -S - 0.1]);
        for (const x of [-0.58, -0.22]) k.box(0.06, 0.7, 0.34, "#8a7f7a", [x, 1.6, -S - 0.1]);
        k.box(2.3, 0.6, 0.1, p.frame, [-0.4, 4.15, -S + 0.05], { vary: 0 });
      }));
      glass.box(2.4, 3.1, 0.04, "#f3e6da", [0.4, 1.68, S + 0.1], { vary: 0 });
      const s = screen(2.14, 0.44, 640);
      s.g.fillStyle = "#fffaf1";
      s.g.fillRect(0, 0, s.W, s.H);
      s.g.fillStyle = "#2a2420";
      s.g.font = `800 72px "Be Vietnam Pro", system-ui, sans-serif`;
      s.g.textAlign = "center";
      s.g.textBaseline = "middle";
      s.g.fillText("Back to town", s.W / 2, s.H / 2 + 5);
      s.done();
      s.mesh.position.set(0.4, 4.15, S - 0.115);
      s.mesh.rotation.y = Math.PI;
      g.add(s.mesh);
    }),
    side(2, (at) => at.y > WALL_H - 0.05, (k, glow) => {
      k.box(S * 2 + 0.6, 0.2, S * 2 + 0.6, p.ceiling, [0, WALL_H + 0.1, 0], { vary: 0 });
      for (const z of [-3.5, 0, 3.5]) k.box(S * 2, 0.26, 0.3, p.trimTop, [0, WALL_H - 0.13, z], { vary: 0 });
      for (const x of [-3.2, 3.2])
        for (const z of [-1.75, 1.75]) {
          k.box(1.7, 0.1, 0.9, p.trim, [x, WALL_H - 0.04, z], { vary: 0 });
          glow.box(1.5, 0.04, 0.7, "#fff4d6", [x, WALL_H - 0.1, z], { vary: 0 });
        }
    }),
  ];
  return {
    group,
    /** show only what does not stand between the camera and the room */
    look(at: THREE.Vector3) {
      for (const s of sides) s.g.visible = !s.hides(at);
    },
  };
}

/** A poster with the logo of a project. */
export const logoPoster = (file: string, line: string, bg = "#fffaf1", color = "#2a2420") => (s: Screen) => {
  const draw = (img?: HTMLImageElement) => {
    s.g.fillStyle = bg;
    s.g.fillRect(0, 0, s.W, s.H);
    if (img) {
      const f = Math.min(620 / img.naturalWidth, 330 / img.naturalHeight);
      s.g.drawImage(img, (s.W - img.naturalWidth * f) / 2, 60 + (330 - img.naturalHeight * f) / 2, img.naturalWidth * f, img.naturalHeight * f);
    }
    s.g.fillStyle = color;
    s.g.font = `700 50px "Be Vietnam Pro", system-ui, sans-serif`;
    s.g.textAlign = "center";
    s.g.textBaseline = "middle";
    s.g.fillText(line, s.W / 2, s.H - 110);
    s.done();
  };
  draw();
  const img = new Image();
  img.onload = () => draw(img);
  img.src = `${import.meta.env.BASE_URL}world/${file}`;
};
