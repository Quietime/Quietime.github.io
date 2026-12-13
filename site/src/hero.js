// The title card on the home page. QUIETIME is painted on a canvas behind the page text (sky/scene.js): the sky over
// the studio at this moment, from the sun's and moon's real positions and the weather outside its window, seen
// through the letters as ink spreads into them. The h1 stays real text for screen readers and search, transparent
// once the canvas has drawn.
// The sky stays on the card. A brush across the type displaces the individual letters.
import { frameTime } from './physics/spring.js';
import { Letter } from './physics/letter.js';
import { astro, phaseKey } from './sky/astro.js';
import { makeSky } from './sky/scene.js';
import { studioWeather } from './sky/weather.js';
import { paperInk } from './sky/contrast.js';

const TEXT = 'QUIETIME', FONT = (px) => `400 ${px}px Anton, Impact, "Arial Narrow", sans-serif`;

export default async function hero(root, { reduce, sky = {}, words = {} }) {
  const title = root.querySelector('[data-hero-title]');
  if (!title) return;
  const edgeEl = root.querySelector('[data-hero-edge]');

  // the title fills the width: measured at 100 px, then scaled
  const fit = () => {
    title.style.fontSize = '100px';
    const cs = getComputedStyle(root);
    const room = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    title.style.fontSize = `${Math.floor(((100 * room) / title.scrollWidth) * 0.985)}px`;
  };
  fit();
  await Promise.race([document.fonts?.load(FONT(100), TEXT), new Promise((ok) => { setTimeout(ok, 1500); })]).catch(() => {});
  fit();

  // the weather outside the studio, if it answers within 1.5 s; otherwise the time of day alone
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const weather = reduce ? null : await studioWeather({ lat: sky.lat, lon: sky.lon }, 1500);
  reduce ||= motion.matches;
  const kind = weather?.kind || 'clear';
  const lat = Number.isFinite(sky.lat) ? sky.lat : 31.299, lon = Number.isFinite(sky.lon) ? sky.lon : 120.5853;
  const offsetSec = weather?.utcOffset ?? sky.utcOffset ?? Math.round(lon / 15) * 3600;

  const canvas = document.createElement('canvas');
  canvas.className = 'h-sky'; canvas.setAttribute('aria-hidden', 'true');
  root.prepend(canvas);
  let scene = null, glyph = null, dpr = 1, lastW = 0, lastH = 0;
  // Resizing the same card should not replace the stars or start a new weather system.
  const seed = (Math.random() * 2 ** 32) >>> 0;
  const build = () => {
    const r = root.getBoundingClientRect(), tr = title.getBoundingClientRect();
    // sharp enough for paper, ink and sky, and at most about 1.6 million pixels to paint each frame
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.6e6 / Math.max(1, r.width * r.height)));
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    const g = canvas.getContext('2d');
    g.font = FONT(100);
    const fontPx = (100 * tr.width * dpr) / g.measureText(TEXT).width;
    g.font = FONT(fontPx);
    const m = g.measureText(TEXT), x = (tr.left - r.left) * dpr;
    const base = (tr.top - r.top + tr.height / 2) * dpr + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    const edges = Array.from({ length: TEXT.length + 1 }, (_, i) => x + g.measureText(TEXT.slice(0, i)).width);
    glyph = { x, base, fontPx, edges };
    scene = makeSky(canvas, glyph, { seed, animated: !reduce });
    lastW = r.width; lastH = r.height;
  };

  const params = (now = Date.now()) => {
    const A = astro(now, lat, lon), rising = astro(now + 600000, lat, lon).sun.alt > A.sun.alt;
    return { A, rising, kind, w: weather || {} };
  };
  const clock = () => { const d = new Date(Date.now() + offsetSec * 1000); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  const nameOf = (P) => {
    const base = words[phaseKey(P.A.sun.alt, P.rising)] || '';
    const w = kind === 'clear' ? '' : words[kind] || '';
    return w ? (words.join || '{p} · {w}').replace('{p}', base).replace('{w}', w) : base;
  };

  // the card's own text takes the colours of the sky: ink on light paper, pale ink on the night's paper
  const tone = (sk) => {
    const { dark, ink, sub, accent } = paperInk(sk.paper);
    const html = document.documentElement;
    root.style.setProperty('--bg', `rgb(${sk.paper.map((v) => v | 0).join(' ')})`);
    html.style.setProperty('--sky-ink', ink);
    html.style.setProperty('--sky-sub', sub);
    html.style.setProperty('--sky-accent', accent);
    html.dataset.sky = dark ? 'dark' : 'light';
  };

  const letters = Array.from(TEXT, () => new Letter());
  let pointer = null, pushed = false;
  const release = () => { pointer = null; };
  if (!reduce) {
    root.addEventListener('pointerleave', release);
    root.addEventListener('pointercancel', release);
    addEventListener('blur', release);
    root.addEventListener('pointermove', (event) => {
      if (reduce || event.pointerType === 'touch' || !glyph || !visible || failed) return;
      const prev = pointer;
      pointer = { x: event.clientX, y: event.clientY, t: event.timeStamp };
      if (!prev || pointer.t - prev.t > 120) return;
      const r = root.getBoundingClientRect();
      const h = glyph.fontPx * 0.78 / dpr, cy = r.top + glyph.base / dpr - h / 2;
      if (Math.min(prev.y, pointer.y) > cy + 1.2 * h || Math.max(prev.y, pointer.y) < cy - 1.2 * h) return;
      letters.forEach((letter, k) => {
        const cx = r.left + (glyph.edges[k] + glyph.edges[k + 1]) / (2 * dpr);
        letter.push(prev.x - cx, prev.y - cy, pointer.x - prev.x, pointer.y - prev.y, h);
      });
      pushed = true;
    }, { passive: true });
  }

  /* Run at display cadence during an interaction, limit the quiet sky to 30 Hz. */
  let visible = true, covered = false, raf = 0, last = performance.now(), t0 = performance.now(), lastBoil = 0, boilIdx = 0;
  let P = params(), lastParams = -Infinity, failed = false, lastTone = -Infinity;
  const fail = (e) => { failed = true; cancelAnimationFrame(raf); canvas.remove(); root.classList.remove('sky-on'); delete document.documentElement.dataset.sky; console.error(e); };
  const draw = (now) => {
    const dt = frameTime(now, last); last = now;
    const t = (now - t0) / 1000;
    if (now - lastParams > 1000) {
      P = params(); lastParams = now;
      if (edgeEl) edgeEl.textContent = `${clock()} · ${sky.city ? `${sky.city} · ` : ''}${nameOf(P)}`;
    }
    if (now - lastBoil > 110) { boilIdx = (boilIdx + 1) % 3; lastBoil = now; }
    pushed = false;
    for (const letter of letters) if (letter.step(dt)) pushed = true;
    const sk = scene.frame({ ...P, entrance: !reduce }, reduce ? 9 : t, now / 1000, t > 3.2 ? boilIdx : 0,
      letters.map((letter) => letter.offset(dpr)));
    if (now - lastTone > 30000) { tone(sk); lastTone = now; root.classList.add('sky-on'); }
  };
  const tick = (now) => {
    raf = 0;
    if (failed || !visible || covered || document.hidden) return;
    try {
      if (now - t0 < 3500 || pushed || now - last >= 1000 / 30 - 1) draw(now);
    } catch (e) { fail(e); return; }
    raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    cancelAnimationFrame(raf); raf = 0;
    release();
    if (failed || !visible || covered || document.hidden || reduce) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  try { build(); if (reduce) draw(performance.now()); } catch (e) { fail(e); return; }
  if (!reduce) {
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }).observe(root);
    document.addEventListener('visibilitychange', sync);
    new MutationObserver(() => {
      const next = document.documentElement.matches('.menu-open, .player-open');
      if (covered !== next) { covered = next; sync(); }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    motion.addEventListener('change', (event) => {
      if (!event.matches || failed) return;
      reduce = true;
      sync();
      for (const letter of letters) letter.reset();
      try { build(); draw(performance.now()); } catch (e) { fail(e); }
    });
  }
  // Height-only changes used to stretch the bitmap away from its real text. Observe the card itself
  // (its height is in svh), so the phone's moving toolbar does not repeatedly rebuild the sky.
  let rt = 0;
  const resize = () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (failed) return;
      const r = root.getBoundingClientRect();
      if (Math.abs(r.width - lastW) < 1 && Math.abs(r.height - lastH) < 1) return;
      try {
        fit(); build();
        if (reduce || visible) draw(performance.now());
      } catch (e) { fail(e); }
    }, 140);
  };
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(root);
  else addEventListener('resize', resize);
}
