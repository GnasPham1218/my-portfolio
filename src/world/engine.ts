import * as THREE from "three";
import type { NodeId } from "../data";
import { createDog } from "./dog";
import { createGym } from "./gym";
import { createLibrary } from "./library";
import type { BotMood } from "./bot";
import type { Plate } from "./gymData";
import { createKeys } from "./keys";
import { atDoor, ISLAND_RADIUS, PLACES, type Block, type Circle, type Place, type PlaceId, type SpotId } from "./places";
import { createPost } from "./post";
import { HALF, type Room, type UseId } from "./room";
import { createShop } from "./shop";
import { createStudy } from "./study";
import { createTown } from "./town";
import { Workout, type Exercise } from "./workout";

export interface EngineEvents {
  /** the dog walked up to a door (or away from it) */
  onNear: (id: PlaceId | SpotId | null) => void;
  /** the visitor asked to use the door or the spot the dog stands at */
  onEnter: (id: PlaceId | SpotId) => void;
  /** a try was added to the workout log */
  onRep: (workout: Workout) => void;
  /** one part of a wall was clicked: a panel in the gym, a card in the library */
  onPick: (spot: UseId, item: string) => void;
}

const TOWN_BLOCKS: Block[] = PLACES;
const ROOM = 6.55; // how far the dog can walk from the middle of a room
const INSIDE = 6.6; // and the camera

const WALK = 5.6;
const RUN = 9.5;
const BODY = 0.42;
/** half width of the water: closer than this to the middle of the stream, the dog is wading */
const WET = 1.05;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Runs the 3D town inside `host`: rendering, walking, collisions and the camera. */
export function startEngine(host: HTMLElement, reduced: boolean, events: EngineEvents) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  let dpr = Math.min(window.devicePixelRatio, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.style.touchAction = "none";

  const scene = new THREE.Scene();
  // The sky is part of the picture: next to a playing video, a see-through canvas can lose the area around it.
  const sky = document.createElement("canvas");
  [sky.width, sky.height] = [2, 256];
  const skyG = sky.getContext("2d")!;
  const fade = skyG.createLinearGradient(0, 0, 0, 256);
  for (const [at, color] of [[0, "#b5dfd9"], [0.45, "#d5e6da"], [1, "#f8dcc7"]] as const) fade.addColorStop(at, color);
  skyG.fillStyle = fade;
  skyG.fillRect(0, 0, 2, 256);
  const skyMap = new THREE.CanvasTexture(sky);
  skyMap.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyMap;
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 260);
  scene.add(new THREE.HemisphereLight("#eaf6ff", "#c9b08c", 2.05));
  const sun = new THREE.DirectionalLight("#fff0d6", 2.5);
  sun.position.set(12, 42, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 5, far: 110 });
  scene.add(sun);
  // rooms: the two front walls look away from the sun
  const fill = new THREE.DirectionalLight("#fff4e2", 0);
  fill.position.set(-14, 10, -18);
  scene.add(fill);

  const town = createTown();
  scene.add(town.group);
  // rooms are built the first time someone goes in
  let gym: ReturnType<typeof createGym> | null = null;
  let library: ReturnType<typeof createLibrary> | null = null;
  let shop: ReturnType<typeof createShop> | null = null;
  let study: ReturnType<typeof createStudy> | null = null;
  let post: ReturnType<typeof createPost> | null = null;
  const dog = createDog();
  scene.add(dog.root);

  // ── state ──
  const pos = new THREE.Vector3(0, 0, 6);
  let heading = 0;
  let vy = 0;
  let speed = 0;
  let wave = 0;
  /** how deep the dog stands in the water, 0 to 1 */
  let wade = 0;
  /** the room the dog is in, or null in the town */
  let room: Room | null = null;
  let mode: "intro" | "walk" | "panel" | "use" = "intro";
  let using: UseId | null = null;
  let workout: Workout | null = null;
  let pressed = false;
  /** the visitor turned the camera while working out, so it circles the dog now */
  let orbit = false;
  let focus: Place | null = null;
  let near: PlaceId | SpotId | null = null;
  let yaw = 0; // camera sits at yaw behind the dog
  let pitch = 0.36;
  let zoom = 9;
  let lastDrag = -10;
  let clock = 0;
  let goal: { x: number; z: number; enter: PlaceId | SpotId | null; best: number; stuck: number } | null = null;
  const stick = { x: 0, y: 0 };

  // ── collisions ──
  const blocks = () => room?.blocks ?? TOWN_BLOCKS;
  const circles = (): Circle[] => room?.circles ?? town.blocks;
  /** Distance to the middle of the stream. */
  const river = () => {
    let d = Infinity;
    for (let i = 0; i < town.stream.length - 1; i++) {
      const [ax, az] = town.stream[i];
      const [bx, bz] = town.stream[i + 1];
      const lx = bx - ax;
      const lz = bz - az;
      const f = THREE.MathUtils.clamp(((pos.x - ax) * lx + (pos.z - az) * lz) / (lx * lx + lz * lz), 0, 1);
      d = Math.min(d, Math.hypot(pos.x - ax - lx * f, pos.z - az - lz * f));
    }
    return d;
  };

  const pushOut = () => {
    for (const p of blocks()) {
      const c = Math.cos(p.turn);
      const s = Math.sin(p.turn);
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const ox = p.hw + BODY - Math.abs(lx);
      const oz = p.hd + BODY - Math.abs(lz);
      if (ox <= 0 || oz <= 0) continue;
      const nx = ox < oz ? Math.sign(lx) * (p.hw + BODY) : lx;
      const nz = ox < oz ? lz : Math.sign(lz) * (p.hd + BODY);
      pos.x = p.x + nx * c + nz * s;
      pos.z = p.z - nx * s + nz * c;
    }
    for (const b of circles()) {
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const min = b.r + BODY;
      if (d < min) {
        pos.x = b.x + (dx / d) * min;
        pos.z = b.z + (dz / d) * min;
      }
    }
    if (room) {
      pos.x = THREE.MathUtils.clamp(pos.x, -ROOM, ROOM);
      pos.z = THREE.MathUtils.clamp(pos.z, -ROOM, ROOM);
      return;
    }
    const r = Math.hypot(pos.x, pos.z);
    const edge = ISLAND_RADIUS - 3;
    if (r > edge) {
      pos.x *= edge / r;
      pos.z *= edge / r;
    }
  };

  /** tall round things in a room (the big phone, the mailbox), as boxes the camera cannot enter */
  let pillars: Block[] = [];
  /** How far a ray travels before it meets a building or a piece of furniture (used by the camera and by clicks). */
  const hitBuilding = (from: THREE.Vector3, dir: THREE.Vector3, max: number, pad: number, list = blocks()) => {
    let best = max;
    let who: Block | null = null;
    for (const p of list) {
      const c = Math.cos(p.turn);
      const s = Math.sin(p.turn);
      const dx = from.x - p.x;
      const dz = from.z - p.z;
      const o = [dx * c - dz * s, from.y, dx * s + dz * c];
      const d = [dir.x * c - dir.z * s, dir.y, dir.x * s + dir.z * c];
      const lo = [-p.hw - pad, -1, -p.hd - pad];
      const hi = [p.hw + pad, p.h + pad, p.hd + pad];
      let t0 = 0;
      let t1 = best;
      for (let i = 0; i < 3 && t0 <= t1; i++) {
        if (Math.abs(d[i]) < 1e-6) {
          if (o[i] < lo[i] || o[i] > hi[i]) t0 = Infinity;
          continue;
        }
        const a = (lo[i] - o[i]) / d[i];
        const b = (hi[i] - o[i]) / d[i];
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && t0 < best) {
        best = t0;
        who = p;
      }
    }
    return { distance: best, who };
  };

  // ── input ──
  const jump = () => {
    if (pos.y <= 0.001 && mode === "walk") vy = 6.6;
  };
  const keys = createKeys(() => mode === "walk" || (mode === "use" && using === "mat"), {
    onDir: () => {
      goal = null;
    },
    onJump: jump,
    onAction: () => {
      if (near && mode === "walk") events.onEnter(near);
    },
  });
  let drag: { id: number; x: number; y: number; moved: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if ((mode !== "walk" && using !== "mat") || drag.moved < 6) return;
    if (mode === "use" && !orbit) {
      // go on from where the camera stands now
      orbit = true;
      const off = camera.position.clone().sub(pos);
      yaw = Math.atan2(off.x, off.z);
      pitch = 0.3;
      zoom = 7;
    }
    yaw -= dx * 0.0055;
    pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, room ? -0.85 : -0.75, 1.25);
    lastDrag = clock;
  };
  const ray = new THREE.Raycaster();
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = drag.moved < 6 && e.type === "pointerup" && e.button === 0;
    drag = null;
    if (!tap || (mode !== "walk" && mode !== "use")) return;
    // click: walk to that spot, or to the door of the building that was clicked
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
    const { origin, direction } = ray.ray;
    if (mode === "use") {
      const hit = room?.pick(origin, direction);
      if (hit?.item && hit.spot === using) events.onPick(hit.spot, hit.item);
      return;
    }
    const floor = direction.y < -0.01 ? -origin.y / direction.y : Infinity;
    const hit = hitBuilding(origin, direction, Math.min(floor, 200), 0);
    const x = origin.x + direction.x * floor;
    const z = origin.z + direction.z * floor;
    if (room) {
      const { spots } = room;
      const picked = hit.who?.id ?? room.pick(origin, direction)?.spot;
      // the door is a hole in the front wall
      const far = (HALF - origin.z) / direction.z;
      const inDoor = far > 0 && far < floor && Math.abs(origin.x + direction.x * far - 0.4) < 1.4 && origin.y + direction.y * far < 4.5;
      const spot = spots.find((s) => s.id === (picked ?? (inDoor ? "door" : undefined))) ?? spots.find((s) => Math.hypot(x - s.x, z - s.z) < s.r * 0.8);
      if (spot) goal = { x: spot.x, z: spot.z, enter: spot.id, best: Infinity, stuck: 0 };
      else if (Math.abs(x) < ROOM && Math.abs(z) < ROOM) goal = { x, z, enter: null, best: Infinity, stuck: 0 };
      return;
    }
    const place = PLACES.find((p) => p.id === hit.who?.id);
    if (place) goal = { ...atDoor(place, 1.6), enter: place.id, best: Infinity, stuck: 0 };
    else if (floor < 200) goal = { x, z, enter: null, best: Infinity, stuck: 0 };
  };
  const onWheel = (e: WheelEvent) => {
    if (mode !== "walk" && !orbit) return;
    zoom = THREE.MathUtils.clamp(zoom * (1 + e.deltaY * 0.001), room ? 2.6 : 4.5, room ? 12 : 26);
    e.preventDefault();
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const watch = new ResizeObserver(resize);
  watch.observe(host);
  resize();

  // splash: a few drops thrown up when the dog lands in the stream
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ color: "#d8f4fa", roughness: 0.3, flatShading: true }), 16);
  drops.visible = false;
  drops.frustumCulled = false;
  scene.add(drops);
  const splash = { x: 0, z: 0, age: 9, big: true };
  const dropAt = new THREE.Matrix4();
  const drawSplash = (dt: number) => {
    splash.age += dt;
    drops.visible = splash.age < 0.8;
    if (!drops.visible) return;
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4;
      const out = (1.1 + (i % 4) * 0.5) * splash.age * (splash.big ? 1 : 0.7);
      const y = 0.1 + (3.2 + (i % 3)) * (splash.big ? 1 : 0.6) * splash.age - 8 * splash.age * splash.age;
      const size = Math.max(0.001, 1 - splash.age / 0.8) * (splash.big ? 1 : 0.6);
      dropAt.makeScale(size, size * 1.3, size).setPosition(splash.x + Math.sin(a) * out, y, splash.z + Math.cos(a) * out);
      drops.setMatrixAt(i, dropAt);
    }
    drops.instanceMatrix.needsUpdate = true;
  };

  // ── camera ──
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  const look = new THREE.Vector3(0, 0, 0);
  const eye = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const FOV = 42;
  /** how far the camera can go from `eye` before it touches a wall or the ceiling */
  const toWall = () => {
    let t = Infinity;
    for (const a of ["x", "z"] as const) if (Math.abs(dir[a]) > 1e-4) t = Math.min(t, (Math.sign(dir[a]) * INSIDE - eye[a]) / dir[a]);
    if (dir.y > 1e-4) t = Math.min(t, (5.7 - eye.y) / dir.y);
    return Math.max(0, t);
  };
  const aim = (dt: number, snap = false) => {
    let fov = FOV;
    const tall = camera.aspect < 1;
    const shot = using && room?.shots[using];
    let clip = 0.1;
    if (mode === "intro") {
      const a = reduced ? 0 : Math.sin(clock * 0.16) * 0.16;
      const far = tall ? 80 / Math.max(0.42, camera.aspect) : 86;
      wantPos.set(Math.sin(a) * far * 0.8, far * 0.56, Math.cos(a) * far * 0.8);
      wantLook.set(0, tall ? -far * 0.17 : -2, 0);
      if (!tall) wantLook.x = -17; // the title sits on the left
    } else if (mode === "panel" && focus) {
      const d = atDoor(focus, tall ? 25 : 14, 0);
      wantPos.set(d.x, 6.2, d.z);
      // the panel covers the right side (or the bottom on phones), so keep the building in the free part
      const side = tall ? 0 : 4.6;
      wantLook.set(focus.x + Math.cos(focus.turn) * side, tall ? -3.6 : 3.1, focus.z - Math.sin(focus.turn) * side);
    } else if (mode === "use" && shot?.fit) {
      // straight at the back wall, so the picture is a plain rectangle and a video can lie exactly on it
      const [w, h] = shot.fit;
      const slope = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const [top, bottom] = tall ? [0.72, -0.05] : [0.82, -0.52]; // the free part of the view, from -1 to 1
      const far = Math.max(h / (slope * (top - bottom)), w / (2 * slope * camera.aspect * (tall ? 0.96 : 0.8)));
      const y = shot.look[1] - ((top + bottom) / 2) * far * slope;
      wantPos.set(shot.look[0], y, shot.look[2] + far);
      wantLook.set(shot.look[0], y, shot.look[2]);
      // a phone has to stand outside the front wall, so cut away whatever is in between
      if (tall) clip = Math.max(clip, camera.position.z - shot.look[2] - 3.5);
    } else if (mode === "use" && shot && !orbit) {
      wantPos.set(...shot.pos);
      wantLook.set(...shot.look);
      dir.copy(wantLook).sub(wantPos);
      const right = eye.set(-dir.z, 0, dir.x).normalize();
      if (tall) {
        // phones: step back, and leave the lower half for the panel
        if (using === "mat") wantLook.z = -0.7;
        wantPos.addScaledVector(dir, -(shot.back ?? 0.55));
        wantLook.y -= dir.length() * (using === "mat" ? 0.12 : (shot.drop ?? 0.42));
      } else wantLook.addScaledVector(right, shot.side ?? 0);
    } else {
      if (room) fov = tall ? 72 : 58;
      const dist = zoom * (tall ? 1.25 : 1);
      eye.set(pos.x, pos.y * 0.5 + 1.75, pos.z);
      // the camera stops just above the ground, but it can still tilt up from there
      const stand = Math.max(pitch, Math.asin(THREE.MathUtils.clamp((0.35 - eye.y) / dist, -1, 1)));
      dir.set(Math.sin(yaw) * Math.cos(stand), Math.sin(stand), Math.cos(yaw) * Math.cos(stand));
      let free = hitBuilding(eye, dir, dist, 0.35).distance;
      if (room) free = Math.min(free, toWall(), hitBuilding(eye, dir, dist, 0.35, pillars).distance);
      const d = room ? free : Math.max(1.6, free);
      wantPos.copy(eye).addScaledVector(dir, d);
      dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      wantLook.copy(wantPos).addScaledVector(dir, -Math.max(d, 3));
      // no space behind the dog: look over its head
      if (room && d < 2.2) wantPos.y += (2.2 - d) * 0.6;
    }
    const k = snap ? 1 : 1 - Math.exp(-dt * (mode === "walk" ? 7 : 2.6));
    camera.position.lerp(wantPos, k);
    look.lerp(wantLook, mode === "walk" && !snap ? 1 - Math.exp(-dt * 11) : k);
    camera.lookAt(look);
    room?.sides(camera.position);
    if (camera.near !== clip || Math.abs(camera.fov - fov) > 0.01) {
      camera.near = clip;
      camera.fov += (fov - camera.fov) * k;
      camera.updateProjectionMatrix();
    }
  };

  // ── loop ──
  let frame = 0;
  let before = performance.now();
  let slow = 0;
  let frames = 0;
  const step = (dt: number) => {
    clock += dt;
    let mx = 0;
    let mz = 0;
    if (mode === "walk") {
      const ix = keys.is("right") - keys.is("left") + stick.x;
      const iy = keys.is("up") - keys.is("down") + stick.y;
      if (Math.hypot(ix, iy) > 0.12) {
        goal = null;
        // forward = away from the camera
        mx = ix * Math.cos(yaw) - iy * Math.sin(yaw);
        mz = -ix * Math.sin(yaw) - iy * Math.cos(yaw);
      } else if (goal) {
        const dx = goal.x - pos.x;
        const dz = goal.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < goal.best - 0.02) {
          goal.best = d;
          goal.stuck = 0;
        } else goal.stuck += dt;
        if (d < 0.35 || goal.stuck > 1.2) {
          const enter = goal.enter;
          goal = null;
          // inside a room everything is close, so furniture in the way does not cancel the click
          if (enter && (room || d < 3)) events.onEnter(enter);
        } else {
          mx = dx / d;
          mz = dz / d;
          // slide around whatever is in the way (the fountain, a bench…)
          if (goal.stuck > 0.12) {
            const t = mx;
            mx = mx * 0.35 - mz;
            mz = mz * 0.35 + t;
          }
        }
      }
    }
    const push = Math.min(1, Math.hypot(mx, mz));
    const wanted = push * (keys.run || (goal && goal.best > 9) || Math.hypot(stick.x, stick.y) > 0.92 ? RUN : WALK);
    speed += (wanted - speed) * (1 - Math.exp(-dt * 11));
    if (push > 0.05) {
      heading += wrap(Math.atan2(mx, mz) - heading) * (1 - Math.exp(-dt * 12));
      // swing the camera behind the dog, unless the visitor is looking around
      if (clock - lastDrag > 1.4) {
        const off = wrap(heading + Math.PI - yaw);
        yaw += Math.sin(off) * dt * (goal ? 1.5 : 0.85);
      }
    }
    if (speed > 0.05 && push > 0.05) {
      const pace = speed * (1 - wade * 0.4); // slower in the water
      pos.x += (mx / push) * pace * dt;
      pos.z += (mz / push) * pace * dt;
    }
    vy -= 19 * dt;
    pos.y = Math.max(0, pos.y + vy * dt);
    if (pos.y === 0) vy = 0;
    const depth = pos.y > 0.05 || room ? 0 : THREE.MathUtils.clamp((WET - river()) / 0.4, 0, 1);
    // drops when the dog steps or lands in, and small ones while it walks through
    if ((depth > 0.1 && wade <= 0.1) || (wade > 0.5 && speed > 1 && push > 0.05 && splash.age > 0.42)) {
      splash.big = wade <= 0.1;
      splash.x = pos.x;
      splash.z = pos.z;
      splash.age = 0;
    }
    wade += (depth - wade) * (1 - Math.exp(-dt * 14));
    if (mode !== "use") pushOut();
    drawSplash(dt);
    if (workout && workout.step(dt, pressed || keys.space)) {
      if (workout.log[0]?.ok) gym?.cheer();
      events.onRep(workout);
    }
    wave = Math.max(0, wave - dt);

    if (mode === "walk") {
      let found: PlaceId | SpotId | null = null;
      if (room) found = room.spots.find((s) => Math.hypot(pos.x - s.x, pos.z - s.z) < s.r)?.id ?? null;
      else
        for (const p of PLACES) {
          const d = atDoor(p, 1.6);
          if (Math.hypot(pos.x - d.x, pos.z - d.z) < 3) found = p.id;
        }
      if (found !== near) {
        near = found;
        events.onNear(near);
      }
    }
    dog.root.position.copy(pos);
    dog.root.position.y += 0.06 - wade * 0.3;
    dog.root.rotation.y = heading;
    dog.update(dt, { speed: push > 0.05 ? speed * (1 - wade * 0.4) : 0, grounded: pos.y < 0.05, wave, pose: workout ? { kind: workout.kind, k: workout.k } : room?.pose?.() });
    if (room) room.update(clock, dt, pos, workout);
    else town.update(clock, reduced ? dt * 0.3 : dt);
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const real = Math.max(0, (now - before) / 1000); // the first frame can start before `before`
    before = now;
    const dt = Math.min(0.05, real);
    step(dt);
    aim(dt);
    renderer.render(scene, camera);
    // too slow for this machine: draw fewer pixels
    if (real < 0.5 && ++frames > 20) {
      slow = slow * 0.96 + real * 0.04;
      if (slow > 0.026 && dpr > 0.8 && frames > 90) {
        dpr = Math.max(0.8, dpr * 0.8);
        renderer.setPixelRatio(dpr);
        resize();
        frames = 0;
      }
    }
  };
  step(0);
  aim(0, true);
  frame = requestAnimationFrame(loop);

  const setRoom = (next: Room | null) => {
    if (room) room.group.visible = false;
    room = next;
    town.group.visible = !room;
    if (room) room.group.visible = true;
    drops.visible = false;
    orbit = false;
    fill.intensity = room ? 0.7 : 0;
    pillars = (room?.circles ?? []).filter((c) => c.h || c.r > 0.6).map((c) => ({ id: null, x: c.x, z: c.z, turn: 0, hw: c.r * 0.7, hd: c.r * 0.7, h: c.h ?? 1.3 }));
    const half = room ? 13 : 34;
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
    sun.shadow.camera.updateProjectionMatrix();
    sun.position.set(room ? 22 : 12, 42, room ? 27 : 34);
    near = null;
    wade = 0;
    using = null;
    workout = null;
    pressed = false;
    goal = null;
    keys.clear();
  };
  const putOnMat = (kind: Exercise) => {
    workout = new Workout(kind);
    // both look at the camera on the tripod; a push-up needs room in front of the feet
    pos.set(0, 0, kind === "squat" ? 0.4 : 1.35);
    heading = Math.PI;
    speed = 0;
    goal = null;
    vy = 0;
  };
  const stand = (p: Place) => {
    const d = atDoor(p, 2.4, -1.2);
    pos.set(d.x, 0, d.z);
    heading = p.turn + 0.35;
    yaw = p.turn;
    speed = 0;
    pos.y = 0;
    vy = 0;
    goal = null;
    keys.clear();
  };
  return {
    start() {
      mode = "walk";
      pos.set(0, 0, 9.6);
      heading = 0;
      yaw = 0;
      pitch = 0.3;
      wave = 1.8;
    },
    /** Go straight to a building and look at it while its panel is open. */
    open(id: PlaceId) {
      const p = PLACES.find((q) => q.id === id)!;
      if (room) setRoom(null);
      focus = p;
      mode = "panel";
      stand(p);
      wave = 1.6;
    },
    close() {
      mode = "walk";
      focus = null;
    },
    overview() {
      if (room) setRoom(null);
      mode = "intro";
      near = null;
      keys.clear();
      pos.set(0, 0, 9.6);
      heading = 0;
    },
    enterRoom(id: PlaceId) {
      if (id === "maifit" && !gym) scene.add((gym = createGym()).group);
      if (id === "mesub" && !library) scene.add((library = createLibrary()).group);
      if (id === "organic" && !shop) scene.add((shop = createShop()).group);
      if (id === "home" && !study) scene.add((study = createStudy()).group);
      if (id === "contact" && !post) scene.add((post = createPost()).group);
      setRoom({ maifit: gym, mesub: library, organic: shop, home: study, contact: post }[id]);
      mode = "walk";
      focus = null;
      pos.set(0.9, 0, 3.4);
      heading = Math.PI;
      yaw = 0.8;
      pitch = 0.42;
      zoom = 8;
      speed = 0;
      wave = 1.4;
      aim(0, true);
    },
    leaveRoom() {
      const p = PLACES.find((q) => q.id === room?.place)!;
      setRoom(null);
      mode = "walk";
      const d = atDoor(p, 2.2);
      pos.set(d.x, 0, d.z);
      heading = p.turn;
      yaw = p.turn;
      pitch = 0.3;
      zoom = 9;
      speed = 0;
      aim(0, true);
    },
    use(id: UseId) {
      mode = "use";
      using = id;
      near = null;
      speed = 0;
      goal = null;
      keys.clear();
      if (id === "mat") putOnMat("squat");
      const at = room?.stands[id];
      if (at) {
        pos.set(at.x, 0, at.z);
        heading = at.heading;
      }
    },
    stopUsing() {
      mode = "walk";
      using = null;
      if (workout) pos.set(1.5, 0, 0.6);
      if (orbit) orbit = false;
      workout = null;
      pressed = false;
      keys.clear();
      room?.reset();
    },
    exercise: putOnMat,
    press(on: boolean) {
      pressed = on;
    },
    setPlate: (plate: Plate) => gym?.setPlate(plate),
    setMood: (m: BotMood) => gym?.setMood(m),
    pickNode: (id: NodeId | null) => gym?.pickNode(id),
    /** what the button says at a spot in the room */
    actionOf: (id: SpotId) => room?.spots.find((s) => s.id === id)?.action,
    /** what the screens of the library show; null outside of it */
    get library() {
      return library;
    },
    get shop() {
      return shop;
    },
    get study() {
      return study;
    },
    get post() {
      return post;
    },
    /** Where the big screen of the library is on the page, in pixels from the canvas corner. */
    screenBox() {
      if (!library) return null;
      const [a, b] = library.picture.map((p) => dir.copy(p).project(camera).toArray());
      const [w, h] = [host.clientWidth / 2, host.clientHeight / 2];
      return { left: (a[0] + 1) * w, top: (1 - a[1]) * h, width: (b[0] - a[0]) * w, height: (a[1] - b[1]) * h };
    },
    /**
     * Puts a still of the view behind the canvas. With a video on top, some browsers leave out a part of the
     * canvas next to it, and the page behind would show there as a pale block.
     */
    backdrop(on: boolean) {
      if (on) renderer.render(scene, camera); // the picture can only be read right after drawing
      host.style.background = on ? `url(${canvas.toDataURL("image/jpeg", 0.9)}) 0 0 / 100% 100%` : "";
    },
    stick(x: number, y: number) {
      stick.x = x;
      stick.y = y;
    },
    jump,
    stats: () => ({ ...renderer.info.render, x: pos.x, z: pos.z, near, dpr }),
    dispose() {
      cancelAnimationFrame(frame);
      watch.disconnect();
      keys.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of m.material ? [m.material].flat() : []) {
          (mat as THREE.MeshBasicMaterial).map?.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}

export type Engine = ReturnType<typeof startEngine>;
