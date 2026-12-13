// Makes a cover for each film in content/films.json: its still (a frame from the film) with the city, the date and
// the show set over it in the site's own type and colours, so every cover says where and when at a glance.
// Writes content/films/<id>[-pN].jpg at 1920×1080. Part numbers keep different cuts apart.
//   npm run covers            every film that has a still
//   npm run covers -- BV1...  only the films named
// A film without a still keeps whatever cover it has (for example one uploaded in the admin).
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright';
import { ROOT, resolveImage, parseBili } from './content.mjs';
import { videoKey } from './bili-data.mjs';

const only = process.argv.slice(2);
const { films = [] } = JSON.parse(await fs.readFile(path.join(ROOT, 'content/films.json'), 'utf8'));
const { edge_code: edge = 'FILM 400', name = 'Studio', name_zh = '' } = JSON.parse(await fs.readFile(path.join(ROOT, 'content/settings.json'), 'utf8'));
// Provide only bundled Fontsource styles and font files to an offline browser.
// No file:// navigation, temporary HTML, web server or third-party requests.
const font = file => `https://fonts.invalid/${file}`;
async function loadFont(route) {
  const {origin, pathname} = new URL(route.request().url());
  const allowed = /^\/(noto-serif-sc|anton|barlow-condensed)\/(?:(400|500)\.css|files\/[a-z0-9-]+\.woff2?)$/;
  if (origin !== 'https://fonts.invalid' || !allowed.test(pathname)) return route.abort();
  const file = path.join(ROOT, 'node_modules/@fontsource', pathname);
  return route.fulfill({path: file, headers: {'Access-Control-Allow-Origin': '*'}});
}
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const page = (f, n, still) => `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${font('noto-serif-sc/500.css')}"><link rel="stylesheet" href="${font('noto-serif-sc/400.css')}">
<link rel="stylesheet" href="${font('anton/400.css')}"><link rel="stylesheet" href="${font('barlow-condensed/500.css')}">
<style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 1920px; height: 1080px; overflow: hidden; background: #151517; color: #E7E2D7; }
  .still { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* darkened from the lower left, where the words sit, and a little along the top for the edge code */
  .shade { position: absolute; inset: 0; background:
    linear-gradient(to top, rgba(14,12,11,.9) 0%, rgba(14,12,11,.55) 34%, rgba(14,12,11,0) 62%),
    linear-gradient(to right, rgba(14,12,11,.55) 0%, rgba(14,12,11,0) 55%),
    linear-gradient(to bottom, rgba(14,12,11,.55) 0%, rgba(14,12,11,0) 16%); }
  .edge { position: absolute; top: 46px; left: 96px; right: 96px; display: flex; justify-content: space-between;
    font: 500 30px "Barlow Condensed", sans-serif; letter-spacing: .2em; color: #D99A5B; }
  .edge b { font-weight: 500; color: #E7E2D7; letter-spacing: .26em; }
  .words { position: absolute; left: 96px; bottom: 92px; right: 96px; }
  .city { display: flex; align-items: baseline; gap: 36px; }
  .zh { font: 500 210px/1 "Noto Serif SC", serif; letter-spacing: .06em; }
  .en { font: 500 52px "Barlow Condensed", sans-serif; letter-spacing: .32em; color: #E7E2D7; opacity: .85; }
  .when { display: flex; align-items: baseline; gap: 34px; margin-top: 30px; }
  .date { font: 400 120px/1 Anton, sans-serif; letter-spacing: .03em; }
  .show { font: 500 64px "Noto Serif SC", serif; letter-spacing: .08em; }
  .show i { font: 500 40px "Barlow Condensed", sans-serif; font-style: normal; letter-spacing: .2em; margin-left: 18px; opacity: .8; }
  .kind { display: inline-block; margin-top: 34px; padding: 10px 22px 12px; background: #A93A2A; color: #F3EEE4;
    font: 400 38px "Noto Serif SC", serif; letter-spacing: .1em; }
  .kind i { font: 500 32px "Barlow Condensed", sans-serif; font-style: normal; letter-spacing: .2em; margin-left: 18px; text-transform: uppercase; }
</style></head><body>
<img class="still" src="data:image/png;base64,${still}" alt="">
<div class="shade"></div>
<div class="edge"><span>${esc(edge)} ▸ ${String(n).padStart(2, '0')}</span><b>${esc([name_zh, name].filter(Boolean).join(' · '))}</b></div>
<div class="words">
  <div class="city"><span class="zh">${esc(f.city_zh)}</span><span class="en">${esc((f.city_en || '').toUpperCase())}</span></div>
  <div class="when"><span class="date">${esc(f.date)}</span>${f.show_zh ? `<span class="show">${esc(f.show_zh)}<i>${esc((f.show_en || '').toUpperCase())}</i></span>` : ''}</div>
  ${f.kind_zh ? `<div class="kind">${esc(f.kind_zh)}<i>${esc(f.kind_en)}</i></div>` : ''}
</div></body></html>`;

const jobs = [];
const inputs = new Set();
for (const [i, f] of films.entries()) {
  if (!f.still) continue;
  const still = resolveImage(f.still, 'content/films');
  if (!still) continue;
  const file = path.join(ROOT, still);
  inputs.add(file.toLowerCase());
  const ref = parseBili(f.bvid);
  if (!ref || (only.length && !only.includes(f.bvid) && !only.includes(videoKey(ref)))) continue;
  if (await fs.realpath(file) !== file) throw new Error('Use a local image for the film still');
  const key = videoKey(ref) + (ref.p > 1 ? `-p${ref.p}` : '');
  jobs.push({f, i, file, out: path.join(ROOT, 'content/films', `${key}.jpg`)});
}

if (jobs.length) {
  // Check every output before writing the first one, including collisions with
  // another part's input. Keep the original picture and fail with a clear hint.
  const dir = path.join(ROOT, 'content/films');
  if (await fs.realpath(dir) !== dir) throw new Error('The covers directory must be local');
  for (const {out} of jobs) {
    if (inputs.has(out.toLowerCase())) throw new Error(`${path.basename(out)} would overwrite a source still. Rename the still first.`);
  }
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({offline: true, viewport: {width: 1920, height: 1080}});
    await tab.route('**/*', loadFont);
    for (const {f, i, file, out} of jobs) {
      const still = await sharp(file).rotate().resize(1920, 1080, {fit: 'cover'}).png().toBuffer();
      await tab.setContent(page(f, i + 1, still.toString('base64')));
      await tab.evaluate(async () => {
        await Promise.all([...document.images].map(im => im.decode()));
        await document.fonts.ready;
        if (!document.fonts.size || [...document.fonts].some(font => font.status === 'error')) {
          throw new Error('Could not load the bundled cover fonts');
        }
      });
      const bytes = await tab.screenshot({type: 'jpeg', quality: 88});
      const temp = `${out}.${randomUUID()}.tmp`;
      try {
        await fs.writeFile(temp, bytes, {flag: 'wx'});
        await fs.rename(temp, out);
      } finally {
        await fs.rm(temp, {force: true});
      }
      console.log(`covers: ${path.relative(ROOT, out)}`);
    }
  } finally {
    await browser.close();
  }
}
console.log(`covers: ${jobs.length} made`);
