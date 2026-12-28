// The five buildings of the town. No `three` import here, so the page can use this list too.
export type PlaceId = "home" | "maifit" | "organic" | "mesub" | "contact";

export interface Place {
  id: PlaceId;
  label: string;
  /** what the button at the door says */
  action: string;
  /** centre of the building on the ground */
  x: number;
  z: number;
  /** which way the door looks (radians, 0 = towards the front of the island) */
  turn: number;
  /** half width, half depth and height, used for collisions */
  hw: number;
  hd: number;
  h: number;
}

export const PLACES: Place[] = [
  { id: "home", label: "About me", action: "Visit my house", x: 0, z: -19, turn: 0, hw: 4.6, hd: 3.6, h: 8 },
  { id: "maifit", label: "MAIFit", action: "Step into MAIFit", x: -18, z: -9.5, turn: 0.72, hw: 4.6, hd: 4.6, h: 5.4 },
  { id: "organic", label: "Organic Food", action: "Step into Organic Food", x: 18, z: -9.5, turn: -0.72, hw: 4.6, hd: 4.2, h: 5.4 },
  { id: "mesub", label: "meSub", action: "Step into meSub", x: -16, z: 11, turn: 0.78, hw: 4.3, hd: 4.1, h: 5.4 },
  { id: "contact", label: "Contact", action: "Send me a letter", x: 17.5, z: 10.5, turn: -0.62, hw: 3.1, hd: 2.7, h: 5 },
];

/** A point in front of a building, `out` units away from the door. */
export function atDoor(p: Place, out: number, side = 0) {
  const d = p.hd + out;
  return { x: p.x + Math.sin(p.turn) * d + Math.cos(p.turn) * side, z: p.z + Math.cos(p.turn) * d - Math.sin(p.turn) * side };
}

export const ISLAND_RADIUS = 31;

// ─── Shared by the town and the rooms ────────────────────────────────────────
export interface Circle {
  x: number;
  z: number;
  r: number;
  /** height, for things taller than an armchair: the camera stays out of them */
  h?: number;
}
/** a box on the ground the dog cannot walk through; `id` says what a click on it opens */
export interface Block {
  id: string | null;
  x: number;
  z: number;
  turn: number;
  hw: number;
  hd: number;
  h: number;
}
export type SpotId =
  | "mat" | "bot" | "food" | "wall" | "screen" | "desk" | "mic" | "cards"
  | "basket" | "pay" | "stock" | "phone"
  | "about" | "skills" | "study" | "hobby" | "letter" | "links" | "files" | "bell" | "door";
export interface Spot {
  id: SpotId;
  x: number;
  z: number;
  r: number;
  /** what the button says when the dog is close */
  action: string;
}
