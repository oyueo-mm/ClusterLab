/**
 * Eases label changes on the wall clock, so regions grow and recede at one calm
 * pace however quickly the recorded steps go by.
 */
export class LabelFlow {
  from: number[] = [];
  to: number[] = [];
  private since: number[] = [];
  constructor(private duration = 320) {}
  update(labels: number[], now: number, instant = false) {
    if (instant || labels.length !== this.to.length) {
      this.from = [...labels];
      this.to = [...labels];
      this.since = labels.map(() => -Infinity);
      return this;
    }
    for (let i = 0; i < labels.length; i++)
      if (labels[i] !== this.to[i]) {
        this.from[i] = this.to[i];
        this.to[i] = labels[i];
        this.since[i] = now;
      }
    return this;
  }
  progress(i: number, now: number) {
    const t = Math.min(1, Math.max(0, (now - this.since[i]) / this.duration));
    return 1 - (1 - t) ** 3;
  }
}
