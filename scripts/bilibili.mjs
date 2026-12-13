// Fetch metadata once per video and keep each playable part independently.
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { ROOT } from './content.mjs';
import { cachedPart, parseBili, partKey, partMetadata, videoKey } from './bili-data.mjs';

const OUT = path.join(ROOT, '.cache');
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Referer: 'https://www.bilibili.com/',
  Accept: 'application/json, text/plain, */*',
};

async function writeAtomic(file, data) {
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(temp, data);
    await fs.rename(temp, file);
  } finally {
    await fs.rm(temp, {force: true});
  }
}

// Stop on a network outage or a rate limit, not on a single missing video.
let apiPaused = false;
async function getVideo(ref) {
  if (apiPaused) throw new Error('API paused for this build');
  const query = ref.bvid ? `bvid=${ref.bvid}` : `aid=${ref.aid}`;
  const response = await fetch(`https://api.bilibili.com/x/web-interface/view?${query}`,
    {headers: HEADERS, signal: AbortSignal.timeout(12000)}).catch(error => {
      apiPaused = true;
      throw error;
    });
  if (response.status === 412 || response.status === 429) apiPaused = true;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const {code, data} = await response.json();
  if (code === -412 || code === -352) apiPaused = true;
  if (code !== 0 || !data) throw new Error(`API code ${code}`);
  return data;
}

async function coverFor(bvid, pic) {
  if (!/^BV[0-9A-Za-z]{10}$/.test(bvid)) return null;
  const relative = `.cache/bili/${bvid}.jpg`;
  const file = path.join(ROOT, relative);
  try {
    if (pic) {
      const url = new URL(pic, 'https://www.bilibili.com');
      if (!['http:', 'https:'].includes(url.protocol) || !/\.(hdslb|biliimg)\.com$/i.test(url.hostname)) {
        throw new Error('unexpected cover URL');
      }
      url.protocol = 'https:';
      const response = await fetch(url.href, {headers: HEADERS, signal: AbortSignal.timeout(15000)});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      // Fully decode a small thumbnail to catch truncated files and error pages.
      await sharp(bytes, {failOn: 'warning'}).resize(1, 1).raw().toBuffer();
      await writeAtomic(file, bytes);
      return relative;
    }
  } catch (error) {
    console.warn(`bilibili cover ${bvid}: ${error.message}`);
  }
  const saved = await fs.stat(file).catch(() => null);
  return saved?.isFile() && saved.size > 0 ? relative : null;
}

const {films = []} = JSON.parse(await fs.readFile(path.join(ROOT, 'content/films.json'), 'utf8'));
const manifest = path.join(OUT, 'bili.json');
await fs.mkdir(path.join(OUT, 'bili'), {recursive: true});
let old = {};
try { old = JSON.parse(await fs.readFile(manifest, 'utf8')); } catch { /* no usable cache */ }

const parts = new Map();
for (const film of films) {
  const ref = parseBili(film.bvid);
  if (!ref) continue;
  const key = partKey(ref);
  parts.set(key, {ref, needsCover: !film.cover || parts.get(key)?.needsCover});
}
const out = {};
const videos = new Map();
const covers = new Map();
for (const [key, {ref, needsCover}] of parts) {
  const id = videoKey(ref);
  let meta, data;
  try {
    if (!videos.has(id)) videos.set(id, getVideo(ref));
    data = await videos.get(id);
    meta = partMetadata(data, ref);
    console.log(`bilibili: ${key} ok`);
  } catch (error) {
    meta = cachedPart(old, ref);
    data = null;
    console.warn(`bilibili: ${key} unavailable (${error.message}), using ${meta ? 'cache' : 'local fields'}`);
  }
  if (!meta) continue;
  if (needsCover) {
    if (!covers.has(meta.bvid)) covers.set(meta.bvid, coverFor(meta.bvid, data?.pic));
    meta.cover = await covers.get(meta.bvid);
  } else {
    meta.cover = null;
  }
  out[key] = meta;
}
await writeAtomic(manifest, JSON.stringify(out, null, 1));
