import { THREE, makeRenderer, cssColor, streamImages, frameTime } from './kit.js';
import { canvasText, canvasFonts } from './text.js';
import { sceneControls } from './controls.js';
import { roomLens } from './framing.js';

const SCENES = {
  spine: () => import('./spine.js').then((m) => m.spineScene),
  darkroom: () => import('./darkroom.js').then((m) => m.darkroomScene),
};

// A moving camera asks for another frame. Once it and the prints settle, only a real input,
// a newly decoded photograph or a change of layout wakes the GPU.
export async function mountStage(options) {
  const { kind, data, run, onFail } = options;
  const [makeScene] = await Promise.all([SCENES[kind](), canvasFonts(canvasText(kind, data))]);
  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  canvas.className = 'stage';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = makeRenderer(canvas);
  if (!renderer) { onFail(); return; }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
  const stream = kind === 'spine' ? streamImages(data.images) : null;
  const controller = new AbortController();
  const { signal } = controller;
  const controls = sceneControls({ ...options, signal });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.body.prepend(canvas);
  let cur, width, height, ratio, narrow, resizeTimer, lostTimer, lostFrame;
  let last = 0, raf = 0, cut = true, live = false, lost = false, paused = false;
  const observer = new MutationObserver(syncVisibility);

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }
  function dispose(error) {
    if (signal.aborted) return;
    stop();
    clearTimeout(resizeTimer);
    clearTimeout(lostTimer);
    controller.abort();
    observer.disconnect();
    const pick = controls.selection || lostFrame;
    controls.dispose();
    cur?.dispose();
    stream?.dispose();
    renderer.dispose();
    canvas.remove();
    onFail(error, pick);
  }
  function invalidate() {
    if (raf || paused || lost || signal.aborted) return;
    if (!last) last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function syncVisibility() {
    const next = document.hidden || root.matches('.menu-open, .pswp-open, .player-open');
    if (next === paused) return;
    paused = next;
    if (paused) stop();
    else invalidate();
  }
  // The HTML fragment refers to a photograph, not an absolute scroll offset. Keep the same image
  // when switching between one and three prints per row or recovering a graphics context.
  function revealFrame(si, fi) {
    if (signal.aborted) return;
    const at = cur.focusFrame?.(si, fi);
    if (at == null) return;
    const r = run.getBoundingClientRect();
    cut = true;
    options.scrollTo(r.top + scrollY + at * (r.height - innerHeight), true);
    controls.prefer(si, fi);
    invalidate();
  }
  function build(force = false) {
    if (lost || signal.aborted) return;
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h)));
    const lens = kind === 'darkroom' ? roomLens(w / h) : null;
    const portrait = lens ? lens.narrow : w / h < 0.8;
    // A mobile toolbar can change the height on each swipe. Update the projection without reloading
    // all the photographs or replacing keyboard controls when the layout is unchanged.
    const rebuild = force || width !== w || narrow !== portrait || (kind === 'spine' && Math.abs(h - height) > 100);
    if (rebuild || h !== height || dpr !== ratio) {
      renderer.setDrawingBufferSize(w, h, dpr);
      width = w; height = h; ratio = dpr; narrow = portrait;
      camera.aspect = w / h;
      if (lens) camera.fov = lens.fov;
      else if (rebuild) camera.fov = 30;
      camera.updateProjectionMatrix();
    }
    if (rebuild) {
      const pick = controls.selection || lostFrame;
      cur?.dispose();
      cur = makeScene({ renderer, scene, camera, data, imgs: stream || data.images, fog: cssColor('--bg'), invalidate, narrow });
      run.style.height = `${Math.round(cur.pages * 100)}svh`;
      controls.setMarks(cur.marks || []);
      cut = true;
      if (pick) revealFrame(pick.si, pick.fi);
    }
    invalidate();
  }

  function draw(now) {
    const dt = frameTime(now, last);
    const r = run.getBoundingClientRect();
    const visible = r.bottom > 0 && r.top < innerHeight - 2;
    if (!visible) {
      if (live) controls.hide();
      canvas.style.visibility = 'hidden';
      live = false;
      cut = true;
      return false;
    }
    live = true;
    canvas.style.visibility = '';
    // Fade the room in as the transparent heading leaves the viewport.
    const lead = Math.max(0, 1 - r.top / (innerHeight * 0.55));
    canvas.style.opacity = lead < 1 ? lead.toFixed(3) : '';
    if (!lead) { controls.hide(); cut = true; return false; }
    const span = r.height - innerHeight;
    const pr = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    const out = cur.update(dt, pr, cut);
    cut = false;
    renderer.render(scene, camera);
    // three.js has now updated the camera and every object's world matrix for this exact frame.
    const onStage = r.top < innerHeight * 0.3 && r.bottom > innerHeight * 0.7;
    controls.paint(out, onStage, onStage ? cur.frames(innerWidth, innerHeight) : []);
    return out.moving;
  }
  function frame(now) {
    raf = 0;
    try {
      const moving = draw(now);
      last = moving ? now : 0;
      if (moving) invalidate();
    } catch (error) { dispose(error); }
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    stop();
    lostFrame = controls.selection;
    controls.hide();
    lostTimer = setTimeout(() => dispose(), 2000);
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lostTimer);
    lost = false;
    try {
      build(true);
      if (lostFrame && !cur.focusFrame) controls.prefer(lostFrame.si, lostFrame.fi);
      lostFrame = null;
    } catch (error) { dispose(error); }
  }, { signal });
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      try { build(); } catch (error) { dispose(error); }
    }, 140);
  }, { signal });
  addEventListener('scroll', invalidate, { passive: true, signal });
  addEventListener('pageshow', invalidate, { signal });
  document.addEventListener('visibilitychange', syncVisibility, { signal });
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  reduce.addEventListener('change', () => { if (reduce.matches) dispose(); }, { signal });
  document.fonts?.ready.then(invalidate);
  try {
    if (reduce.matches) { dispose(); return; }
    syncVisibility();
    root.classList.add('gl');
    build(true);
    return { revealFrame };
  } catch (error) { dispose(error); }
}
