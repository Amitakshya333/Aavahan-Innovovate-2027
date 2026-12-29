import { test } from 'node:test'; import assert from 'node:assert/strict';
import { hours, clampPan, webglAllowed } from '../src/components/schedule/mapMath.js';

// Clamp a pan on the 16 x 9 table; -0 and 0 are the same offset.
const clamp = (over = {}) => {
  const p = clampPan({ rig: { tx: 0, tz: 0 }, pan: { tx: 0, tz: 0 }, dist: 12, fov: 35, aspect: 16 / 9, W: 16, H: 9, ...over });
  return { tx: p.tx + 0, tz: p.tz + 0 };
};

test('hours measures an event from its time range', () => {
  assert.equal(hours('10:00 AM - 1:00 PM'), 3);
  assert.equal(hours('11:30 AM - 12:30 PM'), 1);
  assert.equal(hours('9:00 AM - 9:10 AM'), 0.5);
  assert.equal(hours('6:00 PM'), 2);
  assert.equal(hours('To be announced'), 2);
});

test('the pan stays put when the whole table is in view', () => {
  assert.deepEqual(clamp({ dist: 40, pan: { tx: 3, tz: -2 } }), { tx: 0, tz: 0 });
});

test('a zoomed view can pan, but never past the table edge', () => {
  assert.deepEqual(clamp({ dist: 3, pan: { tx: 1, tz: 0.5 } }), { tx: 1, tz: 0.5 });
  const far = clamp({ dist: 3, pan: { tx: 50, tz: -50 } });
  assert.ok(far.tx > 0 && far.tx < 8);
  assert.ok(far.tz < 0 && far.tz > -4.5);
});

test('a palace near the edge is never pulled back by the clamp', () => {
  assert.deepEqual(clamp({ rig: { tx: 7.5, tz: 4 }, dist: 40 }), { tx: 0, tz: 0 });
});

test('?webgl=off turns the 3D table off', () => {
  assert.equal(webglAllowed('?webgl=off'), false);
  assert.equal(webglAllowed('?day=2'), true);
  assert.equal(webglAllowed(''), true);
});
