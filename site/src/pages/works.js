// The works page.
import { gsap, ScrollTrigger, reduce, fine, $, $$, openFrame, devIO, splitReveal, sceneData, mountScene } from '../core.js';

import mountLoupe from '../parts/loupe.js';
import { reframe } from '../parts/focus.js';

export default function works() {
  splitReveal(document, 0.05);
  // the darkroom walk through every series; a print leads to its frame on the series page
  const data = sceneData();
  mountScene('darkroom', data, openFrame(data));
  if (!reduce) {
    $$('.ws').forEach((ws) => {
      gsap.fromTo($('.ws-img img', ws), { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: ws, start: 'top bottom', end: 'center 55%', scrub: true } });
      gsap.fromTo($('.ws-text', ws), { y: 90 }, { y: 0, ease: 'none', scrollTrigger: { trigger: ws, start: 'top bottom', end: 'center 50%', scrub: true } });
    });
  }
  const sheet = $('[data-panel="sheet"]'), lens = $('[data-loupe]');
  const release = sheet && lens && fine && !reduce ? mountLoupe(sheet, lens) : null;
  const btns = $$('[data-view]');
  const panels = $$('[data-panel]');
  btns.forEach((b) => b.addEventListener('click', () => {
    if (b.getAttribute('aria-pressed') === 'true') return;
    release?.();
    gsap.killTweensOf('.ws, .sheet');
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    panels.forEach((p) => { p.hidden = p.dataset.panel !== b.dataset.view; });
    const shown = $(`[data-panel="${b.dataset.view}"]`);
    $$('img.dev', shown).forEach((img) => devIO.observe(img));
    if (!reduce) gsap.fromTo($$('.ws, .sheet', shown), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.55, ease: 'springFirm', stagger: 0.055, onUpdate: reframe, clearProps: 'opacity,transform' });
    ScrollTrigger.refresh();
    reframe();
  }));
}
