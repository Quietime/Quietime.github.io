import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';

const run = promisify(execFile);
const settings = {
  name: 'Field Notes', name_zh: '光影', url: 'https://example.org/',
  description_zh: '作品集', description_en: 'A collection of photographs.',
  studio_lat: null, studio_lon: null, email: '', music_on: false,
};

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'portfolio test-'));
  t.after(() => fs.rm(root, {recursive: true, force: true}));
  await fs.cp(new URL('../scripts/', import.meta.url), path.join(root, 'scripts'), {recursive: true});
  await fs.symlink(fileURLToPath(new URL('../node_modules/', import.meta.url)), path.join(root, 'node_modules'), 'junction');
  for (const dir of ['content/series', 'content/uploads', 'site/public']) {
    await fs.mkdir(path.join(root, dir), {recursive: true});
  }
  const json = (file, value) => fs.writeFile(path.join(root, file), JSON.stringify(value));
  const read = file => fs.readFile(path.join(root, file), 'utf8');
  const build = async () => {
    for (const name of ['validate', 'images', 'generate']) {
      await run(process.execPath, [path.join(root, 'scripts', name + '.mjs')], {cwd: root});
    }
  };
  await json('content/settings.json', settings);
  await json('content/films.json', {films: []});
  return {root, json, read, build};
}

test('an empty site has no assumed location, live contact form or empty 3D reel', async t => {
  const {read, build} = await fixture(t);
  await build();
  for (const suffix of ['', '.en']) {
    const home = await read('site/index' + suffix + '.html');
    assert.match(home, /FIELD NOTES/);
    assert.match(home, /<i>光<\/i><i>影<\/i>/);
    assert.doesNotMatch(home, /data-run|id="qt-scene"/);
    assert.match(home, /"lat":null/);
    assert.match(home, /"lon":null/);
    const contact = await read('site/contact' + suffix + '.html');
    assert.match(contact, /data-contact-unconfigured/);
    assert.doesNotMatch(contact, /<form|mailto:/);
    for (const key of ['works', 'gallery', 'films', 'about']) {
      assert.match(await read('site/' + key + suffix + '.html'), /class="portfolio-empty"/);
    }
  }
});

test('publishing a series then returning it to draft retires pages, photos, audio and email', async t => {
  const {root, json, read, build} = await fixture(t);
  const series = 'content/series/test-roll';
  await fs.mkdir(path.join(root, series));
  await sharp({create: {width: 32, height: 24, channels: 3, background: 'grey'}})
    .jpeg().toFile(path.join(root, series, 'frame.jpg'));
  await fs.writeFile(path.join(root, 'content/uploads/test.mp3'), 'test bytes');
  const roll = {title_zh: '测试', title_en: 'A test roll', frames: [{image: 'frame.jpg'}]};
  await json(series + '/index.json', roll);
  await json('content/settings.json', {...settings, email: 'info@example.org', music_on: true, music_file: 'test.mp3'});
  await build();
  assert.match(await read('site/contact.en.html'), /<form/);
  assert.match(await read('site/series-test-roll.en.html'), /A test roll/);
  assert.match(await read('site/index.html'), /data-run/);
  assert.equal(await read('site/public/media/music.mp3'), 'test bytes');
  const photo = Object.values(JSON.parse(await read('.cache/photos.json')))[0];
  const file = `site/public/${photo.dir}/${photo.base}-${photo.fallback}.jpg`;
  await fs.access(path.join(root, file));
  await json(series + '/index.json', {...roll, draft: true});
  await json('content/settings.json', settings);
  await build();
  for (const old of [file, 'site/public/media/music.mp3', 'site/series-test-roll.html', 'site/series-test-roll.en.html']) {
    await assert.rejects(fs.access(path.join(root, old)), {code: 'ENOENT'});
  }
  assert.doesNotMatch(await read('site/public/sitemap.xml'), /test-roll/);
  assert.doesNotMatch(await read('site/index.html'), /info@example\.org/);
});

test('turning music off retires the audio even when the selected file is retained', async t => {
  const {root, json, read, build} = await fixture(t);
  const music = { ...settings, music_file: 'demo.mp3' };
  await fs.writeFile(path.join(root, 'content/uploads/demo.mp3'), 'demo');
  await json('content/settings.json', {...music, music_on: true});
  await build();
  assert.equal(await read('site/public/media/music.mp3'), 'demo');
  await json('content/settings.json', {...music, music_on: false});
  await build();
  await assert.rejects(fs.access(path.join(root, 'site/public/media/music.mp3')), {code: 'ENOENT'});
  assert.equal(await read('content/uploads/demo.mp3'), 'demo');
  assert.deepEqual(JSON.parse(await read('.cache/media.json')), {});
});

test('media references must stay in the current entry or the shared uploads folder', async t => {
  const {root, json, build} = await fixture(t);
  const series = 'content/series/first-roll';
  await fs.mkdir(path.join(root, series));
  for (const image of ['../../../private/photo.jpg', '/content/series/other-draft/photo.jpg', '..\\..\\private\\photo.jpg']) {
    await json(series + '/index.json', {title_zh: '测试', frames: [{image}]});
    await assert.rejects(build(), /Media for content\/series\/first-roll/);
  }
  await sharp({create: {width: 24, height: 16, channels: 3, background: 'white'}})
    .jpeg().toFile(path.join(root, 'content/uploads/public.jpg'));
  await json(series + '/index.json', {title_zh: '测试', frames: [{image: '/content/uploads/public.jpg'}]});
  await build();
});

test('validation rejects partial coordinates and credentials embedded in a public site address', async t => {
  const {json, build} = await fixture(t);
  await json('content/settings.json', {...settings, studio_lat: 0});
  await assert.rejects(build(), /configure both/);
  await json('content/settings.json', {...settings, url: 'https://user:password@example.org/'});
  await assert.rejects(build(), /url must be/);
});

test('site checks respect Pages subdirectories and detect omitted, duplicate and unrelated sitemap URLs', async t => {
  const {root, json, read, build} = await fixture(t);
  const url = 'https://example.org/portfolio/';
  await json('content/settings.json', {...settings, url});
  await build();
  const site = path.join(root, 'site');
  const dist = path.join(root, 'dist');
  await fs.cp(path.join(site, 'public'), dist, {recursive: true});
  for (const page of (await fs.readdir(site)).filter(name => name.endsWith('.html'))) {
    await fs.copyFile(path.join(site, page), path.join(dist, page));
  }
  await fs.mkdir(path.join(dist, 'assets'));
  await fs.mkdir(path.join(dist, 'src'));
  await fs.writeFile(path.join(dist, 'src/main.js'), '');
  const check = () => run(process.execPath, [path.join(root, 'scripts/check-site.mjs')], {cwd: root});
  await check();
  assert.match(await read('dist/robots.txt'), /Disallow: \/portfolio\/admin\//);
  const original = await read('dist/sitemap.xml');
  const loc = '<loc>' + url + 'works.html</loc>';
  for (const replacement of ['', loc + loc, '<loc>https://example.org/works.html</loc>']) {
    await fs.writeFile(path.join(dist, 'sitemap.xml'), original.replace(loc, replacement));
    await assert.rejects(check(), /sitemap.xml/);
  }
});
