import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import sharp from 'sharp';
import { parseBili } from '../scripts/content.mjs';

const bv = 'BV10abc12345';
const video = {
  bvid: bv, aid: 42, cid: 11, title: 'API title', pic: 'https://i0.hdslb.com/cover.jpg',
  pages: [{page: 1, cid: 11, duration: 90}, {page: 2, cid: 22, duration: 30}],
};
const part = p => ({bvid: `https://www.bilibili.com/video/${bv}?p=${p}`});
const image = await sharp({create: {width: 2, height: 2, channels: 3, background: 'blue'}}).jpeg().toBuffer();

// Exercise the real build script and the two language readers in an isolated site.
async function site(t, films) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'bili-'));
  const originalFetch = globalThis.fetch;
  t.after(async () => {
    globalThis.fetch = originalFetch;
    await fs.rm(root, {recursive: true, force: true});
  });
  await fs.cp(new URL('../scripts/', import.meta.url), path.join(root, 'scripts'), {recursive: true});
  await fs.symlink(fileURLToPath(new URL('../node_modules/', import.meta.url)), path.join(root, 'node_modules'), 'junction');
  await fs.mkdir(path.join(root, 'content/series'), {recursive: true});
  await fs.writeFile(path.join(root, 'content/films.json'), JSON.stringify({films}));
  await fs.writeFile(path.join(root, 'content/settings.json'), '{}');
  const script = name => pathToFileURL(path.join(root, 'scripts', name)).href;
  const {loadContent} = await import(script('content.mjs'));
  const calls = [];
  let run = 0;
  async function refresh({data = video, cover = image, offline = false, status = 200} = {}) {
    globalThis.fetch = async url => {
      calls.push(String(url));
      if (offline) throw new Error('offline');
      if (status !== 200) return new Response('rate limited', {status});
      return String(url).includes('/view?')
        ? Response.json({code: 0, data})
        : new Response(cover, {headers: {'Content-Type': 'image/jpeg'}});
    };
    await import(script('bilibili.mjs') + '?run=' + ++run);
    return (await loadContent('zh')).films;
  }
  return {refresh, loadContent, root, calls};
}

test('embed codes preserve escaped page parameters and reject impossible part numbers', () => {
  assert.equal(parseBili(`<iframe src="//player.bilibili.com/player.html?bvid=${bv}&amp;page=2">`).p, 2);
  assert.equal(parseBili(`${bv}?p=0`), null);
  assert.equal(parseBili(`${bv}?p=9999999999999999999`), null);
});

test('distinct parts keep their own cid and duration with one request per video and cover', async t => {
  const {refresh, loadContent, calls} = await site(t, [part(1), part(2), part(2)]);
  const films = await refresh();
  assert.deepEqual(films.map(f => [f.p, f.cid, f.meta.duration]), [[1, 11, 90], [2, 22, 30], [2, 22, 30]]);
  assert.deepEqual((await loadContent('en')).films.map(f => f.cid), [11, 22, 22]);
  assert.equal(calls.length, 2);
  assert.ok(films.every(f => f.src === `.cache/bili/${bv}.jpg`));
});

test('a missing part cannot inherit the first part or overwrite a previous good result', async t => {
  const {refresh} = await site(t, [part(2), {...part(3), title_zh: 'Manual'}]);
  const first = await refresh();
  assert.equal(first[1].cid, '');
  assert.equal(first[1].title, 'Manual');
  const second = await refresh({data: {...video, pages: video.pages.slice(0, 1)}});
  assert.deepEqual(second.map(f => f.cid), [22, '']);
});

test('admin covers skip the CDN and take precedence while API outages retain part metadata', async t => {
  const {refresh, calls} = await site(t, [{bvid: 'av42?page=2', cover: 'local.jpg', title_zh: 'Manual'}]);
  const first = await refresh();
  assert.equal(calls.length, 1);
  assert.equal(first[0].src, 'content/films/local.jpg');
  assert.equal(first[0].title, 'Manual');
  assert.equal((await refresh({offline: true}))[0].cid, 22);
});

test('a corrupt CDN reply cannot replace a good cover, and missing files are dropped on fallback', async t => {
  const {refresh, root} = await site(t, [part(1)]);
  const [film] = await refresh();
  const file = path.join(root, film.src);
  await refresh({cover: '<html>error</html>'});
  assert.deepEqual(await fs.readFile(file), image);
  await fs.unlink(file);
  assert.equal((await refresh({offline: true}))[0].src, null);
});

test('legacy single-key cache entries apply only to their original part', async t => {
  const {refresh, root} = await site(t, [part(1), part(2)]);
  await fs.mkdir(path.join(root, '.cache'));
  await fs.writeFile(path.join(root, '.cache/bili.json'), JSON.stringify({[bv]: {bvid: bv, p: 2, cid: 22}}));
  assert.deepEqual((await refresh({offline: true})).map(f => f.cid), ['', 22]);
});

test('mismatched metadata does not get attributed to the requested video', async t => {
  const {refresh} = await site(t, [part(1)]);
  const [film] = await refresh({data: {...video, bvid: 'BV99asdf1234'}});
  assert.equal(film.cid, '');
  assert.equal(film.bvid, bv);
});

test('upstream request limits stop further API calls for this build, preserving local fields', async t => {
  const {refresh, calls} = await site(t, [{...part(1), title_zh: 'One'}, {bvid: 'av43', title_zh: 'Two'}]);
  for (const status of [412, 429]) {
    calls.length = 0;
    const films = await refresh({status});
    assert.equal(calls.length, 1);
    assert.deepEqual(films.map(f => f.title), ['One', 'Two']);
  }
});
