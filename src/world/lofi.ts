// A short lofi loop played by the browser itself, so there is no audio file and no license to follow.
const BEAT = 60 / 74;
const BAR = BEAT * 4;
/** Fmaj9, Em7, Dm9, Cmaj7 as MIDI notes, the bass first */
const CHORDS = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 53, 57, 60, 64], [36, 52, 55, 59, 64]];
/** a slow melody over two rounds: [beat, note] in each bar */
const TUNE: [number, number][][] = [[[1.5, 76], [3, 72]], [[0, 74], [2.5, 71]], [[1, 72], [2.5, 69]], [[0.5, 71]], [[0, 79], [1.5, 76], [3, 74]], [[1, 71], [3, 74]], [[0.5, 77], [2, 76]], [[0, 72]]];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Starts the music and returns the function that stops it. */
export function playLofi() {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2);
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 1900;
  soft.connect(out).connect(ctx.destination);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const [a, b] = [noise.getChannelData(0), hiss.getChannelData(0)];
  for (let i = 0; i < a.length; i++) {
    a[i] = Math.random() * 2 - 1;
    // the record: a quiet hiss with a few clicks
    b[i] = a[i] * 0.012 + (Math.random() < 0.00012 ? (Math.random() - 0.5) * 0.7 : 0);
  }
  const record = ctx.createBufferSource();
  record.buffer = hiss;
  record.loop = true;
  record.connect(out);
  record.start();

  const tone = (type: OscillatorType, note: number, at: number, long: number, loud: number, attack = 0.02) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(note);
    o.detune.value = (Math.random() - 0.5) * 10; // an old tape is never quite in tune
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(loud, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, at + long);
    o.connect(g).connect(soft);
    o.start(at);
    o.stop(at + long);
  };
  const hit = (at: number, from: number, long: number, loud: number) => {
    const n = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    n.buffer = noise;
    f.type = "bandpass";
    f.frequency.value = from;
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + long);
    n.connect(f).connect(g).connect(out);
    n.start(at, Math.random() * 3, long);
  };
  const kick = (at: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(120, at);
    o.frequency.exponentialRampToValueAtTime(42, at + 0.12);
    g.gain.setValueAtTime(0.75, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + 0.32);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.34);
  };

  let bar = 0;
  let next = ctx.currentTime + 0.15;
  const plan = () => {
    // a tab in the background only wakes up once a second, so plan well ahead
    while (next < ctx.currentTime + 2.5) {
      const [bass, ...chord] = CHORDS[bar % 4];
      tone("sine", bass, next, BEAT * 1.8, 0.42);
      tone("sine", bass + 12, next + BEAT * 2.5, BEAT * 1.2, 0.26);
      chord.forEach((n, i) => {
        tone("triangle", n, next + i * 0.025, BAR * 0.95, 0.095);
        tone("triangle", n, next + BEAT * 2.5 + i * 0.02, BEAT * 1.4, 0.05);
      });
      for (const [beat, n] of TUNE[bar % 8]) tone("sine", n, next + beat * BEAT, BEAT * 1.7, 0.12, 0.03);
      for (const beat of [0, 2.5]) kick(next + beat * BEAT);
      for (const beat of [1, 3]) hit(next + beat * BEAT, 1700, 0.17, 0.32);
      // the off-beats come a little late
      for (let i = 0; i < 8; i++) hit(next + (i / 2 + (i % 2 ? 0.08 : 0)) * BEAT, 8500, 0.05, i % 2 ? 0.07 : 0.12);
      next += BAR;
      bar++;
    }
  };
  plan();
  const timer = window.setInterval(plan, 500);
  return () => {
    window.clearInterval(timer);
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    window.setTimeout(() => void ctx.close(), 400);
  };
}
