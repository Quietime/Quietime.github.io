// The pointer tip is literal. Only the trailing ring and the autofocus mechanism have mass.
import { Spring, frameTime } from './physics/spring.js';
import { Autofocus, rectangle, labelPoint } from './physics/autofocus.js';
import { getSubject, twoDigits } from './parts/focus.js';
import { bounds } from './scene/framing.js';

const elastic = (freq, zeta, value = 0) => new Spring({ freq, zeta, value });
const move = (x, y) => `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
const native = 'input, textarea, select, [contenteditable], iframe, .pswp__img, [role="slider"]';

function subjectAt(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el || el.closest(native)) return { native: true };
  const tag = el.closest('[data-cursor]');
  if (tag?.dataset.cursor === 'hide') return { native: true };
  const run = el.closest('[data-run]');
  const print = run && getSubject(run, x, y);
  if (print) return { ...print, photo: true, projected: true };
  const link = tag || el.closest('a[href], button, summary, label, [role="button"]');
  if (!link || link.matches(':disabled, [aria-disabled="true"]')) return null;
  const image = link.querySelector('.ph');
  const target = image && (image.contains(el) || link.matches('.proof')) ? image : link;
  const r = target.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  // Large, partially offscreen images still expose four visible corners.
  const left = Math.max(5, r.left), top = Math.max(5, r.top);
  const right = Math.min(innerWidth - 5, r.right), bottom = Math.min(innerHeight - 5, r.bottom);
  if (right - left < 12 || bottom - top < 12) return null;
  return {
    key: link, points: rectangle(left, top, right - left, bottom - top),
    photo: !!image, n: link.dataset.n, label: tag?.dataset.cursor,
  };
}

export default function cursor() {
  const root = document.documentElement;
  const allowed = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
  const wrap = document.createElement('div');
  wrap.className = 'cursor';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = '<div class="cur-af"><i></i><i></i><i></i><i></i></div><div class="cur-ring"></div><div class="cur-dot"></div><div class="cur-label"><i></i><span></span></div>';
  document.body.append(wrap);
  const dot = wrap.querySelector('.cur-dot'), ring = wrap.querySelector('.cur-ring');
  const corners = [...wrap.querySelectorAll('.cur-af i')], label = wrap.querySelector('.cur-label');
  const [index, action] = label.children;
  const rx = elastic(4.6, 0.72), ry = elastic(4.6, 0.72);
  const stretch = elastic(5.5, 0.73), scale = elastic(7, 0.54, 1);
  const focus = new Autofocus();
  const springs = [rx, ry, stretch, scale];
  let x = 0, y = 0, active = false, raf = 0, last = 0, dirty = false, subject = null;
  let labelWidth = 0, labelHeight = 0;

  function wake() {
    if (!active) return;
    dirty = true;
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function hide() {
    cancelAnimationFrame(raf);
    raf = 0;
    active = false;
    subject = null;
    wrap.className = 'cursor';
    root.classList.remove('has-cursor');
    focus.reset();
  }
  function point(e) {
    if (e.pointerType !== 'mouse' || !allowed.matches) { hide(); return; }
    x = e.clientX; y = e.clientY;
    if (!active) {
      rx.snap(x); ry.snap(y); scale.snap(1); stretch.snap(0);
      active = true;
    }
    wake();
  }

  function tick(now) {
    const dt = frameTime(now, last);
    last = now;
    if (dirty || (subject && !focus.locked)) {
      subject = subjectAt(x, y);
      dirty = false;
    }
    if (subject?.native) {
      root.classList.remove('has-cursor');
      wrap.className = 'cursor';
      focus.reset();
      rx.snap(x); ry.snap(y);
      raf = 0;
      return;
    }
    if (!wrap.classList.contains('on')) {
      root.classList.add('has-cursor');
      wrap.classList.add('on');
    }
    wrap.classList.toggle('lock', !!subject);
    wrap.classList.toggle('photo', !!subject?.photo);
    wrap.classList.toggle('projected', !!subject?.projected);
    dot.style.transform = move(x, y);
    rx.step(dt, x); ry.step(dt, y);
    const speed = Math.hypot(rx.v, ry.v), angle = Math.atan2(ry.v, rx.v);
    const s = 1 + stretch.step(dt, Math.min(0.28, speed / 4800)), k = scale.step(dt, 1);
    // Keep the trail close on fast sweeps. Stretch along the velocity and preserve area.
    const radius = Math.hypot(rx.x - x, ry.x - y), t = radius > 32 ? 32 / radius : 1;
    ring.style.transform = `${move(x + (rx.x - x) * t, y + (ry.x - y) * t)} rotate(${angle}rad) scale(${k * s},${k / s})`;

    if (subject) {
      const gap = subject.photo ? (subject.projected ? 3 : 4) : 6;
      const matrices = focus.step(subject.key, subject.points, gap, dt);
      matrices.forEach((matrix, i) => { corners[i].style.transform = `matrix(${matrix.join(',')})`; });
      if (subject.label) {
        const number = subject.n ? twoDigits(subject.n) : '';
        if (number !== index.textContent || subject.label !== action.textContent) {
          index.textContent = number;
          action.textContent = subject.label;
          labelWidth = label.offsetWidth; labelHeight = label.offsetHeight;
        }
        const pos = labelPoint(bounds(subject.points), labelWidth, labelHeight, innerWidth, innerHeight, subject.projected || !subject.photo);
        label.style.transform = move(pos.x, pos.y);
      }
    } else focus.reset();
    wrap.classList.toggle('sharp', !!focus.locked);
    wrap.classList.toggle('labelled', !!subject?.label);
    const idle = (!subject || (focus.locked && focus.aperture.atRest(0.02, 0.08))) && springs.every((s) => s.atRest(0.03, 0.2));
    raf = idle ? 0 : requestAnimationFrame(tick);
  }

  addEventListener('pointermove', point, { passive: true });
  addEventListener('pointerdown', (e) => {
    point(e);
    if (active && e.button === 0) scale.v = -12;
  }, { passive: true });
  addEventListener('scroll', wake, { passive: true, capture: true });
  addEventListener('resize', wake);
  document.addEventListener('qt:reframe', wake);
  document.addEventListener('transitionend', (e) => { if (!wrap.contains(e.target)) wake(); });
  document.addEventListener('pointerleave', hide);
  document.addEventListener('pointercancel', hide);
  document.addEventListener('mouseout', (e) => { if (!e.relatedTarget || e.relatedTarget instanceof HTMLIFrameElement) hide(); });
  document.addEventListener('keydown', (e) => { if (!e.isComposing) hide(); });
  document.addEventListener('visibilitychange', hide);
  allowed.addEventListener('change', hide);
  addEventListener('blur', hide);
  addEventListener('pagehide', hide);
}
