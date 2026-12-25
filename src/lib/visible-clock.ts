/** Counts the time a screen is really in front of the person: it stops while
 *  the app is in the background or the phone is locked. */
export class VisibleClock {
  private counted = 0;
  private since: number | null = null;

  /** Starts counting; returns how to stop. */
  start(): () => void {
    const sync = () => {
      if (document.hidden) this.pause();
      else this.since ??= Date.now();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      this.pause();
    };
  }

  /** Milliseconds since the last lap, and starts the next one. */
  lap(): number {
    const running = this.since !== null;
    this.pause();
    const lap = this.counted;
    this.counted = 0;
    if (running) this.since = Date.now();
    return lap;
  }

  private pause() {
    if (this.since !== null) this.counted += Math.max(0, Date.now() - this.since);
    this.since = null;
  }
}
