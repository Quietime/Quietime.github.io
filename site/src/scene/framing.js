// A tablet held upright gets one print. For wider screens keep at least 4.9 world units
// in view at the three-print row, without changing the depth of the dissolve.
export function roomLens(aspect) {
  const narrow = aspect < 1.05;
  const fov = narrow ? 42 : Math.max(42, 360 / Math.PI * Math.atan(2.45 / (4 * aspect)));
  return { narrow, fov };
}

// A photograph has one outline for pointing, autofocus and the transition to the viewer. Coordinates
// are CSS pixels, clockwise from the photograph's top left, even when a print hangs from one corner.
export function bounds(points) {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function project(vertices, camera, width, height, matrix) {
  const points = [];
  for (const vertex of vertices) {
    const v = vertex.clone();
    if (matrix) v.applyMatrix4(matrix);
    v.project(camera);
    if (!(v.z >= -1 && v.z <= 1)) return null;
    points.push({ x: (v.x + 1) * width / 2, y: (1 - v.y) * height / 2 });
  }
  const box = bounds(points);
  if (box.w < 2 || box.h < 2 || box.x >= width || box.y >= height || box.x + box.w <= 0 || box.y + box.h <= 0) return null;
  return { points, box };
}

// Test the projected edges, not the empty corners of a rotated print's bounding rectangle.
// Surfaces are passed front to back. A blank slate or loading print blocks the pictures behind it.
export function frameAt(surfaces, x, y) {
  for (const surface of surfaces) {
    const { points, box } = surface;
    if (x < box.x || y < box.y || x > box.x + box.w || y > box.y + box.h) continue;
    let left = false, right = false;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const cross = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
      if (cross < 0) left = true;
      if (cross > 0) right = true;
    }
    if (!(left && right)) return surface.pick ? surface : null;
  }
  return null;
}

// Use the visible print closest to the optical axis. A label or a loading frame on the axis
// must not cause a distant, hidden picture to be opened with the keyboard.
export function centralFrame(surfaces, x, y) {
  const centre = frameAt(surfaces, x, y);
  if (centre) return centre;
  let closest = null, distance = Infinity;
  for (const surface of surfaces) {
    if (!surface.pick) continue;
    const { box } = surface;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const d = Math.hypot(cx - x, cy - y);
    if (d < distance && d < box.w * 0.62 && frameAt(surfaces, cx, cy) === surface) {
      closest = surface;
      distance = d;
    }
  }
  return closest;
}
