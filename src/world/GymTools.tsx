import { useEffect, useRef, useState } from "react";
import { ARCH, EXT_NODES, MAIN_NODES, type NodeId } from "../data";
import type { Engine } from "./engine";
import { ANSWERS, FOODS, totals, type Plate } from "./gymData";
import type { UseId } from "./room";
import { RULES, type Exercise } from "./workout";

export type Tool = Exclude<UseId, "screen" | "desk" | "mic" | "cards">;

function Mat({ engine, workout, onReset }: { engine: Engine; workout: { reps: number; last: string }; onReset: () => void }) {
  const [kind, setKind] = useState<Exercise>("squat");
  const rule = RULES[kind];
  const press = (on: boolean) => () => engine.press(on);
  return (
    <div className="w-mat">
      <div className="w-switch" role="group" aria-label="Exercise">
        {(Object.keys(RULES) as Exercise[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={(e) => {
              setKind(k);
              engine.exercise(k);
              onReset();
              e.currentTarget.blur(); // so Space moves the dog, not this button
            }}
          >
            {RULES[k].label}
          </button>
        ))}
      </div>
      <button type="button" className="w-btn main w-hold" tabIndex={-1} onPointerDown={press(true)} onPointerUp={press(false)} onPointerLeave={press(false)} onPointerCancel={press(false)}>
        <span className="w-desktop">Hold <kbd>Space</kbd> to go down</span>
        <span className="w-touch">Hold to go down</span>
      </button>
      <p className="w-count" aria-live="polite">
        <b>{workout.reps}</b> {workout.reps === 1 ? "rep" : "reps"}
        {workout.last && ` · ${workout.last}`}
      </p>
      <p>
        A rep counts when the {rule.joint} goes below {rule.bottom}° and back above {rule.top}°, the same rule as in MAIFit. Let go too early and see what happens.
      </p>
    </div>
  );
}

function Chat({ engine }: { engine: Engine }) {
  const [asked, setAsked] = useState<number | null>(null);
  const [shown, setShown] = useState(-1); // letters of the answer on screen; -1 = thinking
  const timer = useRef(0);
  const answer = asked === null ? null : ANSWERS[asked];

  useEffect(() => {
    if (asked === null) return;
    const text = ANSWERS[asked].reply;
    engine.setMood("think");
    let n = 0;
    timer.current = window.setTimeout(function type() {
      if (n === 0) engine.setMood("talk");
      n = Math.min(text.length, n + 2);
      setShown(n);
      if (n < text.length) timer.current = window.setTimeout(type, 22);
      else engine.setMood("happy");
    }, 900);
    return () => window.clearTimeout(timer.current);
  }, [asked, engine]);

  const done = answer && shown >= answer.reply.length;
  return (
    <>
      <h2>Ask MBotFit</h2>
      <p className="w-meta">Demo with saved answers. The live server is off for now.</p>
      <div className="w-asks">
        {ANSWERS.map((a, i) => (
          <button
            key={a.ask}
            type="button"
            aria-pressed={asked === i}
            onClick={() => {
              setShown(-1);
              setAsked(i);
            }}
          >
            {a.ask}
          </button>
        ))}
      </div>
      {answer && (
        <div className="w-reply" aria-live="polite" aria-busy={!done}>
          {shown < 0 ? (
            <p className="w-meta">Searching the sources…</p>
          ) : (
            <p>{answer.reply.slice(0, shown)}</p>
          )}
          {done && answer.card && (
            <table>
              <tbody>
                {answer.card.rows.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}
                <tr className="sum"><td>Total</td><td>{answer.card.total}</td></tr>
              </tbody>
            </table>
          )}
          {done && answer.sources.length > 0 && (
            <ul className="w-sources">
              {answer.sources.map((s) => <li key={s.href}><a href={s.href} target="_blank" rel="noopener noreferrer">{s.text}</a></li>)}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

function Scale({ engine }: { engine: Engine }) {
  const [plate, setPlate] = useState<Plate>({});
  const change = (next: Plate) => {
    setPlate(next);
    engine.setPlate(next);
  };
  const sum = totals(plate);
  return (
    <>
      <h2>Weigh your food</h2>
      <p className="w-meta">In MAIFit the AI only names the food and guesses the grams. You correct the grams, and code does the math.</p>
      <ul className="w-foods">
        {FOODS.map((f) => {
          const g = plate[f.id] ?? 0;
          return (
            <li key={f.id} className={g ? "on" : undefined}>
              <span>
                <b>{f.name}</b>
                <small>{f.kcal} kcal per 100 g · <a href={`https://fdc.nal.usda.gov/food-details/${f.fdc}/nutrients`} target="_blank" rel="noopener noreferrer">USDA {f.fdc}</a></small>
              </span>
              {g ? (
                <span className="w-step">
                  <button type="button" aria-label={`Less ${f.name}`} onClick={() => change({ ...plate, [f.id]: Math.max(0, g - f.step) })}>−</button>
                  <output>{g} g</output>
                  <button type="button" aria-label={`More ${f.name}`} onClick={() => change({ ...plate, [f.id]: Math.min(500, g + f.step) })}>+</button>
                </span>
              ) : (
                <button type="button" className="w-btn" aria-label={`Put ${f.name} on the scale`} onClick={() => change({ ...plate, [f.id]: f.portion })}>Add</button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="w-stats w-sum" aria-live="polite">
        <div><b>{Math.round(sum.kcal)}</b><span>kcal in {sum.grams} g</span></div>
        <div><b>{sum.protein.toFixed(1)} g</b><span>protein</span></div>
        <div><b>{sum.carb.toFixed(1)} g</b><span>carbs</span></div>
        <div><b>{sum.fat.toFixed(1)} g</b><span>fat</span></div>
      </div>
      {sum.grams > 0 && <button type="button" className="w-btn" onClick={() => change({})}>Clear the scale</button>}
    </>
  );
}

function Wall({ node, onNode }: { node: NodeId; onNode: (id: NodeId) => void }) {
  return (
    <>
      <h2>How MAIFit is built</h2>
      <p className="w-meta">Pick a part here or click it on the wall.</p>
      <div className="w-nodes">
        {[...MAIN_NODES, ...EXT_NODES].map((id) => (
          <button key={id} type="button" aria-pressed={node === id} onClick={() => onNode(id)}>{ARCH[id].name}</button>
        ))}
      </div>
      <div className="w-reply" aria-live="polite">
        <p><b>{ARCH[node].name}</b> · {ARCH[node].sub}</p>
        <p>{ARCH[node].why}</p>
      </div>
    </>
  );
}

/** The panel for whatever the visitor is using inside the gym. */
export function GymTool(props: { tool: Tool; engine: Engine; workout: { reps: number; last: string }; node: NodeId; onNode: (id: NodeId) => void; onReset: () => void; onClose: () => void }) {
  const { tool, engine } = props;
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (tool !== "mat") box.current?.focus();
  }, [tool]);
  return (
    <aside ref={box} className={tool === "mat" ? "w-panel at-maifit w-bottom" : "w-panel at-maifit"} role="dialog" aria-label={tool === "mat" ? "Workout" : undefined} tabIndex={-1}>
      <button type="button" className="w-close" onClick={props.onClose} aria-label="Stop and keep walking">✕</button>
      {tool === "mat" && <Mat engine={engine} workout={props.workout} onReset={props.onReset} />}
      {tool === "bot" && <Chat engine={engine} />}
      {tool === "food" && <Scale engine={engine} />}
      {tool === "wall" && <Wall node={props.node} onNode={props.onNode} />}
    </aside>
  );
}
