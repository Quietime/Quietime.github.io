import { Spring } from './spring.js';

// A brush of the pointer carries momentum along its path. Sample long strokes in short sections so a
// coalesced event and a row of high-frequency mouse events deliver the same impulse to a letter.
export const LETTER_SPRING = { freq: 2.2, zeta: 0.52 };
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x));

export class Letter {
  horizontal = new Spring(LETTER_SPRING);
  vertical = new Spring(LETTER_SPRING);
  angle = new Spring(LETTER_SPRING);

  push(fromX, fromY, dx, dy, height) {
    const length = Math.hypot(dx, dy);
    if (!length || height <= 0) return;
    const steps = Math.min(64, Math.ceil(length / (0.14 * height)));
    const du = dx / steps, dv = dy / steps;
    let weight = 0, torque = 0;
    for (let i = 0; i < steps; i++) {
      const u = (fromX + (i + 0.5) * du - this.horizontal.x) / height;
      const v = (fromY + (i + 0.5) * dv - this.vertical.x) / height;
      const r2 = u * u + v * v;
      if (r2 > 1.44) continue;
      const falloff = Math.exp(-r2 / (2 * 0.38 ** 2));
      weight += falloff;
      torque += falloff * (u * dv - v * du) / height;
    }
    this.horizontal.v += 2.6 * du * weight;
    this.vertical.v += 2.6 * dv * weight;
    const limit = Math.min(560, height * 1.8);
    const k = limit / Math.max(limit, Math.hypot(this.horizontal.v, this.vertical.v));
    this.horizontal.v *= k;
    this.vertical.v *= k;
    this.angle.v = clamp(this.angle.v + 2.4 * torque, 0.88);
  }

  step(dt) {
    this.horizontal.step(dt);
    this.vertical.step(dt);
    this.angle.step(dt);
    if (!this.horizontal.atRest(0.04, 0.5) || !this.vertical.atRest(0.04, 0.5) || !this.angle.atRest(0.00015, 0.002)) return true;
    this.reset();
    return false;
  }

  reset() {
    this.horizontal.snap();
    this.vertical.snap();
    this.angle.snap();
  }

  offset(dpr) {
    return { x: this.horizontal.x * dpr, y: this.vertical.x * dpr, a: this.angle.x };
  }
}
