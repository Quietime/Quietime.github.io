// Reads everything the admin backend (Sveltia CMS) edits and resolves it for one language:
//   content/settings.json        site wording, contact, socials, about, music
//   content/films.json           Bilibili films
//   content/series/<slug>/index.json + the photos next to it
// Text fields carry a language suffix (title_zh, title_en). A missing translation
// falls back to Chinese, so a new language can be filled in gradually.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cachedPart, parseBili } from './bili-data.mjs';

export { parseBili };

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = async (p) => JSON.parse(await fs.readFile(path.join(ROOT, p), 'utf8'));

// Image values come either relative to the entry ("03.jpg") or from the repo root ("/content/films/x.jpg").
export function resolveImage(value, entryDir) {
  if (!value) return null;
  const v = String(value).trim();
  if (!v) return null;
  const rel = path.posix.normalize(v.startsWith('/') ? v.slice(1) : path.posix.join(entryDir, v));
  if (v.includes('\\') || v.includes('\0') || ![entryDir, 'content/uploads'].some(dir => rel.startsWith(dir + '/'))) {
    throw new Error(`Media for ${entryDir} must be in that folder or content/uploads`);
  }
  return rel;
}

// pick(obj, 'title', 'en') -> obj.title_en, then obj.title_zh, then obj.title
export const pick = (o, key, lang) => (o ? o[`${key}_${lang}`] || o[`${key}_zh`] || o[key] || '' : '');

export async function loadContent(lang = 'zh') {
  const S = await read('content/settings.json');
  let bili = {};
  try { bili = await read('.cache/bili.json'); } catch { /* no metadata yet */ }
  const { films = [] } = await read('content/films.json');
  const dirs = (await fs.readdir(path.join(ROOT, 'content/series'), { withFileTypes: true })).filter((d) => d.isDirectory());
  const series = [];
  for (const d of dirs) {
    const dir = `content/series/${d.name}`;
    let e;
    try { e = await read(`${dir}/index.json`); } catch { continue; }
    if (e.draft) continue;
    // pictures added one by one (with captions) come first, then any dropped in together in the bulk field
    const bulk = [].concat(e.bulk || []).filter(Boolean).map((image, k) => ({ image, layout: ['wide', 'right', 'left'][k % 3] }));
    const frames = [...(e.frames || []), ...bulk]
      .map((f) => ({ src: resolveImage(f.image, dir), caption: pick(f, 'caption', lang), layout: f.layout || 'right' }))
      .filter((f) => f.src);
    if (!frames.length) continue;
    series.push({
      slug: d.name,
      title: pick(e, 'title', lang) || d.name,
      sub: lang === 'en' ? e.title_zh || '' : e.title_en || '',
      order: Number(e.order ?? 100),
      statement: pick(e, 'statement', lang),
      meta: (e.meta || []).map((m) => [pick(m, 'k', lang), pick(m, 'v', lang)]).filter(([k, v]) => k && v),
      frames,
    });
  }
  series.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  const coordinate = value => {
    if (value == null || String(value).trim() === '') return null;
    return Number.isFinite(Number(value)) ? Number(value) : null;
  };
  const name = S.name?.trim() || 'Studio';
  const nameZh = S.name_zh?.trim() || '';
  return {
    site: {
      name, nameZh, title: [name, nameZh].filter(Boolean).join(' '),
      description: pick(S, 'description', lang),
      url: S.url || 'https://example.com/',
      statement: pick(S, 'statement', lang).split('\n').filter(Boolean),
      edgeCode: S.edge_code || 'FILM 400',
      samples: Boolean(S.samples),
    },
    // where the studio is: the title card shows the sky and weather there (sky/, hero.js)
    sky: {
      city: pick(S, 'studio_city', lang),
      lat: coordinate(S.studio_lat),
      lon: coordinate(S.studio_lon),
    },
    contact: {
      wechat: S.wechat || '', email: S.email || '', copyright: S.copyright || '',
      lede: pick(S, 'contact_lede', lang), formEndpoint: S.form_endpoint || '',
      qr: resolveImage(S.wechat_qr, 'content/uploads'),
      process: (S.process || []).map((p) => ({ title: pick(p, 'title', lang), text: pick(p, 'text', lang) })).filter((p) => p.title),
      faq: (S.faq || []).map((q) => ({ q: pick(q, 'q', lang), a: pick(q, 'a', lang) })).filter((q) => q.q),
    },
    music: {
      on: S.music_on === true,
      file: S.music_on === true && S.music_file ? resolveImage(S.music_file, 'content/uploads') : '',
      volume: Math.min(100, Math.max(5, Number(S.music_volume ?? 40))) / 100,
    },
    socials: (S.socials || []).filter((s) => s && s.label),
    homeTeaser: pick(S, 'home_teaser', lang),
    about: {
      intro: pick(S, 'about_intro', lang).split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean),
      services: (S.services || []).map((s) => [pick(s, 'title', lang), pick(s, 'text', lang)]).filter(([t]) => t),
    },
    films: films.map((f) => {
      const ref = parseBili(f.bvid);
      const meta = ref ? cachedPart(bili, ref) : null;
      return {
        ref, meta,
        bvid: meta?.bvid || ref?.bvid || '',
        aid: meta?.aid || ref?.aid || '',
        cid: meta?.cid || '',
        p: ref?.p || 1,
        title: pick(f, 'title', lang) || meta?.title || '',
        sub: lang === 'en' ? f.title_zh || '' : f.title_en || '',
        kind: pick(f, 'kind', lang),
        src: resolveImage(f.cover, 'content/films') || meta?.cover || null,
      };
    }),
    series,
  };
}
