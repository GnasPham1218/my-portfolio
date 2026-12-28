import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  type NodeId, EMAIL, FACTS, GITHUB_URL, LINKEDIN_URL, MAIFIT_PERIOD, MAIFIT_POINTS, MAIFIT_REPO, MAIFIT_SUMMARY, MAIFIT_TAGS, MESUB_PERIOD, MESUB_POINTS,
  MESUB_SUMMARY, MESUB_TAGS, MESUB_URL, METRICS, ORGANIC_LINKS, ORGANIC_PERIOD, ORGANIC_POINTS, ORGANIC_SUMMARY, ORGANIC_TAGS, RESUME_URL, SKILL_GROUPS,
} from "../data";
import { prefersReducedMotion } from "../space/support";
import { startEngine, type Engine } from "./engine";
import { GymTool } from "./GymTools";
import { LibraryTool, type LibraryToolId } from "./LibraryTools";
import { playLofi } from "./lofi";
import { PLACES, type PlaceId, type SpotId } from "./places";
import { PostTool, type PostToolId } from "./PostTools";
import type { UseId } from "./room";
import { EMPTY_SHOP } from "./shopData";
import { ShopTool, type ShopToolId } from "./ShopTools";
import { StudyTool, type StudyToolId } from "./StudyTools";
import type { Workout } from "./workout";
import "./world.css";

const BASE = import.meta.env.BASE_URL;
const place = (id: PlaceId) => PLACES.find((p) => p.id === id)!;
const isPlace = (id: string): id is PlaceId => PLACES.some((p) => p.id === id);
const inLibrary = (id: UseId): id is LibraryToolId => ["screen", "desk", "mic", "cards"].includes(id);
const inShop = (id: UseId): id is ShopToolId => ["basket", "pay", "stock", "phone"].includes(id);
const inStudy = (id: UseId): id is StudyToolId => ["about", "skills", "study", "hobby"].includes(id);
const inPost = (id: UseId): id is PostToolId => ["letter", "links", "files", "bell"].includes(id);
const inGym = (id: UseId): id is "mat" | "bot" | "food" | "wall" => ["mat", "bot", "food", "wall"].includes(id);

function Project(props: { logo: string; wide?: boolean; name: string; meta: string; summary: string; points: string[]; tags: string[]; children: ReactNode }) {
  return (
    <>
      <img className={props.wide ? "w-logo wide" : "w-logo"} src={`${BASE}world/${props.logo}`} alt="" />
      <h2>{props.name}</h2>
      <p className="w-meta">{props.meta}</p>
      <p>{props.summary}</p>
      <ul className="w-points">{props.points.map((t) => <li key={t}>{t}</li>)}</ul>
      <ul className="w-tags">{props.tags.map((t) => <li key={t}>{t}</li>)}</ul>
      {props.children}
    </>
  );
}

const Out = ({ href, main, children }: { href: string; main?: boolean; children: ReactNode }) => (
  <a className={main ? "w-btn main" : "w-btn"} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

function PanelBody({ id, onInside }: { id: PlaceId; onInside: (id: PlaceId) => void }) {
  const [copied, setCopied] = useState(false);
  if (id === "maifit")
    return (
      <Project logo="sign-maifit.png" name="MAIFit" meta={`Solo full-stack developer · ${MAIFIT_PERIOD}`} summary={MAIFIT_SUMMARY} points={MAIFIT_POINTS} tags={MAIFIT_TAGS}>
        <div className="w-stats">
          {METRICS.map((m) => <div key={m.label}><b>{m.format(m.target)}</b><span>{m.label}</span></div>)}
        </div>
        <div className="w-actions">
          <button type="button" className="w-btn main" onClick={() => onInside("maifit")}>Step inside the gym</button>
          <Out href={MAIFIT_REPO}>Code &amp; demo on GitHub</Out>
        </div>
      </Project>
    );
  if (id === "organic")
    return (
      <Project wide logo="sign-organic.png" name="Organic Food" meta={`Team leader, team of 2 · graduation project · ${ORGANIC_PERIOD}`} summary={ORGANIC_SUMMARY} points={ORGANIC_POINTS} tags={ORGANIC_TAGS}>
        <div className="w-actions">
          <button type="button" className="w-btn main" onClick={() => onInside("organic")}>Step inside the shop</button>
          {ORGANIC_LINKS.map((l) => <Out key={l.label} href={l.href}>{l.label}</Out>)}
        </div>
      </Project>
    );
  if (id === "mesub")
    return (
      <Project logo="sign-mesub.png" name="meSub" meta={`Solo project · in development · ${MESUB_PERIOD}`} summary={MESUB_SUMMARY} points={MESUB_POINTS} tags={MESUB_TAGS}>
        <div className="w-actions">
          <button type="button" className="w-btn main" onClick={() => onInside("mesub")}>Step inside the library</button>
          <Out href={MESUB_URL}>Open website</Out>
        </div>
      </Project>
    );
  if (id === "contact")
    return (
      <>
        <h2>Hiring a fresher Java developer?</h2>
        <p>Drop me a letter. I'll get back to you.</p>
        <button
          type="button"
          className="w-mail"
          onClick={() => {
            navigator.clipboard?.writeText(EMAIL).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Email copied ✓" : EMAIL}
        </button>
        <div className="w-actions">
          <button type="button" className="w-btn main" onClick={() => onInside("contact")}>Step inside the post office</button>
          <Out href={`mailto:${EMAIL}`}>Write an email</Out>
          <Out href={LINKEDIN_URL}>LinkedIn</Out>
          <Out href={GITHUB_URL}>GitHub</Out>
          <a className="w-btn" href="tel:+84903915722">+84 903 915 722</a>
        </div>
      </>
    );
  return (
    <>
      <h2>Pham Thanh Phuoc Sang</h2>
      <p className="w-meta">Java Backend Developer · Ho Chi Minh City</p>
      <p>
        Software Engineering graduate from HUIT. I work with Spring Boot and PostgreSQL, and what I enjoy most is building things people actually use:
        software that solves someone else's real problem.
      </p>
      <div className="w-stats">{FACTS.slice(0, 3).map((f) => <div key={f.label}><b>{f.value}</b><span>{f.sub}</span></div>)}</div>
      <h3>Skills</h3>
      {SKILL_GROUPS.map((g) => (
        <div key={g.name} className="w-skill">
          <span>{g.name}</span>
          <ul>{g.items.map((s) => <li key={s.name}><img src={s.icon} alt="" width="18" height="18" />{s.name}</li>)}</ul>
        </div>
      ))}
      <div className="w-actions">
        <button type="button" className="w-btn main" onClick={() => onInside("home")}>Step inside my room</button>
        <Out href={RESUME_URL}>View résumé</Out>
      </div>
    </>
  );
}

/** Round thumb pad for touch screens. */
function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const id = useRef<number | null>(null);
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (id.current !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - box.left - box.width / 2) / (box.width / 2);
    let y = (e.clientY - box.top - box.height / 2) / (box.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    setKnob({ x, y });
    onMove(x, -y);
  };
  const end = () => {
    id.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      className="w-stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        id.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <i style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
    </div>
  );
}

/** The portfolio as a small town the visitor walks around in. */
export default function WorldPortfolio({ onClassic }: { onClassic: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const panel = useRef<HTMLElement>(null);
  const [started, setStarted] = useState(false);
  const [near, setNear] = useState<PlaceId | SpotId | null>(null);
  const [open, setOpen] = useState<PlaceId | null>(null);
  const [inside, setInside] = useState<PlaceId | null>(null);
  const [tool, setTool] = useState<UseId | null>(null);
  const [fade, setFade] = useState(false);
  const [node, setNode] = useState<NodeId>("spring");
  /** the card clicked on the board of the library */
  const [picked, setPicked] = useState<{ item: string } | null>(null);
  /** the basket and the demo order, kept while the visitor walks around */
  const [shop, setShop] = useState(EMPTY_SHOP);
  /** the record in my room; it plays on while the visitor walks around in there */
  const [lofi, setLofi] = useState(false);
  const [workout, setWorkout] = useState({ reps: 0, last: "" });

  const visit = useCallback((id: PlaceId) => {
    setStarted(true);
    setInside(null);
    setTool(null);
    setOpen(id);
    engine.current?.open(id);
  }, []);
  /** Fade out, swap the place, fade in. */
  const go = useCallback((change: () => void) => {
    setFade(true);
    window.setTimeout(() => {
      change();
      setFade(false);
    }, 260);
  }, []);
  const enterRoom = useCallback(
    (id: PlaceId) => {
      go(() => {
        setOpen(null);
        setTool(null);
        setInside(id);
        engine.current?.enterRoom(id);
      });
    },
    [go],
  );
  const pickNode = useCallback((id: NodeId) => {
    setNode(id);
    engine.current?.pickNode(id);
  }, []);
  const enter = useCallback(
    (id: PlaceId | SpotId) => {
      if (isPlace(id)) enterRoom(id);
      else if (id === "door")
        go(() => {
          setInside(null);
          engine.current?.leaveRoom();
        });
      else {
        setWorkout({ reps: 0, last: "" });
        setPicked(null);
        setTool(id);
        engine.current?.use(id);
        if (id === "wall") pickNode("spring");
      }
    },
    [enterRoom, go, pickNode],
  );
  useEffect(() => {
    if (inside === "organic") engine.current?.shop?.setShop(shop);
  }, [inside, shop]);
  useEffect(() => {
    if (!lofi || inside !== "home") return;
    const stop = playLofi();
    engine.current?.study?.setPlaying(true);
    return () => {
      stop();
      engine.current?.study?.setPlaying(false);
      setLofi(false);
    };
  }, [lofi, inside]);
  const stopTool = useCallback(() => {
    setTool(null);
    engine.current?.stopUsing();
  }, []);
  const close = useCallback(() => {
    setOpen(null);
    engine.current?.close();
  }, []);

  useEffect(() => {
    if (!host.current) return;
    const e = startEngine(host.current, prefersReducedMotion(), {
      onNear: setNear,
      onEnter: enter,
      onRep: (w: Workout) => setWorkout({ reps: w.reps, last: w.log[0]?.text ?? "" }),
      onPick: (spot, item) => (spot === "wall" ? pickNode(item as NodeId) : setPicked({ item })),
    });
    engine.current = e;
    if (import.meta.env.DEV || location.hash === "#debug") Object.assign(window, { __world: e });
    return () => {
      e.dispose();
      engine.current = null;
    };
  }, [enter, pickNode]);

  useEffect(() => {
    if (open) {
      panel.current?.scrollTo(0, 0);
      panel.current?.focus();
    }
    if (!open && !tool) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (tool) stopTool();
      else close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, tool, close, stopTool]);

  const start = () => {
    setStarted(true);
    engine.current?.start();
  };

  return (
    <div
      className="world"
      onContextMenu={(e) => {
        // no browser menu over the town; it still works on links and in the text panels
        if (!(e.target as HTMLElement).closest(".w-panel, a")) e.preventDefault();
      }}
    >
      <div ref={host} className="w-canvas" />

      <header className="w-bar">
        <button
          type="button"
          className="w-name"
          onClick={() => {
            setStarted(false);
            setOpen(null);
            setInside(null);
            setTool(null);
            engine.current?.overview();
          }}
        >
          gnas<i>.</i>pham
        </button>
        <nav aria-label="Places">
          {PLACES.map((p) => (
            <button key={p.id} type="button" className={open === p.id ? "on" : undefined} onClick={() => visit(p.id)}>
              {p.label}
            </button>
          ))}
        </nav>
        <a className="w-btn main" href={RESUME_URL} target="_blank" rel="noopener noreferrer">Résumé</a>
        <button type="button" className="w-btn" onClick={onClassic}>2D</button>
      </header>

      {!started && (
        <section className="w-intro">
          <p>Hi, my name is</p>
          <h1>Pham Thanh Phuoc Sang</h1>
          <p className="w-role">Java Backend Developer</p>
          <p>Welcome to my town. Every building is a part of my work, and my dog will show you around.</p>
          <button type="button" className="w-btn main big" onClick={start}>Walk around</button>
          <p className="w-keys">
            <span className="w-desktop"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrow keys to move · <kbd>Shift</kbd> run · <kbd>Space</kbd> jump · drag to look · click to go there</span>
            <span className="w-touch">Use the pad to walk, drag to look around, tap a building to go there</span>
          </p>
        </section>
      )}

      {started && !open && !tool && (
        <>
          <Joystick onMove={(x, y) => engine.current?.stick(x, y)} />
          {inside && (
            <div className="w-inside">
              <button type="button" className="w-btn" onClick={() => enter("door")}>← Back to town</button>
              <button type="button" className="w-btn" onClick={() => visit(inside)}>{inside === "home" || inside === "contact" ? "Short version" : "Project details"}</button>
              {lofi && <button type="button" className="w-btn main" onClick={() => setLofi(false)}>Turn off the music</button>}
            </div>
          )}
          <button type="button" className="w-jump" onClick={() => engine.current?.jump()}>Jump</button>
          {near && (
            <button type="button" className="w-enter" onClick={() => enter(near)}>
              <kbd>E</kbd> {isPlace(near) ? place(near).action : engine.current?.actionOf(near)}
            </button>
          )}
        </>
      )}

      {open && (
        <aside ref={panel} className={`w-panel at-${open}`} role="dialog" aria-label={place(open).label} tabIndex={-1}>
          <button type="button" className="w-close" onClick={close} aria-label="Close and keep walking">✕</button>
          <PanelBody key={open} id={open} onInside={enterRoom} />
        </aside>
      )}

      {tool && engine.current && inLibrary(tool) && <LibraryTool key={tool} tool={tool} engine={engine.current} picked={picked} onClose={stopTool} />}
      {tool && engine.current && inShop(tool) && <ShopTool key={tool} tool={tool} engine={engine.current} picked={picked} shop={shop} setShop={setShop} onUse={enter} onClose={stopTool} />}
      {tool && engine.current && inStudy(tool) && <StudyTool key={tool} tool={tool} engine={engine.current} picked={picked} lofi={lofi} setLofi={setLofi} onClose={stopTool} onGym={() => enterRoom("maifit")} />}
      {tool && engine.current && inPost(tool) && <PostTool key={tool} tool={tool} engine={engine.current} picked={picked} onClose={stopTool} />}
      {tool && engine.current && inGym(tool) && <GymTool key={tool} tool={tool} engine={engine.current} workout={workout} node={node} onNode={pickNode} onReset={() => setWorkout({ reps: 0, last: "" })} onClose={stopTool} />}
      <div className={fade ? "w-fade on" : "w-fade"} />
    </div>
  );
}
