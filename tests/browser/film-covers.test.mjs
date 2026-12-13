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

test('a local still produces independent offline covers without modifying the source', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'portfolio covers-'));
  t.after(() => fs.rm(root, {recursive: true, force: true}));
  await fs.cp(new URL('../../scripts/', import.meta.url), path.join(root, 'scripts'), {recursive: true});
  await fs.symlink(fileURLToPath(new URL('../../node_modules/', import.meta.url)), path.join(root, 'node_modules'), 'junction');
  const dir = path.join(root, 'content/films');
  await fs.mkdir(dir, {recursive: true});
  const still = await sharp({create: {width: 64, height: 36, channels: 3, background: '#305070'}}).jpeg().toBuffer();
  await fs.writeFile(path.join(dir, 'still.jpg'), still);
  await fs.writeFile(path.join(root, 'content/settings.json'), JSON.stringify({name: 'A & B', name_zh: '映像'}));
  const write = films => fs.writeFile(path.join(root, 'content/films.json'), JSON.stringify({films}));
  const generate = () => run(process.execPath, ['scripts/film-covers.mjs'], {cwd: root});
  const films = [1, 2].map(p => ({
    bvid: 'https://www.bilibili.com/video/BV10abc12345/?p=' + p,
    still: 'still.jpg', show_zh: '第' + p + '部', city_en: 'Studio', date: '2026',
  }));
  await write(films);
  await generate();
  const names = ['BV10abc12345.jpg', 'BV10abc12345-p2.jpg'];
  const covers = await Promise.all(names.map(name => fs.readFile(path.join(dir, name))));
  for (const bytes of covers) {
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.format, 'jpeg');
    assert.equal(meta.width, 1920);
    assert.equal(meta.height, 1080);
  }
  assert.ok(!covers[0].equals(covers[1]));
  assert.ok(still.equals(await fs.readFile(path.join(dir, 'still.jpg'))));

  await write([films[0], {still: names[0]}]);
  await assert.rejects(generate(), /would overwrite a source still/);
  await write([{...films[0], still: names[0]}]);
  await assert.rejects(generate(), /would overwrite a source still/);
  assert.ok(covers[0].equals(await fs.readFile(path.join(dir, names[0]))));
});
