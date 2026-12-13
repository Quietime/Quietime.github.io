// Show only real pixels of the contact print. Its image uses object-fit: contain, so the surrounding
// film and frame number are outside the photograph even when the pointer is over the link.
export function printRect(rect, aspect) {
  const w = Math.min(rect.width, rect.height * aspect), h = w / aspect;
  return { x: rect.left + (rect.width - w) / 2, y: rect.top + (rect.height - h) / 2, w, h };
}

export default function mountLoupe(sheet, lens) {
  const zoom = 2.6;
  const allowed = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  let pointer, frame = 0, cell;
  function clear() {
    cell?.classList.remove('inspecting');
    cell = null;
    lens.classList.remove('on');
  }
  function leave() {
    pointer = null;
    cancelAnimationFrame(frame);
    frame = 0;
    clear();
  }
  function draw() {
    frame = 0;
    if (!pointer || !allowed.matches || sheet.hidden) { leave(); return; }
    const { x, y } = pointer;
    const next = document.elementFromPoint(x, y)?.closest('.sc');
    const img = next?.querySelector('img');
    if (!img?.naturalWidth || !next.dataset.full) { clear(); return; }
    const r = printRect(img.getBoundingClientRect(), img.naturalWidth / img.naturalHeight);
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) { clear(); return; }
    if (cell !== next) {
      cell?.classList.remove('inspecting');
      cell = next;
      cell.classList.add('inspecting');
      // Use the visible thumbnail immediately and place the full-resolution image above it as
      // soon as it decodes. A late download from an earlier cell cannot replace the new one.
      lens.style.backgroundImage = `url("${cell.dataset.full}"),url("${img.currentSrc}")`;
    }
    const radius = Math.max(1, Math.min(95, innerHeight / 2 - 10, innerWidth / 2 - 10));
    const cx = Math.min(innerWidth - radius - 6, Math.max(radius + 6, x));
    const cy = Math.min(innerHeight - radius - 6, Math.max(radius + 6, y));
    lens.style.width = lens.style.height = `${radius * 2}px`;
    lens.style.backgroundSize = `${r.w * zoom}px ${r.h * zoom}px`;
    lens.style.backgroundPosition = `${radius - (x - r.x) * zoom}px ${radius - (y - r.y) * zoom}px`;
    lens.style.left = `${cx}px`;
    lens.style.top = `${cy}px`;
    lens.classList.add('on');
  }
  function refresh() {
    if (pointer && !frame) frame = requestAnimationFrame(draw);
  }
  sheet.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') { leave(); return; }
    pointer = { x: e.clientX, y: e.clientY };
    refresh();
  }, { passive: true });
  sheet.addEventListener('load', refresh, true);
  sheet.addEventListener('pointerleave', leave);
  sheet.addEventListener('pointercancel', leave);
  addEventListener('blur', leave);
  addEventListener('pagehide', leave);
  addEventListener('keydown', leave);
  addEventListener('scroll', refresh, { passive: true });
  addEventListener('resize', refresh);
  allowed.addEventListener('change', leave);
  return leave;
}
