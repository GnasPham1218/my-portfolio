import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { Engine } from "./engine";
import type { CardFace } from "./library";
import { CARDS, checkAnswer, CLIPS, GAP_DAYS, MISHEARD, subtitleAt, VIDEO, type Mode, type WordCard } from "./libraryData";
import { BAR, BIG } from "./shell";
import { Video, type VideoState } from "./youtube";

const BASE = import.meta.env.BASE_URL;
export type LibraryToolId = "screen" | "desk" | "mic" | "cards";

const Youtube = ({ ms = 0 }: { ms?: number }) => (
  <a href={`https://www.youtube.com/watch?v=${VIDEO.id}&t=${Math.floor(ms / 1000)}s`} target="_blank" rel="noopener noreferrer">{VIDEO.title}</a>
);

/** Creates the player when the panel opens and removes it when the panel closes. */
function useVideo(box: RefObject<HTMLDivElement | null>, startMs: number) {
  const video = useRef<Video | null>(null);
  const [state, setState] = useState<VideoState>({ playing: false, failed: false });
  useEffect(() => {
    if (!box.current) return;
    const v = new Video(box.current, VIDEO.id, startMs, setState);
    video.current = v;
    return () => {
      v.destroy();
      video.current = null;
    };
  }, [box, startMs]);
  return { video, state };
}

/** Runs on every frame while the panel is open. */
function useFrame(fn: () => void) {
  const last = useRef(fn);
  useEffect(() => {
    last.current = fn;
  });
  useEffect(() => {
    let id = 0;
    const loop = () => {
      last.current();
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

const MODES: [Mode, string][] = [["both", "Both"], ["vi", "Vietnamese"], ["source", "Original"]];

/** One subtitle: the words that were already said light up. */
const Line = ({ words, lit, lang }: { words: string[]; lit: number; lang: string }) => (
  <p lang={lang} style={{ fontSize: `calc(var(--bar) * ${Math.min(0.42, 18.5 / words.join(" ").length)})` }}><span><b>{words.slice(0, lit).join(" ")}</b>{lit > 0 && " "}{words.slice(lit).join(" ")}</span></p>
);

function Cinema({ engine }: { engine: Engine }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const { video, state } = useVideo(box, 0);
  const caption = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("both");
  const [now, setNow] = useState<ReturnType<typeof subtitleAt>>(null);
  const still = useRef({ at: "", frames: 0 });
  useEffect(() => video.current?.play(), [video]);
  useEffect(() => () => engine.backdrop(false), [engine]);
  useFrame(() => {
    // the player lies exactly on the big screen of the room
    const at = engine.screenBox();
    if (at && frame.current && caption.current) {
      for (const side of ["left", "top", "width", "height"] as const) frame.current.style[side] = `${at[side]}px`;
      // and the subtitles on the two bars below it
      const unit = at.width / BIG.w;
      const css = caption.current.style;
      css.left = `${at.left - ((BAR.w - BIG.w) / 2) * unit}px`;
      css.top = `${at.top + (BIG.y + BIG.h / 2 - BAR.y[0] - BAR.h / 2) * unit}px`;
      css.width = `${BAR.w * unit}px`;
      css.gap = `${(BAR.y[0] - BAR.y[1] - BAR.h) * unit}px`;
      css.setProperty("--bar", `${BAR.h * unit}px`);
      // once the camera has arrived, and again after a resize
      const key = [at.left, at.top, at.width].map(Math.round).join();
      if (key !== still.current.at) still.current = { at: key, frames: 0 };
      else if (++still.current.frames === 15) engine.backdrop(true);
    }
    const next = subtitleAt(video.current?.ms ?? 0, mode);
    if (JSON.stringify(next) !== JSON.stringify(now)) setNow(next);
  });
  return (
    <>
      {/* outside the panel, which would clip it */}
      {createPortal(<div ref={frame} className="w-film" hidden={state.failed}><div ref={box} /></div>, document.body)}
      {createPortal(
        <div ref={caption} className="w-caption">
          {now && (mode === "source" ? <Line words={now.source} lit={now.said} lang="en" /> : <Line words={now.vi} lit={now.viSaid} lang="vi" />)}
          {now && mode === "both" && <Line words={now.source} lit={now.said} lang="en" />}
        </div>,
        document.body,
      )}
      <div className="w-mat w-cinema">
        <div className="w-switch" role="group" aria-label="Subtitles">
          {MODES.map(([m, label]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>{label}</button>)}
        </div>
        <div className="w-row">
          <button type="button" className="w-btn main" onClick={() => (state.playing ? video.current?.pause() : video.current?.play())}>{state.playing ? "Pause" : "Play"}</button>
          <button type="button" className="w-btn" onClick={() => { video.current?.seek(0); video.current?.play(); }}>Start again</button>
        </div>
        <p>
          {state.failed ? "The video cannot load here, so only the subtitles run. " : ""}
          <Youtube /> by {VIDEO.by}. Demo: the first 10 sentences are translated. Words light up at the time they are spoken, and switching languages needs no new AI request.
        </p>
      </div>
    </>
  );
}

function Desk({ engine }: { engine: Engine }) {
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState<boolean[]>([]);
  const item = MISHEARD[at];
  const pick = picks[at];
  const done = at >= MISHEARD.length;
  const right = picks.filter((p, i) => p === MISHEARD[i].fix).length;
  useEffect(() => {
    if (!item) return engine.library?.setDesk(null);
    const i = item.sentence.indexOf(item.from);
    // punctuation stays with the word before it
    const glued = /^[^\s\p{L}\p{N}]*/u.exec(item.sentence.slice(i + item.from.length))![0];
    engine.library?.setDesk({
      before: item.sentence.slice(0, i),
      word: (pick ? item.to : item.from) + glued,
      after: item.sentence.slice(i + item.from.length + glued.length),
      state: pick === undefined ? "ask" : pick ? "fixed" : "kept",
      note: `Suggestion ${at + 1} of ${MISHEARD.length}`,
    });
  }, [engine, item, pick, at]);
  if (done)
    return (
      <>
        <h2>{right} of {MISHEARD.length} right</h2>
        <p>meSub never changes a caption by itself. The AI only suggests, code checks each name and number against the title, description and transcript, and you decide. Translation starts after that.</p>
        <div className="w-actions"><button type="button" className="w-btn main" onClick={() => { setPicks([]); setAt(0); }}>Try again</button></div>
      </>
    );
  const i = item.sentence.indexOf(item.from);
  return (
    <>
      <h2>Was this misheard?</h2>
      <p className="w-meta">Demo with saved suggestions, {at + 1} of {MISHEARD.length}. Automatic captions often get words wrong.</p>
      <p className="w-line">{item.sentence.slice(0, i)}<mark>{item.from}</mark>{item.sentence.slice(i + item.from.length)}</p>
      <p>The AI suggests <s>{item.from}</s> → <b>{item.to}</b>{item.times ? ` in ${item.times} sentences` : ""}.</p>
      {pick === undefined ? (
        <div className="w-actions">
          <button type="button" className="w-btn main" onClick={() => setPicks([...picks, true])}>Change it</button>
          <button type="button" className="w-btn" onClick={() => setPicks([...picks, false])}>Keep “{item.from}”</button>
        </div>
      ) : (
        <>
          <div className="w-reply" role="status">
            <p><b>{pick === item.fix ? "Right." : item.fix ? "It was misheard." : "It was correct."}</b> {item.why}</p>
            <p className="w-meta">meSub's own choice: {item.sure ? "ticked" : "left for you to decide"}.</p>
          </div>
          <div className="w-actions"><button type="button" className="w-btn main" autoFocus onClick={() => setAt(at + 1)}>{at + 1 < MISHEARD.length ? "Next" : "See the result"}</button></div>
        </>
      )}
    </>
  );
}

function Mic({ engine }: { engine: Engine }) {
  const [at, setAt] = useState(0);
  const [lit, setLit] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const clip = CLIPS[at];
  const words = clip.text.split(" ");
  useFrame(() => {
    const a = audio.current;
    const now = a && !a.paused ? clip.starts.filter((s) => s <= a.currentTime).length : a?.ended ? words.length : lit;
    if (now !== lit) setLit(now);
    engine.library?.setMic(words, now);
  });
  const play = (i: number) => {
    const a = audio.current!;
    if (i !== at) a.src = `${BASE}world/${CLIPS[i].file}`;
    setAt(i);
    setLit(0);
    setFailed(false);
    a.currentTime = 0;
    a.play().catch((e: Error) => e.name !== "AbortError" && setFailed(true));
  };
  return (
    <>
      <h2>Hear the translation</h2>
      <p className="w-meta">Pick a sentence. Each word changes color when the voice reaches it.</p>
      <audio ref={audio} src={`${BASE}world/${CLIPS[0].file}`} preload="auto" onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <div className="w-asks">
        {CLIPS.map((c, i) => <button key={c.file} type="button" aria-pressed={at === i} onClick={() => play(i)}>{c.source}</button>)}
      </div>
      <p className="w-line" lang="vi">{words.map((w, i) => <span key={i} className={i < lit ? "on" : undefined}>{w} </span>)}</p>
      <div className="w-actions"><button type="button" className="w-btn main" onClick={() => play(at)}>{playing ? "Start over" : "Play"}</button></div>
      {failed && <p role="status">The sound cannot play in this browser.</p>}
      <p>
        Recorded with meSub's own voice, VieNeu, which runs inside the browser: no server, and nothing is sent anywhere. A small aligner I wrote finds where each word starts. In my test half of the words were within 10 ms, and 90% within 20 ms.
      </p>
    </>
  );
}

/** The sentence with the word covered, or shown once it has been answered. */
function Covered({ card, open }: { card: WordCard; open: boolean }) {
  const i = card.sentence.indexOf(card.seen);
  return (
    <p className="w-line">
      {card.sentence.slice(0, i)}
      {open ? <mark>{card.seen}</mark> : <span className="w-blank" role="img" aria-label="covered word">{"\u00a0".repeat(card.seen.length + 4)}</span>}
      {card.sentence.slice(i + card.seen.length)}
    </p>
  );
}

function Cards({ engine, picked }: { engine: Engine; picked: { item: string } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { video, state } = useVideo(box, CARDS[0].startMs);
  /** the card being asked is first; a forgotten one goes to the end */
  const [queue, setQueue] = useState(CARDS.map((_, i) => i));
  const [forgot, setForgot] = useState<number[]>([]);
  /** ask: covered. missed: shown, has to be typed once. right: typed correctly. */
  const [phase, setPhase] = useState<"ask" | "missed" | "right">("ask");
  const [tries, setTries] = useState(0);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const at = queue[0];
  const card = CARDS[at] as WordCard | undefined;

  useEffect(() => {
    engine.library?.setCards(
      CARDS.map((c, i): CardFace => {
        const known = !queue.includes(i);
        const open = known || (i === at && phase !== "ask");
        return { state: i === at ? "now" : known ? "known" : forgot.includes(i) ? "forgot" : "new", word: open ? c.word : "", vi: open ? c.vi : "" };
      }),
    );
  }, [engine, queue, forgot, at, phase]);
  const listen = (c = card) => c && video.current?.clip(c.startMs, c.endMs);
  const ask = (next: number[]) => {
    setQueue(next);
    setPhase("ask");
    setTries(0);
    setTyped("");
    setNote("");
    if (next.length) listen(CARDS[next[0]]);
    else video.current?.pause();
    input.current?.focus();
  };
  // a card clicked on the board comes first
  const choose = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    choose.current = (i) => queue.includes(i) && i !== at && ask([i, ...queue.filter((q) => q !== i)]);
  });
  useEffect(() => {
    if (picked) choose.current(Number(picked.item));
  }, [picked]);

  const miss = () => {
    setPhase("missed");
    setTyped("");
    setNote("You will see this one again. Type it once to go on.");
    if (!forgot.includes(at)) setForgot([...forgot, at]);
    input.current?.focus();
  };
  const submit = () => {
    if (!card) return;
    if (phase === "right") return ask(queue.slice(1));
    const result = checkAnswer(card, typed);
    if (phase === "missed") {
      if (result === "right") ask([...queue.slice(1), at]);
      else setNote("Not the same yet. Copy the word from the sentence.");
    } else if (!typed.trim()) setNote("Type the covered part, then press Enter.");
    else if (result === "right") {
      setPhase("right");
      setNote("Right!");
    } else if (result === "near") setNote("Very close. Check the spelling.");
    else if (tries >= 1) miss();
    else {
      setTries(1);
      setNote(`Not this one. It means “${card.vi}”.`);
      listen();
    }
  };
  return (
    <>
      <h2>{card ? "Review 9 words" : `${CARDS.length - forgot.length} of ${CARDS.length} right away`}</h2>
      <p className="w-meta">{card ? `${queue.length} left. Listen to the sentence, then type the covered words.` : `A remembered word comes back after ${GAP_DAYS.slice(0, -1).join(", ")} and then every ${GAP_DAYS[GAP_DAYS.length - 1]} days. A forgotten one comes back in the same round.`}</p>
      <div className="w-clip" hidden={state.failed || !card}><div ref={box} /></div>
      {card ? (
        <>
          <Covered card={card} open={phase !== "ask"} />
          {phase !== "ask" && <p lang="vi"><b>{card.word}</b>{card.ipa && ` ${card.ipa}`} · {card.vi}<br /><span className="w-meta">{card.sentenceVi}</span></p>}
          <form
            className="w-type"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <input ref={input} value={typed} readOnly={phase === "right"} onChange={(e) => setTyped(e.target.value)} aria-label="Covered words" placeholder={phase === "missed" ? "Type it once" : "Type the covered words"} autoComplete="off" autoCapitalize="off" spellCheck={false} />
            <button type="submit" className="w-btn main">{phase === "right" ? "Next" : "Check"}</button>
          </form>
          <p role="status" className="w-note">{note}</p>
          <div className="w-actions">
            {!state.failed && <button type="button" className="w-btn" onClick={() => listen()}>Listen</button>}
            {phase === "ask" && <button type="button" className="w-btn" onClick={miss}>I forgot</button>}
          </div>
          <p className="w-meta">{state.failed ? "The video cannot load here, so there is no sound. " : ""}Demo with words saved from <Youtube ms={card.startMs} />.</p>
        </>
      ) : (
        <div className="w-actions"><button type="button" className="w-btn main" onClick={() => { setForgot([]); ask(CARDS.map((_, i) => i)); }}>Review again</button></div>
      )}
    </>
  );
}

/** The panel for whatever the visitor is using inside the library. */
export function LibraryTool({ tool, engine, picked, onClose }: { tool: LibraryToolId; engine: Engine; picked: { item: string } | null; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  const low = tool === "screen";
  useEffect(() => box.current?.focus(), []);
  const body = { screen: <Cinema engine={engine} />, desk: <Desk engine={engine} />, mic: <Mic engine={engine} />, cards: <Cards engine={engine} picked={picked} /> }[tool];
  return (
    <aside ref={box} className={low ? "w-panel at-mesub w-bottom" : "w-panel at-mesub"} role="dialog" aria-label={low ? "Subtitles" : undefined} tabIndex={-1}>
      <button type="button" className="w-close" onClick={onClose} aria-label="Stop and keep walking">✕</button>
      {body}
    </aside>
  );
}
