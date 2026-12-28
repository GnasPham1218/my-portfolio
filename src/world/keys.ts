export type Dir = "up" | "down" | "left" | "right";

const CODES: Record<string, Dir> = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
};
const LETTERS: Record<string, Dir> = { w: "up", s: "down", a: "left", d: "right" };

// What each Telex key adds to a letter: w → ư ơ ă, s → á, a → â, d → đ
const MARKS: [string, Dir][] = [["\u031b", "up"], ["\u0306", "up"], ["\u0301", "down"], ["\u0302", "left"], ["đ", "right"]];
const marksIn = (text: string) => {
  const t = text.normalize("NFD").toLowerCase();
  return MARKS.filter(([m]) => t.includes(m));
};
const baseOf = (ch: string) => ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace("đ", "d");

export interface KeyEvents {
  onDir: () => void;
  onJump: () => void;
  onAction: () => void;
}

/**
 * Keyboard control that also works while a Vietnamese typing tool (Unikey, EVKey…) is on.
 * Those tools swallow the real key press and send Backspace plus a new letter ("w" becomes "ư", "a" + "s" becomes "á"),
 * and those letters arrive without a key code. We work out which key was pressed from the letters.
 */
export function createKeys(active: () => boolean, events: KeyEvents) {
  const held: Record<Dir, boolean> = { up: false, down: false, left: false, right: false };
  /** directions guessed from replaced letters: they end on key up, or when the key stops repeating */
  const guessed: Partial<Record<Dir, { until: number; seen: number }>> = {};
  let run = false;
  let space = false;
  let burst = "";
  /** real keys let go while the letters of a burst were still coming in */
  let released: Dir[] = [];
  let word: string[] = [];
  let timer = 0;

  const now = () => performance.now();
  const typed = () => {
    timer = 0;
    const text = burst;
    burst = "";
    const up = released;
    released = [];
    const marks = marksIn(text);
    const added = marks.filter(([m]) => !word.includes(m));
    word = marks.map(([m]) => m);
    const last = baseOf(text.slice(-1));
    const dir = added.length ? added[added.length - 1][1] : LETTERS[last];
    if (!dir) {
      if (last === "e") events.onAction();
      return;
    }
    const old = guessed[dir];
    // the first repeat of a held key comes late, the next ones come quickly
    const repeating = old && now() - old.seen < 900;
    guessed[dir] = { until: now() + (up.includes(dir) ? 90 : repeating ? 260 : 700), seen: now() };
    events.onDir();
  };

  const clear = () => {
    for (const d of Object.keys(held) as Dir[]) held[d] = false;
    for (const d of Object.keys(guessed) as Dir[]) delete guessed[d];
    run = false;
    space = false;
    word = [];
  };

  const onKey = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    if (el?.closest?.("input,textarea")) return;
    const down = e.type === "keydown";
    const dir = CODES[e.code];
    if (!down) {
      if (dir) {
        held[dir] = false;
        delete guessed[dir];
        if (timer) released.push(dir);
      }
      if (e.code.startsWith("Shift")) run = false;
      if (e.code === "Space") space = false;
      return;
    }
    if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (dir) {
      held[dir] = true;
      events.onDir();
      e.preventDefault();
    } else if (e.code.startsWith("Shift")) run = true;
    else if (e.code === "Space") {
      word = [];
      if (el?.closest?.("button,a")) return;
      space = true;
      if (!e.repeat) events.onJump();
      e.preventDefault();
    } else if (e.code === "KeyE" || e.code === "Enter") {
      if (!e.repeat && !el?.closest?.("button,a")) events.onAction();
    } else if ((e.code === "" || e.code === "Unidentified") && [...e.key].length === 1) {
      // a letter sent by the typing tool: wait for the whole burst, then see what was pressed
      burst += e.key;
      if (!timer) timer = window.setTimeout(typed, 12);
    }
  };

  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", clear);
  return {
    clear,
    get run() {
      return run;
    },
    get space() {
      return space;
    },
    is(d: Dir) {
      if (held[d]) return 1;
      const g = guessed[d];
      if (g && g.until > now()) return 1;
      return 0;
    },
    dispose() {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", clear);
    },
  };
}
