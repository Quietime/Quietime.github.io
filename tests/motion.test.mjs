import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { Spring, STEP, frameTime } from '../site/src/physics/spring.js';
import { CameraTrack, clearPrint, rowTravel, centredPrint } from '../site/src/physics/camera.js';
import { Letter } from '../site/src/physics/letter.js';
import { advancePrint, flowAcceleration, flowSpeed, printAtRest } from '../site/src/physics/pendulum.js';
import { Autofocus, labelPoint, rectangle } from '../site/src/physics/autofocus.js';
import { project, frameAt, centralFrame, bounds, roomLens } from '../site/src/scene/framing.js';
import { printRect } from '../site/src/parts/loupe.js';
import { palette } from '../site/src/sky/astro.js';
import { paperInk } from '../site/src/sky/contrast.js';

const close = (a, b, epsilon = 1e-8) => assert.ok(Math.abs(a - b) <= epsilon, `${a} vs ${b}`);

test('the masthead, secondary copy and actions keep their contrast as the paper changes at twilight', () => {
  const relative = (rgb) => rgb.reduce((sum, byte, i) => {
    const c = Math.floor(byte) / 255;
    const linear = c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92;
    return sum + linear * [0.2126, 0.7152, 0.0722][i];
  }, 0.05);
  for (const rising of [true, false]) {
    for (let angle = -18; angle <= 16; angle += 0.25) {
      const { paper } = palette(angle, rising);
      const { ink, sub, accent } = paperInk(paper);
      for (const colour of [ink, sub, accent]) {
        const fg = relative(colour.slice(1).match(/../g).map((hex) => Number.parseInt(hex, 16)));
        const bg = relative(paper);
        assert.ok(Math.max(fg, bg) / Math.min(fg, bg) >= 4.5, `${colour} at ${angle}°`);
      }
    }
  }
});

test('a spring retains position and velocity across different display rates and target reversals', () => {
  for (const zeta of [0.35, 0.99999, 1, 1.00001, 1.8]) {
    function run(rate) {
      const s = new Spring({ freq: 2.3, zeta, value: -1 });
      s.v = 7;
      for (let i = 1; i <= rate; i++) s.track(1 / rate, -1 + i * 4 / rate);
      for (let i = 1; i <= rate; i++) s.track(1 / rate, 3 - i * 5 / rate);
      return s;
    }
    const ref = run(240);
    for (const fps of [7, 15, 30, 60, 90, 120, 144]) {
      const s = run(fps);
      close(s.x, ref.x);
      close(s.v, ref.v);
      s.step(0, 50);
      close(s.x, ref.x);
      close(s.v, ref.v);
    }
  }
  const critical = new Spring({ freq: 1, zeta: 1 });
  close(critical.step(0.2, 1), 1 - (1 + 0.4 * Math.PI) * Math.exp(-0.4 * Math.PI));
  const large = new Spring({ freq: 16, zeta: 40 });
  assert.ok(Number.isFinite(large.step(frameTime(60000, 0), 3)));
  assert.throws(() => new Spring({ freq: 0 }), RangeError);
});

test('camera stops are monotone, survive cuts and clear a partial dissolve without shifting an entire row', () => {
  const track = new CameraTrack();
  assert.equal(track.follow(40, 0, true), 40);
  assert.equal(track.moving, false);
  track.follow(0, 0.02, false);
  assert.ok(track.moving);
  for (let i = 0; i < 160; i++) track.follow(0, 1 / 60, false);
  assert.equal(track.moving, false);
  assert.equal(track.v, 0);
  let last = -1;
  for (let i = 0; i <= 1000; i++) {
    const d = i * 2.7 / 100, val = rowTravel(d, 2.7);
    if (i % 100 === 0) close(val, d);
    assert.ok(val > last);
    last = val;
    for (const near of [1.55, 2.4]) {
      const z = 4 - val;
      const result = clearPrint(z, 0, 2.7, near, near + 0.8);
      assert.ok(Math.abs(result - z) <= 0.400001);
      close(result, clearPrint(result, 0, 2.7, near, near + 0.8));
    }
  }
});

test('the lens centres a requested side print and returns to the aisle over exactly one row', () => {
  for (const x of [-1.66, 0, 1.66]) {
    close(centredPrint(x, 0, 2.7), x);
    for (const sign of [-1, 1]) {
      close(centredPrint(x, sign * 1.35, 2.7), x / 2);
      close(centredPrint(x, sign * 2.7, 2.7), 0);
      close(centredPrint(x, sign * 5, 2.7), 0);
      close(centredPrint(x, sign * 0.00001, 2.7), x);
    }
  }
  assert.equal(roomLens(0.96).narrow, true);
  for (const aspect of [1.05, 1.2, 1.5, 1.8, 2.1]) {
    const lens = roomLens(aspect);
    assert.equal(lens.narrow, false);
    assert.ok(4 * aspect * Math.tan(lens.fov * Math.PI / 360) >= 2.45 - 1e-8);
  }
});

test('abrupt changes in air flow leave the prints finite, bounded and able to sleep', () => {
  for (const L of [0.24, 0.475, 0.9]) {
    const k2 = L ** 2 / 3, w = Math.sqrt(9.8 * L / (k2 + L * L));
    const it = { L, k2, wTh: w, wPh: w * 0.8, th: 0, thv: 0, phi0: -0.4, ph: -0.4, phv: 0, f: 1, p: 0.2 };
    let last = 0;
    for (let i = 0; i < 18 / STEP; i++) {
      const v = flowSpeed(i < 480 ? 1000 * Math.sin(i / 40) : 0);
      advancePrint(it, STEP, v, flowAcceleration(v - last, STEP), STEP * i);
      assert.ok(Math.abs(it.th) < 0.7 && Math.abs(it.ph - it.phi0) < 0.6);
      last = v;
    }
    assert.ok(printAtRest(it));
  }
});

test('a single long brush and the same stroke split into many events carry similar momentum', () => {
  function sweep(count) {
    const letter = new Letter();
    for (let i = 0; i < count; i++) letter.push(-120 + i * 240 / count, 35, 240 / count, 0, 180);
    return letter;
  }
  const coarse = sweep(1), fine = sweep(120);
  assert.ok(fine.horizontal.v > 0 && fine.angle.v < 0);
  close(coarse.horizontal.v, fine.horizontal.v, 1);
  close(coarse.angle.v, fine.angle.v, 0.005);
  for (let i = 0; i < 3 / STEP; i++) fine.step(STEP);
  assert.equal(fine.step(STEP), false);
  assert.deepEqual(fine.offset(2), { x: 0, y: 0, a: 0 });
});

test('focus does not confirm a sliding, resizing or newly selected photograph', () => {
  const af = new Autofocus(), key = {};
  const at = (y, h, id = key) => af.step(id, rectangle(10, y, 300, h), 4, 1 / 60);
  for (let i = 0; i < 60; i++) { at(i, 150); assert.equal(af.locked, false); }
  for (let i = 0; i < 30; i++) at(60, 150);
  assert.equal(af.locked, true);
  at(60, 145);
  assert.equal(af.locked, false);
  for (let i = 0; i < 30; i++) at(60, 145);
  assert.equal(af.locked, true);
  at(60, 145, {});
  assert.equal(af.locked, false);
  for (const box of [{ x: -80, y: -200, w: 400, h: 200 }, { x: 315, y: 475, w: 60, h: 90 }]) {
    const pos = labelPoint(box, 92, 26, 320, 480, true);
    assert.ok(pos.x >= 7 && pos.x + 92 <= 313 && pos.y >= 7 && pos.y + 26 <= 473);
  }
});

test('projected print excludes the empty corners and an opaque leader occludes the row behind it', () => {
  const camera = new PerspectiveCamera(60, 1, 0.1, 20);
  camera.position.z = 4;
  camera.updateMatrixWorld();
  const vertices = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, y]) => new Vector3(x, y, 0));
  const print = { ...project(vertices, camera, 600, 600), pick: { si: 1, fi: 2 } };
  assert.equal(frameAt([print], 300, 300), print);
  assert.equal(frameAt([print], 180, 180), null);
  const points = rectangle(160, 160, 280, 280);
  const slate = { points, box: bounds(points), pick: null };
  assert.equal(frameAt([slate, print], 300, 300), null);
  assert.equal(centralFrame([slate, print], 300, 300), null);
  assert.equal(project(vertices.map((v) => v.setZ(8)), camera, 600, 600), null);
});

test('the contact sheet loupe follows the contained pixels of vertical and panoramic frames', () => {
  const rect = { left: 10, top: 20, width: 300, height: 200 };
  assert.deepEqual(printRect(rect, 0.5), { x: 110, y: 20, w: 100, h: 200 });
  assert.deepEqual(printRect(rect, 3), { x: 10, y: 70, w: 300, h: 100 });
});
