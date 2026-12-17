// The Bilibili player, opened with Flip from the card that was clicked (home and films pages).
import { gsap, Flip, reduce, $, $$, U, lenis, live, root } from '../core.js';

import { isolateLayer } from './layer.js';
import { reframe } from './focus.js';

/* ── Bilibili player, opened with Flip from the card ───────── */
export default function films() {
  const player = $('[data-player]');
  if (!player) return;
  const box = $('[data-player-box]', player);
  const frame = $('[data-player-frame]', player);
  const link = $('[data-player-link]', player);
  const title = $('[data-player-title]', player);
  let opener = null, restore, generation = 0;
  const esc = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    if (player.hidden) return;
    generation++;
    // A close during the opening zoom must not create an autoplay iframe after the dialog has gone.
    Flip.killFlipsOf(box, false);
    gsap.killTweensOf([player, box]);
    gsap.set(box, { clearProps: 'transform,transformOrigin,width,height,top,left,position' });
    frame.replaceChildren();
    restore?.();
    root.classList.remove('player-open');
    player.hidden = true;
    lenis?.start();
    document.removeEventListener('keydown', esc);
    opener?.focus({ preventScroll: true });
    reframe();
  }
  $$('.film-btn, .film-row, .film-play').forEach((b) => b.addEventListener('click', () => {
    if (!b.dataset.bvid && !b.dataset.aid) { if (live) live.textContent = U.notReady || ''; return; }
    if (!player.hidden) return;
    opener = b;
    const token = ++generation;
    const q = new URLSearchParams({ isOutside: 'true', p: b.dataset.p || '1', autoplay: '1', danmaku: '0', high_quality: '1' });
    if (b.dataset.bvid) q.set('bvid', b.dataset.bvid);
    if (b.dataset.aid) q.set('aid', b.dataset.aid);
    if (b.dataset.cid) q.set('cid', b.dataset.cid);
    link.href = b.dataset.bvid ? `https://www.bilibili.com/video/${encodeURIComponent(b.dataset.bvid)}` : `https://www.bilibili.com/video/av${encodeURIComponent(b.dataset.aid)}`;
    if (Number(b.dataset.p) > 1) link.href += '?p=' + Number(b.dataset.p);
    if (title) title.textContent = (b.getAttribute('aria-label') || '').replace(/^[^：]*：/, '');
    player.hidden = false;
    root.classList.add('player-open');
    restore = isolateLayer(player);
    reframe();
    lenis?.stop();
    document.addEventListener('keydown', esc);
    const load = () => {
      if (generation !== token || player.hidden) return;
      const iframe = document.createElement('iframe');
      iframe.src = 'https://player.bilibili.com/player.html?' + q;
      iframe.allow = 'autoplay; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      iframe.title = title?.textContent || 'Bilibili';
      frame.replaceChildren(iframe);
    };
    if (reduce) { load(); } else {
      const state = Flip.getState(box);
      Flip.fit(box, $('.ph', b) || $('.ph', b.closest('[data-film]') || b) || b, { scale: true });
      gsap.fromTo(player, { backgroundColor: 'rgba(14,14,16,0)' }, { backgroundColor: 'rgba(14,14,16,.95)', duration: 0.6 });
      Flip.to(state, { duration: 0.8, ease: 'springCrit', scale: true, onComplete: load });
    }
    $('[data-player-close]', player).focus();
  }));
  $('[data-player-close]', player).addEventListener('click', close);
  addEventListener('pagehide', close);
  player.addEventListener('click', (e) => { if (e.target === player) close(); });
}
