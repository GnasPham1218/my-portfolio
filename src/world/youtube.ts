// The part of the YouTube IFrame Player API that is used here.
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  /** not in YouTube's documentation, so it can disappear */
  setOption?(module: string, option: string, value: object): void;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player?: new (el: HTMLElement, options: object) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<void> | undefined;
/** Loaded only when the visitor sits down to watch, so the town itself never contacts YouTube. */
const loadApi = () =>
  (api ??= new Promise<void>((resolve, reject) => {
    const fail = () => {
      api = undefined;
      reject(new Error("youtube"));
    };
    const late = window.setTimeout(fail, 8000);
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(late);
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = fail;
    document.head.append(script);
  }));

export interface VideoState {
  playing: boolean;
  /** the video cannot be shown; the time then runs without a picture */
  failed: boolean;
}

/** A YouTube player inside `box`. When YouTube cannot be reached, the clock keeps working so the subtitles still run. */
export class Video {
  private player: YTPlayer | null = null;
  private ready = false;
  private gone = false;
  private state: VideoState = { playing: false, failed: false };
  private wantsPlay = false;
  /** the clock without a player: position, and when it started running */
  private at: number;
  private since: number | null = null;
  private stopAt: number | null = null;
  private timer = 0;
  private onState: (s: VideoState) => void;

  constructor(box: HTMLElement, id: string, startMs: number, onState: (s: VideoState) => void) {
    this.at = startMs;
    this.onState = onState;
    const place = document.createElement("div");
    box.replaceChildren(place);
    this.timer = window.setInterval(() => {
      if (this.stopAt !== null && this.ms >= this.stopAt) this.pause();
    }, 60);
    loadApi().then(
      () => {
        if (this.gone) return;
        this.player = new window.YT!.Player!(place, {
          host: "https://www.youtube-nocookie.com",
          videoId: id,
          width: "100%",
          height: "100%",
          playerVars: { rel: 0, playsinline: 1, start: Math.floor(startMs / 1000), origin: location.origin },
          events: {
            onReady: () => {
              if (this.gone) return;
              this.ready = true;
              this.player!.seekTo(this.at / 1000, true);
              if (this.wantsPlay) this.player!.playVideo();
              else this.player!.pauseVideo();
            },
            onStateChange: (e: { data: number }) => {
              if (this.gone) return;
              // YouTube's own captions would show the hidden words
              if (e.data === 1) this.player!.setOption?.("captions", "track", {});
              this.set({ playing: e.data === 1 || e.data === 3 });
            },
            onError: () => this.fail(),
          },
        });
      },
      () => this.fail(),
    );
  }

  private set(change: Partial<VideoState>) {
    this.state = { ...this.state, ...change };
    if (!this.gone) this.onState(this.state);
  }

  private fail() {
    if (this.gone) return;
    this.ready = false;
    this.player?.destroy();
    this.player = null;
    if (this.wantsPlay) this.since = performance.now();
    this.set({ failed: true, playing: this.wantsPlay });
  }

  get ms(): number {
    if (this.ready) return this.player!.getCurrentTime() * 1000;
    return this.since === null ? this.at : this.at + performance.now() - this.since;
  }

  play() {
    this.wantsPlay = true;
    if (this.ready) this.player!.playVideo();
    else if (this.state.failed && this.since === null) {
      this.since = performance.now();
      this.set({ playing: true });
    }
  }

  pause() {
    this.wantsPlay = false;
    this.stopAt = null;
    if (this.ready) this.player!.pauseVideo();
    else {
      this.at = this.ms;
      this.since = null;
      this.set({ playing: false });
    }
  }

  seek(ms: number) {
    this.stopAt = null;
    this.at = ms;
    if (this.since !== null) this.since = performance.now();
    if (this.ready) this.player!.seekTo(ms / 1000, true);
  }

  /** Play one sentence and stop. */
  clip(from: number, to: number) {
    this.seek(from);
    this.play();
    // the player still reports the old time for a moment after a jump
    window.setTimeout(() => {
      if (!this.gone && this.wantsPlay) this.stopAt = to + 150;
    }, 400);
  }

  destroy() {
    this.gone = true;
    window.clearInterval(this.timer);
    this.player?.destroy();
  }
}
