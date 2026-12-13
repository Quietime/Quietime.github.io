import { bindSurface, reframe, twoDigits } from '../parts/focus.js';
import { centralFrame, frameAt } from './framing.js';

// The canvas stays decorative. These are real, keyboard-reachable controls in the page's reading
// order. All three inputs (pointer, touch and keyboard) resolve to the same photograph and bounds.
export function sceneControls({ run, cap, data, onPick, scrollTo, label, signal }) {
  const rail = document.createElement('nav');
  rail.className = 'rolls';
  rail.setAttribute('aria-label', data.railLabel || 'Rolls');
  const open = document.createElement('button');
  open.className = 'frame-open';
  open.type = 'button';
  open.innerHTML = '<i aria-hidden="true"></i><span></span><b></b>';
  open.querySelector('b').textContent = label;
  const count = open.querySelector('span');
  const skip = document.querySelector('[data-run-skip]');
  run.after(rail, open);
  const [code, title, sub] = cap ? cap.querySelectorAll('p') : [];
  let marks = [], lit = -1, caption = null, current = null, frames = [], active = false, pointer = null;
  let preferred = null;
  const reveal = (element, on) => {
    element.inert = !on;
    element.classList.toggle('is-on', on);
  };
  reveal(rail, false);
  reveal(open, false);

  function setMarks(next) {
    if (marks.length && marks.length === next.length && marks.every((m, i) => m.label === next[i].label)) {
      marks = next;
      return;
    }
    marks = next;
    lit = -1;
    rail.replaceChildren(...marks.map((mark, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'roll-mark';
      button.setAttribute('aria-label', mark.label);
      button.innerHTML = '<i aria-hidden="true"></i><span aria-hidden="true"></span>';
      button.querySelector('span').textContent = mark.label;
      button.addEventListener('click', () => {
        const top = run.getBoundingClientRect().top + scrollY;
        scrollTo(top + marks[i].at * (run.offsetHeight - innerHeight));
      });
      return button;
    }));
    rail.hidden = marks.length < 2;
  }

  function showFrame(frame) {
    if (frame?.pick !== current?.pick) {
      reveal(open, !!frame);
      if (frame) {
        const { si, fi } = frame.pick, series = data.series[si];
        count.textContent = `${twoDigits(fi + 1)} / ${twoDigits(series.total)}`;
        open.setAttribute('aria-label', `${label} · ${series.cap[1]} · ${count.textContent}`);
        open.dataset.frame = String(fi + 1);
        open.dataset.series = String(si);
      } else {
        delete open.dataset.frame;
        delete open.dataset.series;
      }
    }
    current = frame;
  }

  function paint(out, visible, surfaces) {
    active = visible;
    frames = visible ? surfaces : [];
    reveal(rail, visible && !rail.hidden);
    skip?.classList.toggle('is-on', visible);
    let index = -1;
    marks.forEach((m, i) => { if (out.progress >= m.at - 0.002) index = i; });
    if (index !== lit) {
      lit = index;
      [...rail.children].forEach((button, i) => {
        button.classList.toggle('is-past', i < index);
        button.classList.toggle('is-here', i === index);
        if (i === index) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
    }
    if (cap && out.cap) {
      if (out.cap !== caption) {
        caption = out.cap;
        code.textContent = caption[0] || '';
        title.textContent = caption[1] || '';
        sub.textContent = caption[2] || '';
      }
      cap.style.opacity = visible ? out.show.toFixed(3) : '0';
    }
    if (preferred && Math.abs(preferred.y - scrollY) > 2) preferred = null;
    const selected = preferred && frames.find(({ pick }) => pick?.si === preferred.si && pick.fi === preferred.fi);
    const pointed = pointer && pickAt(pointer.x, pointer.y);
    showFrame(selected || pointed || (visible && onPick ? centralFrame(frames, innerWidth / 2, innerHeight * (out.axisY ?? 0.5)) : null));
    if (visible) reframe();
  }

  const pickAt = (x, y) => active && onPick ? frameAt(frames, x, y) : null;
  const unbind = bindSurface(run, (x, y) => {
    const frame = pickAt(x, y);
    return frame && { key: frame.pick, points: frame.points };
  });
  // Keep the focused number in one place. Crossing the gap between a print and its action must
  // not switch the action to a different photograph.
  run.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    preferred = null;
    pointer = { x: e.clientX, y: e.clientY };
    const frame = pickAt(pointer.x, pointer.y);
    if (frame) showFrame(frame);
  }, { passive: true, signal });
  run.addEventListener('pointerleave', () => { pointer = null; }, { signal });
  const pick = (frame) => { if (frame && active) onPick?.(frame.pick.si, frame.pick.fi, frame.box); };
  open.addEventListener('click', () => pick(current), { signal });
  let press = null;
  run.addEventListener('pointerdown', (e) => {
    press = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, frame: pickAt(e.clientX, e.clientY) } : null;
  }, { passive: true, signal });
  run.addEventListener('pointercancel', () => { press = null; }, { signal });
  run.addEventListener('click', (e) => {
    const down = press;
    press = null;
    if (!down?.frame || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (hit?.pick === down.frame.pick) pick(hit);
  }, { signal });

  function hide() {
    frames = [];
    active = false;
    press = null;
    pointer = null;
    reveal(rail, false);
    showFrame(null);
    if (cap) cap.style.opacity = '0';
    skip?.classList.remove('is-on');
    reframe();
  }

  return {
    setMarks, paint, hide,
    get selection() { return current?.pick; },
    prefer(si, fi) { preferred = { si, fi, y: scrollY }; pointer = null; },
    dispose() { unbind(); hide(); rail.remove(); open.remove(); },
  };
}
