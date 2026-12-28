// Real material from meSub: its sample video, saved words, study cards, test cases and voice clips.

/** One sentence of the video: when each word is said (ms), and the Vietnamese translation. */
export interface SubLine {
  words: { ms: number; text: string }[];
  startMs: number;
  endMs: number;
  text: string;
  vi: string;
}

export const VIDEO = { id: "R5-s6O8qyvE", title: "NASA's Mesmerizing View of Earth's Underwater Highways", by: "NASA Goddard" };

/** `@number` is the time (ms) at which the next word starts, from YouTube's automatic captions; the last one is the end. */
function read(timed: string, vi: string): SubLine {
  const times: [chars: number, ms: number][] = [];
  const words: { at: number; text: string }[] = [];
  let chars = 0;
  for (const piece of timed.split(" ")) {
    if (piece.startsWith("@")) times.push([chars, Number(piece.slice(1))]);
    else {
      words.push({ at: chars, text: piece });
      chars += piece.length + 1;
    }
  }
  return {
    // a word without its own time gets one from its place between the two nearest times
    words: words.map(({ at, text }) => {
      const next = times.findIndex(([c]) => c > at);
      const [c0, t0] = times[next - 1];
      const [c1, t1] = times[next];
      return { ms: Math.round(t0 + ((t1 - t0) * (at - c0)) / (c1 - c0)), text };
    }),
    startMs: times[0][1],
    endMs: times[times.length - 1][1],
    text: words.map((w) => w.text).join(" "),
    vi,
  };
}

/** The first ten sentences, for the big screen. */
export const LINES: SubLine[] = [
  read("@2080 The @2360 oceans, @3360 they are @3879 always @4279 on the @5120 move. @5700", "Đại dương luôn luôn chuyển động."),
  read(
    "@6120 Together, @6520 the @6640 ocean basins @7439 are like a @8000 big @8400 interconnected @9200 highway @9800 that transports @10519 nutrients, @11400 carbon @11880 and @12080 heat @12599 around the @13719 world. @14300",
    "Các bồn đại dương hợp lại như một mạng đường cao tốc khổng lồ, chở dưỡng chất, carbon và nhiệt đi khắp thế giới.",
  ),
  read(
    "@14719 This mesmerizing @15719 data @16119 visualization of @16880 ocean @17240 currents @18000 was @18240 created @18640 using a @19119 model @19600 called @20080 Estimating the @20920 Circulation @21519 and @21720 Climate of the @22320 Ocean, @22760 or @22960 ECCO, @23279 for @23720 short. @24250",
    "Hình ảnh hải lưu tuyệt đẹp này được dựng từ ECCO, mô hình ước tính hoàn lưu và khí hậu của đại dương.",
  ),
  read(
    "@24720 It's @24920 built @25199 using @25519 real @25800 world @26160 data @26480 from @26760 satellites, @27359 buoys @28199 and all @28519 kinds of @28840 other @29000 measurements. @29900",
    "Mô hình dựa trên dữ liệu thật từ vệ tinh, phao và nhiều phép đo khác.",
  ),
  read("@31119 All of this @31599 movement @32079 starts @32680 with @33879 physics. @34500", "Mọi chuyển động này bắt đầu từ vật lý."),
  read(
    "@34879 Because the @35320 Earth is @35760 spinning, @36719 the @36840 water @37040 feels @37399 something @37719 called @38280 the @38480 Coriolis @39320 effect. @39900",
    "Vì Trái Đất quay, nước chịu tác động của một thứ gọi là hiệu ứng Coriolis.",
  ),
  read(
    "@40320 This @40559 pushes @40960 some of the @41600 strongest @41960 currents, @42360 like the @42680 Gulf @42960 Stream @43399 and the @43640 East @43879 Australian @44480 Current, @45280 against the @45840 east @46360 side of the @48440 continents. @49200",
    "Nó đẩy những dòng chảy mạnh nhất, như Gulf Stream và hải lưu Đông Úc, về phía bờ đông của các lục địa.",
  ),
  read(
    "@49440 Because @49800 these @50000 currents @50399 wind @50640 up on the @51320 west @51640 side of the @52000 ocean @52320 basins @52760 they @52879 sit in, @54000 scientists @54480 call @54760 them @55359 western @55879 boundary @57680 currents. @58350",
    "Vì những dòng này nằm ở phía tây của bồn đại dương, các nhà khoa học gọi chúng là dòng biên phía tây.",
  ),
  read(
    "@58680 In this @59160 visualization, @60559 the @60680 currents @61160 closer @61480 to the @61800 surface @62239 are @62519 white @63239 and the @63440 deeper @63760 currents are @64280 blue, @65239 almost @65560 like you're @65880 seeing @66320 those @66640 deep @66960 currents @67680 through the @68240 top @68439 layer of @68920 water. @69400",
    "Trong hình, dòng gần mặt nước có màu trắng, dòng sâu hơn có màu xanh, như thể bạn nhìn xuyên qua lớp nước phía trên.",
  ),
  read(
    "@69600 But @70119 what's @70479 causing @70880 all @71040 this @71360 motion @72360 and what @72680 makes @73080 some @73400 water @73759 rise @74360 and @74520 some @74799 water @75159 sink? @75800",
    "Nhưng điều gì gây ra chuyển động này, và vì sao có chỗ nước dâng lên, có chỗ chìm xuống?",
  ),
];

/** Subtitles run slightly ahead of the voice, so there is time to read them. */
const LEAD = 150;
/** in a pause longer than this the old sentence goes away */
const PAUSE = 3000;

export type Mode = "both" | "vi" | "source";
/** the longest text that fits on one line, as in meSub: the smaller original may be longer */
const MAX_VI = 56;
const MAX_SOURCE = 70;

/** Splits a sentence into `count` lines of about the same length, best after a comma or a full stop. Returns the word counts. */
function split(words: string[], count: number): number[] {
  const ends: number[] = [];
  const total = words.join(" ").length;
  let from = 0;
  for (let k = 1; k < count; k++) {
    let best = from;
    let cost = Infinity;
    for (let i = from; i < words.length - (count - k); i++) {
      const passed = words.slice(0, i + 1).join(" ").length;
      const c = Math.abs(passed - (total * k) / count) - (/[.!?;:]$/.test(words[i]) ? 12 : /,$/.test(words[i]) ? 9 : 0);
      if (c < cost) [best, cost] = [i, c];
    }
    ends.push(best + 1);
    from = best + 1;
  }
  return [...ends, words.length];
}

export interface Now {
  source: string[];
  vi: string[];
  /** how many words of the original have been said */
  said: number;
  /** how many words of the translation are lit: it follows the pace of the speaker */
  viSaid: number;
}

/** The subtitle at one moment of the video; a long sentence is shown in parts. */
export function subtitleAt(ms: number, mode: Mode): Now | null {
  const at = ms + LEAD;
  const i = LINES.filter((l) => l.startMs <= at).length - 1;
  const line = LINES[i];
  if (!line || (ms > line.endMs && (LINES[i + 1]?.startMs ?? Infinity) - line.endMs > PAUSE)) return null;
  const vi = line.vi.split(" ");
  const count = Math.max(mode === "source" ? 1 : Math.ceil(line.vi.length / MAX_VI), mode === "vi" ? 1 : Math.ceil(line.text.length / MAX_SOURCE));
  const ends = split(line.words.map((w) => w.text), count);
  const viEnds = split(vi, count);
  const all = line.words.filter((w) => w.ms <= at).length;
  const k = ends.findIndex((e) => all <= e);
  const from = ends[k - 1] ?? 0;
  const words = line.words.slice(from, ends[k]);
  const shown = vi.slice(viEnds[k - 1] ?? 0, viEnds[k]);
  // the two languages have different words, so the translation goes by the share of letters said
  const letters = (list: { text: string }[]) => list.reduce((n, w) => n + w.text.length + 1, 0);
  const share = letters(words.slice(0, all - from)) / letters(words);
  let passed = 0;
  const viTotal = shown.join(" ").length + 1;
  const viSaid = shown.filter((w) => {
    const lit = passed / viTotal < share;
    passed += w.length + 1;
    return lit;
  }).length;
  return { source: words.map((w) => w.text), vi: shown, said: all - from, viSaid };
}

// ─── Misheard words ──────────────────────────────────────────────────────────
export interface Mishearing {
  sentence: string;
  from: string;
  to: string;
  /** in how many sentences it was heard wrong */
  times?: number;
  /** meSub ticks the box itself when something in the video supports the change */
  sure: boolean;
  fix: boolean;
  why: string;
}

/** The first two come from meSub's sample video, the others from the tests of its rules for names. */
export const MISHEARD: Mishearing[] = [
  {
    sentence: "If one pocket gets lost, your computer simply asks for it again.",
    from: "pocket",
    to: "packet",
    times: 6,
    sure: true,
    fix: true,
    why: "The video is about how a web page travels, so “packet” fits. The word is wrong in 6 sentences, but meSub asks only once.",
  },
  {
    sentence: "You do not need Fable 5.2 here.",
    from: "Fable",
    to: "Claude",
    sure: false,
    fix: false,
    why: "Fable is a real name. The AI had not heard of it and swapped in one it knew. Nothing in the video supports that, so meSub leaves the box unticked.",
  },
  {
    sentence: "The rooter does not know what is inside, it only looks at the address.",
    from: "rooter",
    to: "router",
    times: 6,
    sure: true,
    fix: true,
    why: "The device that reads the address is a router. This is an ordinary word, not a name, so meSub ticks it for you.",
  },
  {
    sentence: "Quen 3 coder is good.",
    from: "Quen",
    to: "Qwen",
    sure: true,
    fix: true,
    why: "The channel's own description says “I use Qwen models”. The new spelling has evidence and sounds the same.",
  },
  {
    sentence: "We use cube control.",
    from: "cube control",
    to: "kubectl",
    sure: false,
    fix: true,
    why: "It is kubectl, but nothing in the title, description or captions says so. meSub leaves the box unticked, because only a person can tell.",
  },
];

// ─── Reading aloud ───────────────────────────────────────────────────────────
export interface Clip {
  file: string;
  text: string;
  source: string;
  /** when each word starts, in seconds */
  starts: number[];
}

/** Made with meSub's own voice engine (VieNeu, voice "Hải Đăng"); its aligner found when each word starts. */
export const CLIPS: Clip[] = [
  {
    file: "voice-winter.mp3",
    text: "Không có nó, mùa đông châu Âu sẽ lạnh hơn nhiều và hạn hán ở châu Phi sẽ nặng hơn.",
    source: "Without it, winters in Europe would be much colder, and droughts in Africa more severe.",
    starts: [0.06, 0.21, 0.32, 0.67, 0.83, 0.98, 1.16, 1.37, 1.55, 1.73, 1.91, 2.18, 2.28, 2.5, 2.68, 2.87, 3.03, 3.27, 3.41, 3.59],
  },
  {
    file: "voice-salt.mp3",
    text: "Nước càng mặn và càng lạnh thì càng nặng.",
    source: "The saltier and colder water is, the heavier it gets.",
    starts: [0.04, 0.33, 0.54, 0.72, 0.84, 1.06, 1.25, 1.39, 1.53],
  },
  {
    file: "voice-ocean.mp3",
    text: "Đại dương luôn luôn chuyển động.",
    source: "The oceans, they are always on the move.",
    starts: [0.07, 0.26, 0.58, 0.73, 0.88, 1.08],
  },
];

// ─── Saved words ─────────────────────────────────────────────────────────────
export interface WordCard {
  /** as written in the sentence */
  seen: string;
  /** dictionary form */
  word: string;
  ipa?: string;
  vi: string;
  sentence: string;
  sentenceVi: string;
  startMs: number;
  endMs: number;
}

const card = (seen: string, word: string, vi: string, line: SubLine, ipa?: string): WordCard => ({
  seen, word, vi, ipa, sentence: line.text, sentenceVi: line.vi, startMs: line.startMs, endMs: line.endMs,
});
const said = (startMs: number, endMs: number, text: string, vi: string): SubLine => ({ words: [], startMs, endMs, text, vi });

export const CARDS: WordCard[] = [
  card("on the move", "on the move", "luôn di chuyển, không đứng yên", LINES[0]),
  card("mesmerizing", "mesmerizing", "đẹp mê hoặc", LINES[2], "/ˈmezməraɪzɪŋ/"),
  card("for short", "for short", "gọi tắt là", LINES[2]),
  card("wind up", "wind up", "rốt cuộc nằm ở, kết thúc ở", LINES[7]),
  card(
    "spinning off", "spin off", "tách ra trong lúc xoay",
    said(89960, 98650, "After it reaches Japan, it turns east and heads across the Pacific Ocean, spinning off huge eddies where it turns right.", "Tới Nhật Bản, nó rẽ sang đông, băng qua Thái Bình Dương và tạo ra những xoáy nước khổng lồ ở chỗ rẽ."),
    "/spɪn ɒf/",
  ),
  card(
    "pinches off", "pinch off", "thắt lại rồi đứt rời ra",
    said(151879, 162400, "There, the current makes a sharp turn to the east, but sometimes it pinches off giant eddies called the Agulhas rings, which drift west into the Atlantic.", "Tại đó dòng chảy ngoặt gấp sang đông, nhưng đôi khi tách ra những xoáy khổng lồ gọi là vòng Agulhas, trôi về phía tây vào Đại Tây Dương."),
    "/pɪntʃ ɒf/",
  ),
  card(
    "plays a big role in", "play a big role in", "có ảnh hưởng lớn đến",
    said(182920, 187900, "It plays a big role in the climates of North America, Europe and Africa.", "Nó ảnh hưởng lớn đến khí hậu Bắc Mỹ, châu Âu và châu Phi."),
  ),
  card(
    "By the time", "by the time", "tới lúc",
    said(222720, 234200, "By the time this water has wandered across the Atlantic and wrapped around Europe, Iceland and Greenland, it's gotten so cold that it sinks deep into the North Atlantic Ocean.", "Sau khi băng qua Đại Tây Dương và vòng quanh châu Âu, Iceland và Greenland, nước lạnh tới mức chìm sâu xuống Bắc Đại Tây Dương."),
  ),
  card(
    "start the trip all over again", "start all over again", "bắt đầu lại từ đầu",
    said(305080, 310350, "There it will warm up in the Sun and get ready to start the trip all over again.", "Ở đó nó được Mặt Trời sưởi ấm và sẵn sàng bắt đầu lại hành trình từ đầu."),
  ),
];

/** days until a word comes back, after each time it is remembered */
export const GAP_DAYS = [1, 3, 7, 16, 35, 90];
/** a typed answer this close to the word is a typo, not a forgotten word */
const NEAR = 0.25;

const letters = (text: string) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}+#%$]/gu, "");

/** 0: the same letters, 1: nothing in common. */
function difference(a: string, b: string): number {
  const x = [...letters(a)];
  const y = [...letters(b)];
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  x.forEach((ch, i) => {
    const next = [i + 1];
    y.forEach((other, j) => next.push(Math.min(row[j] + (ch === other ? 0 : 1), row[j + 1] + 1, next[j] + 1)));
    row = next;
  });
  return row[y.length] / Math.max(x.length, y.length, 1);
}

/** The same check as meSub: capitals, spaces and punctuation do not matter, and the dictionary form counts too. */
export function checkAnswer(c: WordCard, typed: string): "right" | "near" | "wrong" {
  const best = Math.min(difference(c.seen, typed), difference(c.word, typed));
  return best === 0 ? "right" : best <= NEAR ? "near" : "wrong";
}
