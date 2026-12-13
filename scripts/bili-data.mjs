// One Bilibili video can have multiple independently playable parts.
const BV = /^BV[0-9A-Za-z]{10}$/;
const positive = n => Number.isSafeInteger(n) && n > 0;

export function parseBili(raw) {
  const s = String(raw || '').trim().replaceAll('&amp;', '&');
  const bv = s.match(/BV[0-9A-Za-z]{10}(?![0-9A-Za-z])/);
  const av = s.match(/(?:[?&]aid=|\bav)(\d+)/i);
  const page = s.match(/[?&](?:p|page)=([^&#"'\s<>]*)/i)?.[1] ?? '1';
  const p = Number(page);
  if (!/^\d+$/.test(page) || !positive(p)) return null;
  if (bv) return { bvid: bv[0], aid: null, p };
  if (av && positive(Number(av[1]))) return { bvid: null, aid: av[1], p };
  return null;
}

export const videoKey = ref => ref.bvid || `av${ref.aid}`;
export const partKey = ref => ref.p === 1 ? videoKey(ref) : `${videoKey(ref)}:p${ref.p}`;

export function cachedPart(cache, ref) {
  // Older manifests stored the last requested part under the bare BV / av key.
  const meta = cache?.[partKey(ref)] ?? cache?.[videoKey(ref)];
  if (!meta || (meta.p ?? 1) !== ref.p || !positive(meta.cid)) return null;
  if (ref.bvid ? meta.bvid !== ref.bvid : String(meta.aid) !== ref.aid) return null;
  return meta;
}

export function partMetadata(data, ref) {
  if (!BV.test(data.bvid) || (ref.bvid ? data.bvid !== ref.bvid : String(data.aid) !== ref.aid)) {
    throw new Error('video ID mismatch');
  }
  const pages = Array.isArray(data.pages) ? data.pages : [];
  const page = pages.find(item => item.page === ref.p);
  const cid = page?.cid ?? (ref.p === 1 && !pages.length ? data.cid : null);
  if (!positive(cid)) throw new Error(`part ${ref.p} unavailable`);
  return {
    bvid: data.bvid, aid: data.aid, cid, p: ref.p,
    title: data.title, desc: data.desc, owner: data.owner?.name || '',
    duration: page?.duration ?? (pages.length <= 1 ? data.duration : 0) ?? 0,
    pubdate: data.pubdate || 0,
    views: data.stat?.view ?? null, likes: data.stat?.like ?? null, danmaku: data.stat?.danmaku ?? null,
    cover: null,
  };
}
