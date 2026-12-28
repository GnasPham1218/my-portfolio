import * as THREE from "three";
import type { Block, Circle, PlaceId, Spot, SpotId } from "./places";
import type { DogState } from "./dog";
import type { Workout } from "./workout";

export type UseId = Exclude<SpotId, "door">;
type V3 = [number, number, number];

/** Camera position and target while something is being used; `side` moves the picture away from the panel. */
export interface Shot {
  pos: V3;
  look: V3;
  side?: number;
  /** how far phones step back, as a share of the distance */
  back?: number;
  /** how far below the target phones look, as a share of the distance, so the picture sits above the panel */
  drop?: number;
  /** Look straight at a picture of this size on the back wall and fit it above the bottom panel. `pos` is not used then. */
  fit?: [width: number, height: number];
}

/** What the engine needs to know about the inside of a building. Every room is 14 × 14 with the door at the front. */
export interface Room {
  place: PlaceId;
  group: THREE.Group;
  spots: Spot[];
  blocks: Block[];
  circles: Circle[];
  shots: Partial<Record<UseId, Shot>>;
  /** where the dog stands while something is used, a little to the side so it does not cover it */
  stands: Partial<Record<UseId, { x: number; z: number; heading: number }>>;
  /** the panel or screen a ray points at; `item` names one part of it */
  pick(from: THREE.Vector3, dir: THREE.Vector3): { spot: UseId; item?: string } | null;
  update(t: number, dt: number, dog: THREE.Vector3, workout: Workout | null): void;
  /** hides the walls and the ceiling that a camera outside of the room would be blocked by */
  sides(camera: THREE.Vector3): void;
  /** what the dog is doing, when it is not just standing there */
  pose?(): DogState["pose"];
  /** the visitor stopped using something */
  reset(): void;
}

/** half size of a room */
export const HALF = 7;

export const FONT = `"Be Vietnam Pro", system-ui, sans-serif`;

/** A flat picture drawn on a canvas, `w` × `h` in the room and `pw` pixels wide. */
export function screen(w: number, h: number, pw: number) {
  const c = document.createElement("canvas");
  c.width = pw;
  c.height = Math.round((pw * h) / w);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  return { g: c.getContext("2d")!, W: c.width, H: c.height, mesh, done: () => (map.needsUpdate = true) };
}
export type Screen = ReturnType<typeof screen>;
