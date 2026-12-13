// The cursor can ask the scene beneath the pointer for the current visible face without importing
// three.js. A new image, a layout change or a moving camera can change the answer under a still mouse.
const surfaces = new WeakMap();
export function bindSurface(element, pick) {
  surfaces.set(element, pick);
  return () => surfaces.delete(element);
}
export function getSubject(element, x, y) { return surfaces.get(element)?.(x, y); }
export function reframe() { document.dispatchEvent(new Event('qt:reframe')); }
export const twoDigits = (n) => String(n).padStart(2, '0');
