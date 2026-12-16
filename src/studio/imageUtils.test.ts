import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySketchThresholdToPixels,
  computeFitRect,
  getImageLayerCorners,
  translateImageLayerOffset,
} from './imageUtils';

test('computeFitRect fits image proportionally and applies scale and offsets', () => {
  const fit = computeFitRect(800, 800, 1280, 720, 1, 0, 0);
  // 720 * 0.92 = 662.4 max height
  assert.ok(Math.abs(fit.drawWidth - 720 * 0.92) < 0.01);
  assert.ok(Math.abs(fit.drawHeight - 720 * 0.92) < 0.01);
  assert.equal(fit.centerX, 640);
  assert.equal(fit.centerY, 360);

  const scaled = computeFitRect(1600, 900, 1280, 720, 0.5, 40, -25);
  assert.ok(Math.abs(scaled.drawWidth - 1280 * 0.92 * 0.5) < 0.01);
  assert.ok(Math.abs(scaled.drawHeight - 720 * 0.92 * 0.5) < 0.01);
  assert.equal(scaled.centerX, 680);
  assert.equal(scaled.centerY, 335);
});

test('translateImageLayerOffset moves and clamps offsets within stage limits', () => {
  const base = {
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    name: 'test.png',
    width: 400,
    height: 300,
    opacity: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 0,
    sketchMode: 'original' as const,
  };
  const moved = translateImageLayerOffset(base, 120.4, -45.6);
  assert.equal(moved.offsetX, 120);
  assert.equal(moved.offsetY, -46);

  const clamped = translateImageLayerOffset(moved, 9999, -9999);
  assert.equal(clamped.offsetX, 640);
  assert.equal(clamped.offsetY, -360);
});

test('getImageLayerCorners computes 4 rotated bounding box vertices accurately', () => {
  const base = {
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    name: 'box.png',
    width: 800,
    height: 400,
    opacity: 1,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 90,
    sketchMode: 'original' as const,
  };
  const corners = getImageLayerCorners(base, 1280, 720);
  assert.equal(corners.length, 4);
  // Center stays at (640, 360); rotated 90 deg swaps horizontal/vertical extent around center
  const avgX = corners.reduce((s, p) => s + p.x, 0) / 4;
  const avgY = corners.reduce((s, p) => s + p.y, 0) / 4;
  assert.ok(Math.abs(avgX - 640) < 0.01);
  assert.ok(Math.abs(avgY - 360) < 0.01);
  const widthSpan = Math.max(...corners.map((c) => c.x)) - Math.min(...corners.map((c) => c.x));
  const heightSpan = Math.max(...corners.map((c) => c.y)) - Math.min(...corners.map((c) => c.y));
  assert.ok(heightSpan > widthSpan);
});

test('applySketchThresholdToPixels emphasizes high-contrast edges and clears transparent pixels', () => {
  // 3x3 image: left column dark, right columns bright, bottom-right transparent
  const w = 3;
  const h = 3;
  const src = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const val = x === 0 ? 20 : 240;
      src[idx] = val;
      src[idx + 1] = val;
      src[idx + 2] = val;
      src[idx + 3] = x === 2 && y === 2 ? 0 : 255;
    }
  }

  const out = applySketchThresholdToPixels(src, w, h);
  assert.equal(out.length, src.length);

  // Dark pixel at (0,1) should produce darker ink tone than bright right pixel (2,1)
  const darkIdx = (1 * w + 0) * 4;
  const brightIdx = (1 * w + 2) * 4;
  assert.ok(out[darkIdx] < out[brightIdx]);

  // Transparent pixel remains transparent
  const transparentIdx = (2 * w + 2) * 4;
  assert.equal(out[transparentIdx + 3], 0);
});
