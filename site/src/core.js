// What every page shares: smooth scroll, the header, photographs developing into view,
// headings rising, copy buttons, the phone menu and the WebGL stage. Pages import what they need from here.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { Flip } from 'gsap/Flip';
import Lenis from 'lenis';
import { isolateLayer } from './parts/layer.js';
import { reframe } from './parts/focus.js';
import { springEase } from './physics/spring.js';
import { canvasText, canvasFonts } from './scene/text.js';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin, Flip);
// every eased motion is the step response of a damped spring (see physics/spring.js);
// exits use power2.in, the x = ½at² of a constant force
gsap.registerEase('spring', springEase(0.62));
gsap.registerEase('springFirm', springEase(0.85));
gsap.registerEase('springCrit', springEase(1));

export { gsap, ScrollTrigger, SplitText, Flip };

const root = document.documentElement;
const page = root.dataset.page;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = motionPreference.matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const store = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k) => { try { sessionStorage.removeItem(k); } catch { /* private mode */ } },
};
const DIGITS = '0123456789';
let CFG = {};
try { CFG = JSON.parse($('#qt-config')?.textContent || '{}'); } catch { CFG = {}; }
const U = CFG.ui || {};
const F = U.f || {};

// CJK type arrives as its own stylesheet after the first paint (fonts/cjk.js); each language adds its own face
const fontsReady = Promise.all([
  import('./fonts/cjk.js'),
]).catch(() => {});

// a chosen language is remembered, so the first-visit language guess never overrides it
document.addEventListener('click', (e) => {
  const a = e.target.closest('.lang a[data-lang]');
  if (a) { try { localStorage.setItem('qt-lang', a.dataset.lang); } catch { /* private mode */ } }
}, true);

// going to a series from the works index or the next-roll link: only the clicked title takes the view-transition
// name (see generate.mjs vtId), so it moves to the top of the series page. Coming back from the cache clears it.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  const vt = a?.closest('.ws, .s-next')?.querySelector('[data-vt]');
  if (vt) vt.style.viewTransitionName = vt.dataset.vt;
}, true);
addEventListener('pageshow', () => document.querySelectorAll('[data-vt]').forEach((el) => { el.style.viewTransitionName = ''; }));

/* ── smooth scroll (Lenis) ─────────────────────────────────── */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.135, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  const advance = (t) => lenis.raf(t * 1000);
  gsap.ticker.add(advance);
  gsap.ticker.lagSmoothing(0);
  // Stay in the plain layout until the next navigation. Changing the system setting must not
  // leave a second scroll controller running or trap offscreen captions halfway through a reveal.
  motionPreference.addEventListener('change', ({ matches }) => {
    if (!matches) return;
    reduce = true;
    gsap.ticker.remove(advance);
    lenis.destroy();
    lenis = null;
    for (const trigger of ScrollTrigger.getAll()) {
      if (!trigger.animation) continue;
      trigger.animation.progress(1);
      trigger.kill(false);
    }
    const title = $('.s-title');
    if (title) gsap.set(title, { clearProps: 'transform' });
    for (const tween of gsap.getTweensOf($$('.ch, .h-edge, [data-hero-seal], .h-st, .s-en, .s-meta'))) tween.progress(1);
    ScrollTrigger.refresh();
  }, { once: true });
}
const scrollToEl = (el, offset = -90) => (lenis
  ? lenis.scrollTo(el, { offset, duration: 1.4 })
  : scrollTo({ top: el.getBoundingClientRect().top + scrollY + offset }));

/* ── film grain texture ────────────────────────────────────── */
(function grain() {
  const c = document.createElement('canvas');
  c.width = c.height = 180;
  const x = c.getContext('2d');
  const d = x.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  root.style.setProperty('--grain', `url(${c.toDataURL('image/png')})`);
})();

/* ── page transitions ──────────────────────────────────────
   Links navigate immediately. Only the photo pages opt into the warm cross-document transition in generate.mjs. */
function openFrame(data) {
  return (si, fi) => {
    const href = data.series[si]?.href;
    if (href) location.href = `${href}#f${fi + 1}`;
  };
}

/* ── header ────────────────────────────────────────────────── */
const hdr = $('[data-hdr]');
let lastY = 0;
// a reader with very large text: if the header's controls run off the screen, the page links and the language links
// step back into the menu (which holds both) and the menu button shows at any width; then the sound switch loses its
// word. The sound switch itself never goes: it is the only way to stop the music
const hdrR = $('.hdr-r', hdr);
function fitHeader() {
  if (!hdrR) return;
  hdr.classList.remove('tight-1', 'tight-2');
  const over = () => hdrR.getBoundingClientRect().right > document.documentElement.clientWidth + 1;
  if (over()) hdr.classList.add('tight-1');
  if (over()) hdr.classList.add('tight-2');
}
fitHeader();
fontsReady.then(fitHeader);
addEventListener('resize', fitHeader);
ScrollTrigger.create({
  start: 0, end: 'max',
  onUpdate: (self) => {
    const y = self.scroll();
    hdr.classList.toggle('is-solid', y > 40);
    if (!root.classList.contains('pswp-open')) hdr.classList.toggle('is-hidden', y > 160 && y > lastY);
    lastY = y;
  },
});

/* ── photographs develop as they come into view ───────────── */
const devIO = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    const img = en.target;
    devIO.unobserve(img);
    const done = () => img.classList.add('is-in');
    if (img.complete && img.naturalWidth) requestAnimationFrame(done);
    else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
  }
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
$$('img.dev').forEach((img) => devIO.observe(img));

/* ── headings rise character by character (SplitText) ─────── */
function splitReveal(scope, delay = 0) {
  const targets = $$('[data-split] .line > span', scope);
  if (reduce || !targets.length) return;
  // characters for Chinese and Japanese, whole words for English; the whole line takes under a second
  const byWord = CFG.lang === 'en';
  const split = SplitText.create(targets, { type: byWord ? 'words' : 'chars', wordsClass: 'ch', charsClass: 'ch', tag: 'span', aria: 'none' });
  const parts = byWord ? split.words : split.chars;
  gsap.from(parts, { yPercent: 115, duration: 1.2, ease: 'springFirm', stagger: { amount: Math.min(0.9, parts.length * 0.035) }, delay });
}

/* ── copy buttons ──────────────────────────────────────────── */
const live = $('[data-live]');
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}
$$('[data-copy]').forEach((b) => {
  const label = b.textContent;
  b.addEventListener('click', async () => {
    const ok = await copyText(b.dataset.copy);
    b.textContent = ok ? U.copied || 'Copied' : label;
    b.classList.toggle('is-done', ok);
    if (live) live.textContent = ok ? `${U.copied || 'Copied'} ${b.dataset.copy}` : U.copyFail || '';
    setTimeout(() => { b.textContent = label; b.classList.remove('is-done'); }, 1600);
  });
});

/* Scroll-linked rise: the element moves with the scroll position, forwards and backwards. */
function scrubRise(els, { y = 56, from = 0.12, start = 'top 98%', end = 'top 62%' } = {}) {
  if (reduce) return;
  els.filter((el) => el.getBoundingClientRect().top > innerHeight * 0.92).forEach((el) => gsap.fromTo(el, { y, opacity: from }, {
    y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: el, start, end, scrub: true },
  }));
}

/*
 * The WebGL scenes. A scene is mounted only when the page carries its data, motion is allowed and WebGL works;
 * otherwise the plain HTML under the run stays visible (html.no-gl).
 */
const sceneData = () => { try { return JSON.parse($('#qt-scene')?.textContent || 'null'); } catch { return null; } };
// three.js is most of a scene's weight, and the darkroom's slates wait for their Chinese glyphs: on a page with a
// scene, ask for both as soon as this file runs, alongside the page's own script, instead of one after the other
const KIND = page === 'home' ? 'spine' : 'darkroom';
const early = $('#qt-scene') && !reduce ? {
  stage: import('./scene/stage.js'),
  scene: KIND === 'spine' ? import('./scene/spine.js') : import('./scene/darkroom.js'),
  type: fontsReady.then(() => { const d = sceneData(); return d && canvasFonts(canvasText(KIND, d), 8000); }),
} : null;
if (early) Object.values(early).forEach((p) => p?.catch?.(() => {}));
async function mountScene(kind, data, onPick, onFallback) {
  const run = $('[data-run]');
  if (!data || !run || reduce) { root.classList.add('no-gl'); return; }
  const stage = early?.stage || import('./scene/stage.js');
  // anything that goes wrong with the scene (a driver error, a lost context that does not come back) falls back to
  // the plain HTML under the run, never to an empty page
  const skip = $('[data-run-skip]'), after = $('#after-run');
  const skipRun = () => { scrollToEl(after, 0); after.focus({ preventScroll: true }); };
  const fallBack = (e, pick) => {
    if (e) console.error(e);
    root.classList.remove('gl'); root.classList.add('no-gl');
    run.style.height = '';
    skip?.removeEventListener('click', skipRun);
    document.querySelector('canvas.stage')?.remove();
    ScrollTrigger.refresh();
    if (pick) onFallback?.(pick);
  };
  try {
    const [{ mountStage }] = await Promise.all([stage, fontsReady]);
    if (skip && after) skip.addEventListener('click', skipRun);
    const api = await mountStage({
      kind, data, run, cap: $('[data-cap]'), onPick, onFail: fallBack, label: U.view,
      scrollTo(y, immediate = false) {
        if (!lenis) { window.scrollTo({ top: y }); return; }
        // Rotation may have changed the row count since Lenis last measured its scroll limits.
        if (immediate) lenis.resize();
        lenis.scrollTo(y, immediate ? { immediate: true, force: true } : { duration: 1.05 });
      },
    });
    ScrollTrigger.refresh();
    return api;
  } catch (e) { fallBack(e); }
}

/* ── phone menu ── */
function menu() {
  const btn = $('[data-menu-btn]');
  const panel = $('[data-menu]');
  if (!btn || !panel) return;
  const links = $$('a', panel);
  let restore;
  const set = (open) => {
    if (open === root.classList.contains('menu-open')) return;
    gsap.killTweensOf([panel, ...links]);
    btn.setAttribute('aria-expanded', String(open));
    root.classList.toggle('menu-open', open);
    if (open) {
      panel.hidden = panel.inert = false;
      panel.scrollTop = 0;
      restore = isolateLayer(panel, btn);
      lenis?.stop();
      if (!reduce) {
        gsap.fromTo(panel, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'springCrit' });
        gsap.fromTo(links, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: 'springFirm', stagger: 0.05, delay: 0.25 });
      } else {
        gsap.set([panel, ...links], { clearProps: 'clipPath,transform,opacity' });
      }
      links[0]?.focus({ preventScroll: true });
    } else {
      restore?.();
      panel.inert = true;
      if (btn.getClientRects().length) btn.focus({ preventScroll: true });
      lenis?.start();
      const end = () => { panel.hidden = true; reframe(); };
      if (reduce) end(); else gsap.to(panel, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.5, ease: 'springCrit', onComplete: end });
    }
    reframe();
  };
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  addEventListener('resize', () => { if (!btn.getClientRects().length) set(false); });
  addEventListener('pageshow', (e) => { if (e.persisted) set(false); });
}

export { root, page, reduce, fine, $, $$, store, DIGITS, CFG, U, F, fontsReady, lenis, scrollToEl, openFrame, devIO, splitReveal, live, copyText, scrubRise, sceneData, mountScene, menu };
