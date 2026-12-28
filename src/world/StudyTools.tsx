import { useEffect, useRef, useState } from "react";
import { FACTS, RESUME_URL, SKILL_GROUPS } from "../data";
import type { Engine } from "./engine";
import { GAMES, logoUrl, type Hobby, type Move } from "./study";
import { Video } from "./youtube";

export type StudyToolId = "about" | "skills" | "study" | "hobby";
/** "bình yên" by Vũ. ft. Binz, on the singer's own channel */
const SONG = "f9P7_qWrf38";

interface Music {
  lofi: boolean;
  setLofi: (on: boolean) => void;
}

function About() {
  return (
    <>
      <h2>Hi, I'm Sang</h2>
      <p className="w-meta">Java Backend Developer · Ho Chi Minh City</p>
      <p>I work with Spring Boot and PostgreSQL. What I enjoy most is building things people actually use: software that solves someone else's real problem.</p>
      <h3>Internship at SaigonLab</h3>
      <p className="w-meta">AI Research &amp; Technical Writing Intern · 07/2025 – 09/2025</p>
      <p>I wrote practical guides on ChatGPT, Microsoft Copilot and DeepSeek for daily work: how to write a good prompt, how to fix one that misses the point, and the risks of trusting AI output.</p>
      <div className="w-actions"><a className="w-btn main" href={RESUME_URL} target="_blank" rel="noopener noreferrer">View résumé</a></div>
    </>
  );
}

function Skills({ engine, picked }: { engine: Engine; picked: { item: string } | null }) {
  const [own, setOwn] = useState<{ name: string; after: typeof picked }>({ name: SKILL_GROUPS[0].name, after: null });
  // a click on a cube wins until the next click on a button
  const name = picked && picked !== own.after ? picked.item : own.name;
  useEffect(() => engine.study?.setSkill(name), [engine, name]);
  const group = SKILL_GROUPS.find((g) => g.name === name)!;
  return (
    <>
      <h2>Skills</h2>
      <p className="w-meta">Click a cube on the shelf, or choose a group here.</p>
      <div className="w-tabs">
        {SKILL_GROUPS.map((g) => <button key={g.name} type="button" aria-pressed={g.name === name} onClick={() => setOwn({ name: g.name, after: picked })}>{g.name}</button>)}
      </div>
      <div className="w-skill" role="status">
        <ul>{group.items.map((s) => <li key={s.name}><img src={s.icon} alt="" width="18" height="18" />{s.name}</li>)}</ul>
      </div>
    </>
  );
}

function Study() {
  return (
    <>
      <h2>Studies</h2>
      <h3>Bachelor of Software Engineering</h3>
      <p>HUIT, graduated 04/2026. GPA 8.0 / 10 (3.3 / 4.0).</p>
      <h3>TOEIC Listening &amp; Reading</h3>
      <p>750, ETS, 2026.</p>
      <h3>Learning now</h3>
      <p>{FACTS[3].value}, with {FACTS[3].sub.split(" · ").join(", ")}.</p>
    </>
  );
}

/** The official video, loaded only after the visitor asks for it. */
function Song({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const video = new Video(box.current!, SONG, 0, (s) => setFailed(s.failed));
    video.play();
    return () => video.destroy();
  }, []);
  return (
    <>
      <div ref={box} className="w-song" hidden={failed} />
      {failed && <p role="status">YouTube cannot play it here. <a className="w-link" href={`https://www.youtube.com/watch?v=${SONG}`} target="_blank" rel="noopener noreferrer">Open the video on YouTube</a></p>}
      <div className="w-actions"><button type="button" className="w-btn" onClick={onClose}>Turn it off</button></div>
    </>
  );
}

function Hobbies({ engine, picked, lofi, setLofi, onGym }: Music & { engine: Engine; picked: { item: string } | null; onGym: () => void }) {
  const [start] = useState<Hobby>(() => engine.study?.view ?? "workout");
  const [own, setOwn] = useState<{ tab: Hobby; after: typeof picked }>({ tab: start, after: null });
  const tab = picked && picked !== own.after ? (picked.item as Hobby) : own.tab;
  const [move, setMove] = useState<Move>("squat");
  const [song, setSong] = useState(false);
  useEffect(() => {
    engine.study?.setHobby(tab, move);
    engine.use("hobby");
  }, [engine, tab, move]);
  return (
    <>
      <h2>What I do for fun</h2>
      <div className="w-tabs">
        {([["games", "Games"], ["music", "Music"], ["workout", "Workout"]] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setOwn({ tab: id, after: picked }); setSong(false); }}>{label}</button>
        ))}
      </div>
      {tab === "games" && (
        <>
          <p>I play a lot of games. Here are some of them.</p>
          <ul className="w-games">{GAMES.map((g) => g.named ? <li key={g.name} className="named"><img src={logoUrl(g.logo)} alt={g.name} /></li> : <li key={g.name}><img src={logoUrl(g.logo)} alt="" /><span>{g.name}</span></li>)}</ul>
          <p className="w-meta">Logos belong to their owners.</p>
        </>
      )}
      {tab === "music" && (
        <>
          <h3>Lofi</h3>
          <p>Your browser plays this little loop live from code. It keeps playing while you walk around the room.</p>
          <div className="w-actions">
            <button type="button" className="w-btn main" onClick={() => { setSong(false); setLofi(!lofi); }}>{lofi ? "Turn it off" : "Play the record"}</button>
          </div>
          <h3>"Bình Yên" by Vũ. ft. Binz</h3>
          <p>The kind of song I like.</p>
          {song ? <Song onClose={() => setSong(false)} /> : <div className="w-actions"><button type="button" className="w-btn" onClick={() => { setLofi(false); setSong(true); }}>Play the official video</button></div>}
        </>
      )}
      {tab === "workout" && (
        <>
          <p>Mostly bodyweight: push-ups, squats, pull-ups and sit-ups. My dog can show you all four.</p>
          <div className="w-tabs">
            <button type="button" aria-pressed={move === "squat"} onClick={() => setMove("squat")}>Squat</button>
            <button type="button" aria-pressed={move === "pushup"} onClick={() => setMove("pushup")}>Push-up</button>
            <button type="button" aria-pressed={move === "pullup"} onClick={() => setMove("pullup")}>Pull-up</button>
            <button type="button" aria-pressed={move === "situp"} onClick={() => setMove("situp")}>Sit-up</button>
          </div>
          <div className="w-actions"><button type="button" className="w-btn main" onClick={onGym}>Count reps in the MAIFit gym</button></div>
        </>
      )}
    </>
  );
}

/** The panel for whatever the visitor is using inside my room. */
export function StudyTool({ tool, engine, picked, onClose, onGym, ...music }: Music & { tool: StudyToolId; engine: Engine; picked: { item: string } | null; onClose: () => void; onGym: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <aside ref={box} className="w-panel at-home" role="dialog" aria-label={{ about: "About me", skills: "Skills", study: "Studies", hobby: "What I do for fun" }[tool]} tabIndex={-1}>
      <button type="button" className="w-close" onClick={onClose} aria-label="Stop and keep walking">✕</button>
      {tool === "about" && <About />}
      {tool === "skills" && <Skills engine={engine} picked={picked} />}
      {tool === "study" && <Study />}
      {tool === "hobby" && <Hobbies engine={engine} picked={picked} onGym={onGym} {...music} />}
    </aside>
  );
}
