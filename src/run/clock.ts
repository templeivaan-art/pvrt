// Frame-locked presentation clock. DOM changes are made inside requestAnimationFrame callbacks
// (or their microtask continuations) and durations are counted in frames.
//
// Limitations (not validated): the recorded timestamp is the rAF frame time at which the change was
// requested; physical photon onset happens at a later, display-dependent vsync. Browsers, compositors
// and monitors add latency/jitter that can only be quantified with a photodiode (EEG_PROTOCOL §5).

export class FrameClock {
  frame = 0;
  frameMs = 1000 / 60;
  measured = false;

  next(): Promise<number> {
    return new Promise((resolve) =>
      requestAnimationFrame((ts) => {
        this.frame++;
        resolve(ts);
      }),
    );
  }

  /** Median inter-frame interval over n frames. */
  async estimate(n = 90): Promise<number> {
    const deltas: number[] = [];
    let prev = await this.next();
    for (let i = 0; i < n; i++) {
      const ts = await this.next();
      deltas.push(ts - prev);
      prev = ts;
    }
    deltas.sort((a, b) => a - b);
    this.frameMs = deltas[Math.floor(deltas.length / 2)];
    this.measured = true;
    return this.frameMs;
  }

  framesFor(ms: number): number {
    return Math.max(1, Math.round(ms / this.frameMs));
  }
}
