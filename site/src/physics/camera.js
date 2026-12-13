import { Spring } from './spring.js';

// One position along the actual path. The two axes of a bend must never spring towards unrelated
// stations. A jump from a hidden tab or a resize starts at the new point without a fly-through.
export class CameraTrack extends Spring {
  constructor(freq = 2.35) { super({ freq, zeta: 1 }); }

  follow(target, dt, cut) {
    if (cut) return this.snap(target);
    this.track(dt, target);
    if (this.atRest(0.00005, 0.0005)) this.snap();
    return this.x;
  }

  get moving() { return this.v !== 0 || this.x !== this.target; }
}

// The camera slows around complete rows and crosses the gaps faster. Its derivative stays positive
// throughout the roll. Exact rail stops and the document's native scroll position are unchanged.
export function rowTravel(distance, spacing) {
  const phase = 2 * Math.PI * distance / spacing;
  return distance - 0.68 * Math.sin(phase) * spacing / (2 * Math.PI);
}

// Returning from a single photograph centres its actual hanging point. Slide back to the aisle
// as the lens reaches the next row in either direction. Both ends have zero lateral slope.
export function centredPrint(x, depthDelta, spacing) {
  const t = Math.min(1, Math.abs(depthDelta) / spacing);
  return x * (1 - t * t * (3 - 2 * t));
}

// If scrolling stops in a dissolve, ease to the closer clear edge of the band (at most 0.4 world
// units). Move only the lens. Never generate a synthetic wheel event or change the page offset.
export function clearPrint(z, firstZ, spacing, near, far) {
  const mid = (near + far) / 2;
  const rowZ = firstZ + Math.round((z - firstZ - mid) / spacing) * spacing;
  const depth = z - rowZ;
  if (depth <= near || depth >= far) return z;
  return rowZ + (depth >= mid ? far : near);
}
