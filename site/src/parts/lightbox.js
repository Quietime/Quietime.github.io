// The photo viewer (PhotoSwipe) with the film-strip caption, for the series pages and the gallery.
import { root, reduce, $, U, lenis } from '../core.js';
import { reframe } from './focus.js';
import { isolateLayer } from './layer.js';
import PhotoSwipeLightbox from 'photoswipe/lightbox';

export default function photoLightbox(gallery, children) {
  const edgeCode = ($('[data-edge]')?.firstChild?.textContent || 'QUIETIME 400').trim();
  const lightbox = new PhotoSwipeLightbox({
    gallery,
    children,
    pswpModule: () => import('photoswipe'),
    bgOpacity: 0.97,
    showHideAnimationType: reduce ? 'none' : 'zoom',
    paddingFn: ({ x, y }) => ({
      top: y < 480 ? 44 : 65, bottom: y < 480 ? 48 : x < 600 ? 108 : 90,
      left: x < 600 ? 10 : 24, right: x < 600 ? 10 : 24,
    }),
    wheelToZoom: false,
    zoom: false,
    initialZoomLevel: (z) => Math.min(z.panAreaSize.x / z.elementSize.x, z.panAreaSize.y / z.elementSize.y),
    secondaryZoomLevel: 1.6,
    maxZoomLevel: 3,
    arrowPrevSVG: `<span class="pswp-t">${U.pswp?.prev || 'Previous'}</span>`,
    arrowNextSVG: `<span class="pswp-t">${U.pswp?.next || 'Next'}</span>`,
    closeSVG: `<span class="pswp-t">${U.pswp?.close || 'Close'}</span>`,
    closeTitle: U.pswp?.close, arrowPrevTitle: U.pswp?.prev, arrowNextTitle: U.pswp?.next,
    errorMsg: U.pswp?.error,
    indexIndicatorSep: ' / ',
  });
  lightbox.on('uiRegister', () => {
    lightbox.pswp.ui.registerElement({
      name: 'film-caption', order: 9, isButton: false, appendTo: 'root',
      onInit: (el, pswp) => {
        const render = () => {
          const a = pswp.currSlide?.data?.element;
          if (!a) return;
          const n = a.dataset.n || pswp.currIndex + 1;
          // Captions are text from the studio, including any literal brackets or ampersands.
          const text = (tag, value, cls = '') => {
            const node = document.createElement(tag);
            node.className = cls;
            node.textContent = value;
            return node;
          };
          const edge = text('span', edgeCode, 'edge');
          edge.append(text('i', '▸ ' + n), text('i', n + 'A'));
          el.replaceChildren(edge);
          for (const [cls, value] of [['pc-s', a.dataset.sname], ['pc-cap', a.dataset.cap], ['pc-exif', a.dataset.exif]]) {
            if (value) el.append(text('span', value, cls));
          }
          reframe();
        };
        pswp.on('change', render);
        render();
      },
    });
  });
  // opened from a print in the darkroom: zoom out of the print's box on screen instead of the hidden HTML thumbnail.
  // The box stands for the whole print, so the photograph is fitted into it at its own aspect ratio
  let from = null;
  lightbox.addFilter('thumbBounds', (tb, itemData, index) => {
    if (!from || index !== from.index) return tb?.w > 0 ? tb : undefined;
    const ar = (itemData.w && itemData.h) ? itemData.w / itemData.h : from.w / from.h;
    let w = from.w, h = w / ar;
    if (h > from.h) { h = from.h; w = h * ar; }
    return { x: from.x + (from.w - w) / 2, y: from.y + (from.h - h) / 2, w };
  });
  lightbox.openFrom = (index, box, opts) => { from = box ? { ...box, index } : null; return lightbox.loadAndOpen(index, opts); };
  // PhotoSwipe draws the buttons before it accepts a close or binds the keyboard. Hold one
  // action until it is ready, giving dismiss priority. Do not let the same click advance twice.
  let pending, restore, opener;
  const queue = (e, key) => {
    e.preventDefault();
    if (pending !== 'Escape') pending = key;
  };
  const openingKey = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || !['Escape', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    queue(e, e.key);
  };
  const openingClick = (e) => {
    const button = e.target.closest?.('.pswp__button:enabled');
    if (!button || !lightbox.pswp?.element?.contains(button)) return;
    if (button.classList.contains('pswp__button--close')) queue(e, 'Escape');
    else if (button.classList.contains('pswp__button--arrow--prev')) queue(e, 'ArrowLeft');
    else if (button.classList.contains('pswp__button--arrow--next')) queue(e, 'ArrowRight');
    else return;
    e.stopPropagation();
  };
  const releaseOpening = () => {
    document.removeEventListener('keydown', openingKey);
    document.removeEventListener('click', openingClick, true);
  };
  lightbox.on('beforeOpen', () => {
    opener = document.activeElement;
    pending = null;
    document.addEventListener('keydown', openingKey);
    document.addEventListener('click', openingClick, true);
    lenis?.stop();
    root.classList.add('pswp-open');
    reframe();
  });
  lightbox.on('bindEvents', () => {
    releaseOpening();
    const viewer = lightbox.pswp;
    if (pending === 'Escape') viewer.close();
    else if (pending === 'ArrowLeft') viewer.prev();
    else if (pending === 'ArrowRight') viewer.next();
  });
  lightbox.on('afterInit', () => {
    const el = lightbox.pswp?.element;
    if (el) {
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', U.pswp?.label || 'Photo viewer');
      restore = isolateLayer(el);
    }
  });
  lightbox.on('destroy', () => {
    releaseOpening();
    restore?.();
    restore = null;
    if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
    opener = null;
    from = null;
    root.classList.remove('pswp-open');
    lenis?.start();
    reframe();
  });
  lightbox.init();
  return lightbox;
}
