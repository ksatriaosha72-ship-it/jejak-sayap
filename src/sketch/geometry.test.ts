import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWingKinematics,
  cubicBezierPoint,
  getBoilFrame,
  getSketchJitter,
  quadBezierPoint,
  seededHash,
} from './geometry';

test('seededHash is deterministic and stays in [0, 1)', () => {
  const a = seededHash(12, 4);
  const b = seededHash(12, 4);
  const c = seededHash(13, 4);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.ok(a >= 0 && a < 1);
});

test('getBoilFrame quantizes seconds to 12fps steps', () => {
  assert.equal(getBoilFrame(0, 12), 0);
  assert.equal(getBoilFrame(0.05, 12), 0);
  assert.equal(getBoilFrame(0.1, 12), 1);
  assert.equal(getBoilFrame(1.0, 12), 12);
  assert.equal(getBoilFrame(-2, 12), 0);
});

test('getSketchJitter stays within amplitude bounds', () => {
  for (let i = 0; i < 20; i++) {
    const jitter = getSketchJitter(i, i * 3, 1.5);
    assert.ok(Math.abs(jitter.x) <= 1.5);
    assert.ok(Math.abs(jitter.y) <= 1.5);
  }
});

test('bezier points evaluate endpoints cleanly', () => {
  const qStart = quadBezierPoint({ x: 10, y: 20 }, { x: 50, y: 0 }, { x: 90, y: 40 }, 0);
  const qEnd = quadBezierPoint({ x: 10, y: 20 }, { x: 50, y: 0 }, { x: 90, y: 40 }, 1);
  assert.deepEqual(qStart, { x: 10, y: 20 });
  assert.deepEqual(qEnd, { x: 90, y: 40 });

  const cMid = cubicBezierPoint(
    { x: 0, y: 0 },
    { x: 0, y: 100 },
    { x: 100, y: 100 },
    { x: 100, y: 0 },
    0.5,
  );
  assert.equal(cMid.x, 50);
  assert.equal(cMid.y, 75);
});

test('computeWingKinematics reduces flap amplitude during glide', () => {
  const flapping = computeWingKinematics(0.08, 3.2, 0.9, 0);
  const gliding = computeWingKinematics(0.08, 3.2, 0.9, 1);
  assert.ok(Math.abs(flapping.bodyBob) >= Math.abs(gliding.bodyBob));
  assert.ok(Number.isFinite(gliding.wingAngle));
});
