// The gallery page.
import { gsap, ScrollTrigger, Flip, reduce, $, $$, devIO, splitReveal } from '../core.js';
import { reframe } from '../parts/focus.js';
import justifiedLayout from 'justified-layout';
import photoLightbox from '../parts/lightbox.js';

/* ── gallery: justified rows (flickr/justified-layout), filters animated with Flip ── */
export default function gallery() {
  splitReveal(document, 0.05);
  const grid = $('[data-gallery-grid]');
  if (!grid) return;
  const tiles = $$('.gl-tile', grid);
  const images = new Map(tiles.map((tile) => [tile, $('img', tile)]));
  let shown = tiles, boxes = [], scaled = new Set();

  // One scroll measurement for the sheet, using its row geometry. Only thumbnails crossing
  // the bottom edge need a transform. A filter also releases any crops from the previous rows.
  function develop() {
    const next = new Set();
    const y = grid.getBoundingClientRect().top, h = innerHeight;
    for (let i = 0; !reduce && i < boxes.length; i++) {
      const top = y + boxes[i].top;
      if (top > h + 48) break;
      const progress = Math.max(0, (h - top) / (h * 0.4 + boxes[i].height / 2));
      if (progress >= 1) continue;
      const img = images.get(shown[i]);
      if (!img) continue;
      img.style.transform = `scale(${(1.12 - 0.12 * progress).toFixed(4)})`;
      next.add(img);
    }
    for (const img of scaled) if (!next.has(img)) img.style.removeProperty('transform');
    scaled = next;
  }

  function layout() {
    const w = grid.clientWidth;
    const narrow = w < 700;
    const geo = justifiedLayout(shown.map((t) => Number(t.dataset.ar) || 1.5), {
      containerWidth: w,
      containerPadding: 0,
      boxSpacing: narrow ? 6 : 14,
      targetRowHeight: narrow ? 150 : Math.max(240, Math.min(360, w / 4.2)),
      targetRowHeightTolerance: 0.25,
    });
    boxes = geo.boxes;
    shown.forEach((t, i) => {
      const b = boxes[i];
      Object.assign(t.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    });
    grid.style.height = `${geo.containerHeight}px`;
    grid.classList.add('is-laid');
  }
  layout();
  if (!reduce) {
    develop();
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: develop, onRefresh: develop });
  }
  // Each filter owns its exit, layout and entrance. Interrupt all three together, including any
  // partially transparent tiles, when a new filter or a viewport change supersedes the transition.
  const btns = $$('[data-filter]');
  const near = (tile) => {
    const r = tile.getBoundingClientRect();
    return r.bottom > -innerHeight * 0.5 && r.top < innerHeight * 1.5;
  };
  let requested = shown;
  function cancelMotion() {
    Flip.killFlipsOf(tiles);
    gsap.killTweensOf(tiles);
    gsap.set(tiles, { clearProps: 'opacity,transform' });
  }
  function arrange(animate) {
    const next = new Set(requested);
    const kept = animate ? shown.filter((tile) => next.has(tile) && near(tile)) : [];
    const state = kept.length ? Flip.getState(kept) : null;
    cancelMotion();
    shown = requested;
    for (const tile of tiles) {
      tile.classList.toggle('is-out', !next.has(tile));
      tile.inert = false;
    }
    layout();
    for (const tile of shown) {
      const img = images.get(tile);
      if (img && !img.classList.contains('is-in')) devIO.observe(img);
    }
    if (animate) {
      const visible = shown.filter(near);
      const movers = new Set(kept.filter((tile) => visible.includes(tile)));
      const arrivals = visible.filter((tile) => !movers.has(tile));
      if (movers.size) Flip.from(state, { targets: [...movers], duration: 0.62, ease: 'springCrit',
        stagger: { amount: 0.08 }, onUpdate: reframe });
      if (arrivals.length) gsap.fromTo(arrivals, { opacity: 0, scale: 0.96 }, {
        opacity: 1, scale: 1, duration: 0.48, ease: 'springFirm', stagger: { amount: 0.14 }, onUpdate: reframe,
        clearProps: 'opacity,transform',
      });
    }
    ScrollTrigger.refresh();
    reframe();
  }
  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => arrange(false), 120);
  });
  btns.forEach((b) => b.addEventListener('click', () => {
    if (b.getAttribute('aria-pressed') === 'true') return;
    cancelMotion();
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const f = b.dataset.filter;
    requested = f === 'all' ? tiles : tiles.filter((tile) => tile.dataset.series === f);
    const next = new Set(requested);
    shown.forEach((tile) => { tile.inert = !next.has(tile); });
    const leaving = reduce ? [] : shown.filter((tile) => !next.has(tile) && near(tile));
    if (!leaving.length) arrange(!reduce);
    else gsap.to(leaving, { opacity: 0, scale: 0.96, duration: 0.16, ease: 'power2.in',
      stagger: { amount: 0.04 }, onComplete: () => arrange(true) });
  }));

  photoLightbox('[data-gallery-grid]', 'a.gl-tile:not(.is-out)');
}
