// Damped harmonic oscillator, the model behind every eased motion on the site.
//
//   x'' = -ω² (x - x*) - 2 ζ ω x'
//
// ω = 2πf is the natural angular frequency, ζ the damping ratio:
//   ζ < 1 under-damped (a small overshoot, then settles), ζ = 1 critically damped (fastest without overshoot).

const LN1000 = Math.log(1000);

/**
 * Analytic step response of the oscillator, normalised so it reaches 99.9 % at t = 1.
 * Used as a GSAP ease, so a tween of duration T behaves like a spring that settles in T seconds.
 *   under-damped:      x(t) = 1 - e^(-ζωt) [cos(ω_d t) + ζ/√(1-ζ²) sin(ω_d t)],  ω_d = ω√(1-ζ²)
 *   critically damped: x(t) = 1 - e^(-ωt) (1 + ωt)
 */
export function springEase(zeta = 0.7) {
  if (zeta >= 1) {
    const w = 9.23; // e^(-w)(1+w) = 0.001
    return (t) => (t >= 1 ? 1 : 1 - Math.exp(-w * t) * (1 + w * t));
  }
  const w = LN1000 / zeta; // envelope e^(-ζωt) = 0.001 at t = 1
  const wd = w * Math.sqrt(1 - zeta * zeta);
  const k = zeta / Math.sqrt(1 - zeta * zeta);
  return (t) => (t >= 1 ? 1 : 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + k * Math.sin(wd * t)));
}

/** Maximum integration step for the nonlinear pendulums. Linear springs have a closed form. */
export const STEP = 1 / 240;
/**
 * Seconds since the last frame, for a simulation. Low frame rates are integrated in full (more sub-steps), so a slow
 * device never sees motion in slow motion; only a real stall (a background tab, a breakpoint) longer than MAX_FRAME
 * is skipped rather than replayed.
 */
export const MAX_FRAME = 0.25;
export const frameTime = (now, last) => Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
/** n sub-steps of at most STEP covering dt. */
export const substeps = (dt) => Math.max(1, Math.ceil(dt / STEP));

/** Exact response over one interval. Changing the target preserves both position and velocity. */
export class Spring {
  constructor({ freq = 2, zeta = 0.7, value = 0 } = {}) {
    if (!(freq > 0 && zeta >= 0 && Number.isFinite(freq + zeta))) throw new RangeError('Invalid spring');
    this.w = 2 * Math.PI * freq;
    this.z = zeta;
    this.x = value;
    this.v = 0;
    this.target = value;
  }
  step(dt, target = this.target) {
    this.target = target;
    if (dt <= 0 || (this.x === target && this.v === 0)) return this.x;
    const { w, z, v } = this, b = z * w, y = this.x - target;
    // C and S already contain the exponential decay. Avoid cosh/sinh overflow in the overdamped case.
    let C, S;
    if (z === 1) {
      C = Math.exp(-w * dt);
      S = C * dt;
    } else if (z < 1) {
      const d = w * Math.sqrt(1 - z * z), decay = Math.exp(-b * dt);
      C = decay * Math.cos(d * dt);
      S = decay * Math.sin(d * dt) / d;
    } else {
      const d = w * Math.sqrt(z * z - 1);
      const slow = Math.exp(-w * w * dt / (b + d)), fast = Math.exp(-(b + d) * dt);
      C = (slow + fast) / 2;
      S = (slow - fast) / (2 * d);
    }
    this.x = target + y * C + (v + b * y) * S;
    this.v = v * C - (w * w * y + b * v) * S;
    return this.x;
  }
  /** A scrolling target travels between samples. Solve in its moving frame, including the steady drag offset. */
  track(dt, target) {
    if (dt < 1e-5 || target === this.target) return this.step(dt, target);
    const speed = (target - this.target) / dt, lag = 2 * this.z * speed / this.w;
    this.v -= speed;
    this.step(dt, this.target - lag);
    this.v += speed;
    this.x += speed * dt;
    this.target = target;
    return this.x;
  }
  /** Jump to the target without carrying velocity across a cut. */
  snap(target = this.target) { this.x = this.target = target; this.v = 0; return this.x; }
  /** True once the spring sits at its target and has stopped moving (to within `eps`), so a loop can sleep. */
  atRest(eps = 0.01, speed = eps) { return Math.abs(this.x - this.target) < eps && Math.abs(this.v) < speed; }
}
