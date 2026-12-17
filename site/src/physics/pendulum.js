// The rack's motion is transmitted through the air and a compliant clip. A scrollbar jump cannot
// drive a print faster than the limiting flow. All speeds below are in world units per second.
export const RACK = { speed: 9, acceleration: 36, coupling: 0.022, drag: 0.008, damping: 0.2 };
const bounded = (v, limit) => Math.max(-limit, Math.min(limit, v));
export const flowSpeed = (speed) => bounded(speed, RACK.speed);
export const flowAcceleration = (delta, dt) => dt > 0 ? bounded(delta / dt, RACK.acceleration) : 0;

export function softStop(angle, edge, velocity) {
  const excess = Math.abs(angle) - edge;
  return excess > 0 ? -Math.sign(angle) * 900 * excess ** 2 - 40 * excess * velocity : 0;
}

export function advancePrint(it, dt, speed, acceleration, time) {
  const cos = Math.cos(it.th), relative = speed - it.thv * it.L * cos;
  const drag = RACK.drag * relative * Math.abs(relative) / it.L;
  const torque = it.L / (it.k2 + it.L ** 2) * (RACK.coupling * acceleration * cos - 9.8 * Math.sin(it.th));
  it.thv += (torque - 2 * RACK.damping * it.wTh * it.thv + drag + softStop(it.th, 0.35, it.thv)) * dt;
  it.th = bounded(it.th + it.thv * dt, 0.7);
  if (it.sway || it.phi0) {
    const phi = it.ph - it.phi0;
    const eddy = 0.45 * drag * Math.sin(2 * Math.PI * it.f * time + it.p);
    it.phv += (-(it.wPh ** 2) * Math.sin(phi) - 2 * RACK.damping * it.wPh * it.phv + eddy + softStop(phi, 0.28, it.phv)) * dt;
    it.ph = it.phi0 + bounded(phi + it.phv * dt, 0.6);
  }
}

export function printAtRest(it) {
  return Math.abs(it.th) + Math.abs(it.ph - it.phi0) < 0.00035 && Math.abs(it.thv) + Math.abs(it.phv) < 0.0015;
}

export function restPrint(it) {
  it.th = it.thv = it.phv = 0;
  it.ph = it.phi0;
}
