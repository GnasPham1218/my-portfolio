/** The rep rules of MAIFit (docs/modules/workout.md), driven by a button instead of a camera. */
export type Exercise = "squat" | "pushup";

export const RULES: Record<Exercise, { label: string; joint: string; bottom: number; top: number; start: number; lowest: number }> = {
  squat: { label: "Squat", joint: "knee", bottom: 100, top: 150, start: 172, lowest: 70 },
  pushup: { label: "Push-up", joint: "elbow", bottom: 120, top: 150, start: 170, lowest: 74 },
};
/** a half rep has to pass a line by this much to be reported */
const MARGIN = 20;

export interface RepLog {
  n: number;
  ok: boolean;
  text: string;
}

export class Workout {
  k = 0;
  reps = 0;
  log: RepLog[] = [];
  private down = false;
  private lowest = 180;
  private highest = 0;
  private tries = 0;
  readonly kind: Exercise;

  constructor(kind: Exercise) {
    this.kind = kind;
  }

  get angle() {
    const r = RULES[this.kind];
    return r.start + (r.lowest - r.start) * this.k;
  }

  /** Returns true when something was added to the log. */
  step(dt: number, pressed: boolean) {
    this.k = Math.min(1, Math.max(0, this.k + (pressed ? dt / 0.62 : -dt / 0.55)));
    const r = RULES[this.kind];
    const a = this.angle;
    const before = this.log.length + this.tries;
    if (!this.down) {
      this.lowest = Math.min(this.lowest, a);
      if (a < r.bottom) {
        this.down = true;
        this.highest = a;
      } else if (a > r.top) {
        if (this.lowest < r.top - MARGIN) this.add(false, `Too shallow: ${Math.round(this.lowest)}°`);
        this.lowest = 180;
      }
    } else {
      if (a > r.top) {
        this.down = false;
        this.reps++;
        this.add(true, `Counted: ${Math.round(this.lowest)}°`);
        this.lowest = 180;
      } else {
        this.lowest = Math.min(this.lowest, a);
        if (a > this.highest) this.highest = a;
        else if (this.highest > r.bottom + MARGIN && a < r.bottom) {
          this.add(false, `Not all the way up: ${Math.round(this.highest)}°`);
          this.highest = a;
        }
      }
    }
    return this.log.length + this.tries !== before;
  }

  private add(ok: boolean, text: string) {
    this.tries++;
    this.log = [{ n: this.tries, ok, text }, ...this.log].slice(0, 5);
  }
}
