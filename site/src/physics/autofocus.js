import { Spring } from './spring.js';

export function rectangle(left, top, width, height) {
  return [{ x: left, y: top }, { x: left + width, y: top },
    { x: left + width, y: top + height }, { x: left, y: top + height }];
}

function unit(a, b) {
  const x = b.x - a.x, y = b.y - a.y;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

// A corner's local axes follow the edges meeting at that corner. Advance the aperture relative to
// the photograph, so the brackets always travel with it, even during a large scroll or a fast pan.
export class Autofocus {
  aperture = new Spring({ freq: 6, zeta: 0.84 });

  reset() {
    this.key = null;
    this.quiet = 0;
    this.points = null;
    this.locked = false;
  }

  step(key, points, gap, dt) {
    if (this.key !== key) {
      this.reset();
      this.key = key;
      this.aperture.snap(9);
    }
    const offset = gap + this.aperture.step(dt, 0);
    let stable = this.aperture.atRest(0.45, 10);
    const transforms = points.map((p, i) => {
      const old = this.points?.[i];
      if (!old || Math.hypot(p.x - old.x, p.y - old.y) > Math.max(0.08, dt * 14)) stable = false;
      const u = unit(p, points[(i + 1) % 4]);
      const v = unit(p, points[(i + 3) % 4]);
      return [u.x, u.y, v.x, v.y, p.x - (u.x + v.x) * offset, p.y - (u.y + v.y) * offset];
    });
    this.points = points;
    this.quiet = stable ? this.quiet + Math.min(dt, 0.025) : 0;
    this.locked = this.quiet >= 0.045;
    return transforms;
  }
}

// Keep the action off the portrait. Use the border of a photograph or the space below a suspended
// print. Flip to the other side if the bottom edge is already at the edge of the viewport.
export function labelPoint(box, w, h, viewportW, viewportH, onFilm) {
  const x = onFilm ? box.x + (box.w - w) / 2 : box.x + box.w - w - 10;
  let y = onFilm ? box.y + box.h + 10 : box.y + 10;
  if (y + h > viewportH - 7) y = box.y - h - 10;
  return {
    x: Math.max(7, Math.min(x, viewportW - w - 7)),
    y: Math.max(7, Math.min(y, viewportH - h - 7)),
  };
}
