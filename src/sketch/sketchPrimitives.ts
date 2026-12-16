import { SketchMedium } from '../story/chapters';
import { getSketchJitter, Point2D, seededHash } from './geometry';

export interface MediumPalette {
  paperBg: string;
  inkPrimary: string;
  inkSecondary: string;
  inkSoft: string;
  washWarm: string;
  washSky: string;
  washLeaf: string;
  washGold: string;
  washNight: string;
  beakHighlight: string;
  chestTint: string;
}

export function getPalette(medium: SketchMedium): MediumPalette {
  if (medium === 'graphite') {
    return {
      paperBg: '#F6F4EF',
      inkPrimary: '#22211E',
      inkSecondary: '#4A4741',
      inkSoft: 'rgba(34, 33, 30, 0.24)',
      washWarm: 'rgba(130, 125, 115, 0.14)',
      washSky: 'rgba(110, 114, 118, 0.12)',
      washLeaf: 'rgba(95, 96, 90, 0.16)',
      washGold: 'rgba(145, 138, 122, 0.16)',
      washNight: 'rgba(38, 39, 43, 0.72)',
      beakHighlight: 'rgba(120, 114, 104, 0.45)',
      chestTint: 'rgba(160, 155, 146, 0.35)',
    };
  }
  return {
    paperBg: '#FAF6EC',
    inkPrimary: '#1E1A16',
    inkSecondary: '#4F4236',
    inkSoft: 'rgba(56, 44, 34, 0.22)',
    washWarm: 'rgba(229, 168, 114, 0.22)',
    washSky: 'rgba(134, 174, 206, 0.24)',
    washLeaf: 'rgba(116, 154, 108, 0.26)',
    washGold: 'rgba(235, 180, 92, 0.28)',
    washNight: 'rgba(25, 36, 59, 0.80)',
    beakHighlight: 'rgba(222, 152, 68, 0.78)',
    chestTint: 'rgba(216, 134, 92, 0.48)',
  };
}

/**
 * Generates an offscreen subtle cotton-paper grain texture for authentic sketchbook warmth.
 */
export function createPaperGrainCanvas(width = 320, height = 180): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(width, height);
  const data = img.data;
  for (let i = 0; i < width * height; i++) {
    const n = seededHash(7, i);
    const fiber = seededHash(19, Math.floor(i / 3));
    const grain = (n - 0.5) * 18 + (fiber - 0.5) * 10;
    const base = 248 + grain;
    const idx = i * 4;
    data[idx] = Math.max(215, Math.min(255, base));
    data[idx + 1] = Math.max(210, Math.min(253, base - 4));
    data[idx + 2] = Math.max(200, Math.min(246, base - 12));
    data[idx + 3] = 28;
  }
  ctx.putImageData(img, 0, 0);
  return off;
}

/**
 * Draws a hand-sketched double-pass line with subtle 12fps boil wobble.
 */
export function sketchLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  boilFrame: number,
  seed: number,
  options: { color?: string; width?: number; amplitude?: number; doublePass?: boolean } = {},
): void {
  const { color = '#1E1A16', width = 2.2, amplitude = 1.15, doublePass = true } = options;
  const j1 = getSketchJitter(boilFrame, seed * 7 + 1, amplitude);
  const j2 = getSketchJitter(boilFrame, seed * 7 + 2, amplitude);
  const midX = (x1 + x2) / 2 + (seededHash(boilFrame, seed * 11) - 0.5) * amplitude * 1.8;
  const midY = (y1 + y2) / 2 + (seededHash(boilFrame, seed * 13) - 0.5) * amplitude * 1.8;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;

  ctx.beginPath();
  ctx.moveTo(x1 + j1.x, y1 + j1.y);
  ctx.quadraticCurveTo(midX, midY, x2 + j2.x, y2 + j2.y);
  ctx.stroke();

  if (doublePass) {
    ctx.globalAlpha *= 0.42;
    ctx.lineWidth = Math.max(0.8, width * 0.55);
    const j3 = getSketchJitter(boilFrame, seed * 7 + 3, amplitude * 1.4);
    ctx.beginPath();
    ctx.moveTo(x1 + j3.x, y1 + j3.y);
    ctx.quadraticCurveTo(midX - j3.x, midY + j3.y, x2 - j2.x * 0.8, y2 + j3.y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws an organic hand-sketched polyline through control points.
 */
export function sketchPath(
  ctx: CanvasRenderingContext2D,
  points: Point2D[],
  boilFrame: number,
  seed: number,
  options: {
    color?: string;
    fill?: string;
    width?: number;
    amplitude?: number;
    closed?: boolean;
    doublePass?: boolean;
  } = {},
): void {
  if (points.length < 2) return;
  const {
    color = '#1E1A16',
    fill,
    width = 2.2,
    amplitude = 1.0,
    closed = false,
    doublePass = true,
  } = options;

  const trace = (ampScale: number, seedOffset: number) => {
    ctx.beginPath();
    const firstJ = getSketchJitter(boilFrame, seed * 31 + seedOffset, amplitude * ampScale);
    ctx.moveTo(points[0].x + firstJ.x, points[0].y + firstJ.y);

    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const j = getSketchJitter(boilFrame, seed * 31 + i * 3 + seedOffset, amplitude * ampScale);
      const mx = (prev.x + curr.x) / 2 + j.x * 0.6;
      const my = (prev.y + curr.y) / 2 + j.y * 0.6;
      ctx.quadraticCurveTo(prev.x + j.x * 0.3, prev.y + j.y * 0.3, mx, my);
    }
    const last = points[points.length - 1];
    const lastJ = getSketchJitter(
      boilFrame,
      seed * 31 + points.length * 3 + seedOffset,
      amplitude * ampScale,
    );
    ctx.lineTo(last.x + lastJ.x, last.y + lastJ.y);
    if (closed) ctx.closePath();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (fill) {
    trace(0.6, 0);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  trace(1.0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();

  if (doublePass) {
    ctx.globalAlpha *= 0.38;
    ctx.lineWidth = Math.max(0.8, width * 0.55);
    trace(1.35, 17);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a soft organic watercolor wash / charcoal smudge blotch with feathered edges.
 */
export function sketchWashBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  rotation = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  const maxR = Math.max(rx, ry);
  ctx.scale(rx / maxR, ry / maxR);
  const grad = ctx.createRadialGradient(0, 0, maxR * 0.05, 0, 0, maxR);
  grad.addColorStop(0, color);
  grad.addColorStop(0.42, color);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, maxR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a sketchy oval/circle with overlapping graphite/ink passes.
 */
export function sketchEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  boilFrame: number,
  seed: number,
  options: { color?: string; fill?: string; width?: number; rotation?: number; amplitude?: number } = {},
): void {
  const { color = '#1E1A16', fill, width = 2.1, rotation = 0, amplitude = 1.0 } = options;
  const steps = 14;
  const pts: Point2D[] = [];
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    pts.push({
      x: cx + lx * cos - ly * sin,
      y: cy + lx * sin + ly * cos,
    });
  }
  sketchPath(ctx, pts, boilFrame, seed, {
    color,
    fill,
    width,
    amplitude,
    closed: true,
    doublePass: true,
  });
}

/**
 * Draws parallel cross-hatch shading strokes inside a region.
 */
export function sketchHatching(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spacing: number,
  angleRad: number,
  boilFrame: number,
  seed: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  const count = Math.max(2, Math.floor(w / spacing));
  for (let i = 0; i < count; i++) {
    const lx = -w / 2 + i * spacing;
    const jitter = (seededHash(boilFrame, seed + i) - 0.5) * 3;
    ctx.beginPath();
    ctx.moveTo(lx, -h / 2 + jitter);
    ctx.lineTo(lx + 3, h / 2 - jitter);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a sketched wooden branch with bark hatching and optional leaves.
 */
export function drawSketchedBranch(
  ctx: CanvasRenderingContext2D,
  start: Point2D,
  ctrl: Point2D,
  end: Point2D,
  thicknessStart: number,
  thicknessEnd: number,
  boilFrame: number,
  seed: number,
  palette: MediumPalette,
): void {
  const steps = 10;
  const upper: Point2D[] = [];
  const lower: Point2D[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x = u * u * start.x + 2 * u * t * ctrl.x + t * t * end.x;
    const y = u * u * start.y + 2 * u * t * ctrl.y + t * t * end.y;
    const thick = thicknessStart + (thicknessEnd - thicknessStart) * t;
    upper.push({ x, y: y - thick * 0.5 });
    lower.unshift({ x, y: y + thick * 0.5 });
  }
  sketchPath(ctx, [...upper, ...lower], boilFrame, seed, {
    color: palette.inkPrimary,
    fill: palette.washWarm,
    width: 2.6,
    amplitude: 1.1,
    closed: true,
    doublePass: true,
  });

  // Bark grain strokes along the branch
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const u = 1 - t;
    const bx = u * u * start.x + 2 * u * t * ctrl.x + t * t * end.x;
    const by = u * u * start.y + 2 * u * t * ctrl.y + t * t * end.y;
    sketchLine(ctx, bx - 16, by + 2, bx + 18, by - 2, boilFrame, seed + i * 5, {
      color: palette.inkSoft,
      width: 1.2,
      amplitude: 0.7,
      doublePass: false,
    });
  }
}

/**
 * Draws a single hand-sketched leaf at (x, y) with vein line.
 */
export function drawSketchedLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  boilFrame: number,
  seed: number,
  palette: MediumPalette,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const pts: Point2D[] = [
    { x: 0, y: 0 },
    { x: 14, y: -11 },
    { x: 32, y: -6 },
    { x: 42, y: 0 },
    { x: 30, y: 9 },
    { x: 12, y: 10 },
  ];
  sketchPath(ctx, pts, boilFrame, seed, {
    color: palette.inkPrimary,
    fill: palette.washLeaf,
    width: 1.7,
    amplitude: 0.65,
    closed: true,
    doublePass: false,
  });
  sketchLine(ctx, 0, 0, 36, 0, boilFrame, seed + 2, {
    color: palette.inkSecondary,
    width: 1.1,
    amplitude: 0.4,
    doublePass: false,
  });
  ctx.restore();
}

/**
 * Draws the back interior cup of a woven twig nest so eggs/chicks sit inside it.
 */
export function drawWovenNestBack(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  boilFrame: number,
  seed: number,
  palette: MediumPalette,
): void {
  sketchWashBlob(ctx, cx, cy + ry * 0.25, rx * 1.15, ry * 0.95, palette.washWarm, 0);
  sketchEllipse(ctx, cx, cy - ry * 0.12, rx * 0.9, ry * 0.34, boilFrame, seed + 1, {
    color: palette.inkSecondary,
    fill: palette.inkSoft,
    width: 1.7,
    amplitude: 1.0,
  });
}

/**
 * Draws the front woven bowl and criss-crossing twigs overlapping the lower half of contents.
 */
export function drawWovenNestFront(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  boilFrame: number,
  seed: number,
  palette: MediumPalette,
  buildCompleteness = 1,
): void {
  const bowlPts: Point2D[] = [
    { x: cx - rx, y: cy - ry * 0.08 },
    { x: cx - rx * 0.62, y: cy + ry * 0.14 },
    { x: cx, y: cy + ry * 0.2 },
    { x: cx + rx * 0.62, y: cy + ry * 0.14 },
    { x: cx + rx, y: cy - ry * 0.08 },
    { x: cx + rx * 0.84, y: cy + ry * 0.72 },
    { x: cx + rx * 0.3, y: cy + ry * 1.05 },
    { x: cx - rx * 0.3, y: cy + ry * 1.05 },
    { x: cx - rx * 0.84, y: cy + ry * 0.72 },
  ];
  sketchPath(ctx, bowlPts, boilFrame, seed + 3, {
    color: palette.inkPrimary,
    fill: palette.paperBg,
    width: 2.3,
    amplitude: 1.25,
    closed: true,
    doublePass: true,
  });
  // Soft warm overlay on front bowl
  sketchWashBlob(ctx, cx, cy + ry * 0.52, rx * 0.88, ry * 0.5, palette.washWarm, 0);

  // Woven twigs
  const twigCount = Math.floor(24 * Math.max(0.2, Math.min(1, buildCompleteness)));
  for (let i = 0; i < twigCount; i++) {
    const t = i / 24;
    const angle = (seededHash(9, i) - 0.5) * 0.65;
    const tx = cx + (seededHash(11, i) - 0.5) * rx * 1.6;
    const ty = cy + (0.08 + t * 0.74) * ry;
    const len = rx * (0.36 + seededHash(15, i) * 0.32);
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len * 0.45;
    sketchLine(ctx, tx - dx * 0.5, ty - dy * 0.5, tx + dx * 0.5, ty + dy * 0.5, boilFrame, seed + 20 + i, {
      color: i % 3 === 0 ? palette.inkPrimary : palette.inkSecondary,
      width: i % 4 === 0 ? 2.1 : 1.4,
      amplitude: 0.9,
      doublePass: false,
    });
  }
}

export function drawWovenNest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  boilFrame: number,
  seed: number,
  palette: MediumPalette,
  buildCompleteness = 1,
): void {
  drawWovenNestBack(ctx, cx, cy, rx, ry, boilFrame, seed, palette);
  drawWovenNestFront(ctx, cx, cy, rx, ry, boilFrame, seed, palette, buildCompleteness);
}

/**
 * Draws an expressive hand-sketched bird in side profile (perched or hopping).
 */
export function drawPerchedBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  options: {
    facing?: 1 | -1;
    headTilt?: number;
    beakOpen?: number; // 0..1
    wingRaise?: number; // 0..1
    tailWag?: number;
    eyeClosed?: boolean;
    isChick?: boolean;
    holdingTwig?: boolean;
    boilFrame: number;
    seed: number;
    palette: MediumPalette;
  },
): void {
  const {
    facing = 1,
    headTilt = 0,
    beakOpen = 0,
    wingRaise = 0,
    tailWag = 0,
    eyeClosed = false,
    isChick = false,
    holdingTwig = false,
    boilFrame,
    seed,
    palette,
  } = options;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  if (isChick) {
    // Plump fluffy chick silhouette
    sketchWashBlob(ctx, 0, -14, 24, 20, palette.chestTint, 0);
    sketchEllipse(ctx, 0, -14, 19, 17, boilFrame, seed + 1, {
      color: palette.inkPrimary,
      fill: palette.paperBg,
      width: 2.3,
      amplitude: 1.3,
    });
    // Fluffy head tufts
    sketchLine(ctx, -4, -31, -9, -39, boilFrame, seed + 2, {
      color: palette.inkPrimary,
      width: 1.6,
      doublePass: false,
    });
    sketchLine(ctx, 0, -31, 1, -40, boilFrame, seed + 3, {
      color: palette.inkPrimary,
      width: 1.6,
      doublePass: false,
    });
    // Tiny wing stub
    sketchPath(
      ctx,
      [
        { x: -12, y: -15 },
        { x: -24 - wingRaise * 6, y: -8 - wingRaise * 10 },
        { x: -10, y: -3 },
      ],
      boilFrame,
      seed + 4,
      { color: palette.inkPrimary, fill: palette.washWarm, width: 1.9, closed: true },
    );
    // Expressive open beak pointing up-right
    ctx.save();
    ctx.translate(14, -20);
    ctx.rotate(headTilt);
    const gap = 3 + beakOpen * 10;
    sketchPath(
      ctx,
      [
        { x: 0, y: -2 },
        { x: 14, y: -6 - gap * 0.5 },
        { x: 2, y: 1 },
      ],
      boilFrame,
      seed + 5,
      { color: palette.inkPrimary, fill: palette.beakHighlight, width: 1.8, closed: true, doublePass: false },
    );
    sketchPath(
      ctx,
      [
        { x: 0, y: 1 },
        { x: 12, y: 2 + gap * 0.5 },
        { x: 0, y: 5 },
      ],
      boilFrame,
      seed + 6,
      { color: palette.inkPrimary, fill: palette.beakHighlight, width: 1.8, closed: true, doublePass: false },
    );
    // Eye
    if (eyeClosed) {
      sketchLine(ctx, -5, -4, 1, -4, boilFrame, seed + 7, { color: palette.inkPrimary, width: 1.8 });
    } else {
      ctx.fillStyle = palette.inkPrimary;
      ctx.beginPath();
      ctx.arc(-2, -4, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-1.2, -4.8, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  // Adult songbird legs
  sketchLine(ctx, -4, -2, -7, 13, boilFrame, seed + 1, {
    color: palette.inkPrimary,
    width: 2.1,
    doublePass: false,
  });
  sketchLine(ctx, 6, -2, 4, 13, boilFrame, seed + 2, {
    color: palette.inkPrimary,
    width: 2.1,
    doublePass: false,
  });
  // Claws
  sketchLine(ctx, -11, 13, -2, 13, boilFrame, seed + 3, { color: palette.inkPrimary, width: 1.7, doublePass: false });
  sketchLine(ctx, 0, 13, 9, 13, boilFrame, seed + 4, { color: palette.inkPrimary, width: 1.7, doublePass: false });

  // Tail feathers
  ctx.save();
  ctx.translate(-22, -14);
  ctx.rotate(tailWag);
  sketchPath(
    ctx,
    [
      { x: 0, y: -2 },
      { x: -34, y: 8 },
      { x: -30, y: 15 },
      { x: 2, y: 6 },
    ],
    boilFrame,
    seed + 5,
    { color: palette.inkPrimary, fill: palette.washSky, width: 2.1, closed: true },
  );
  ctx.restore();

  // Warm chest watercolor wash
  sketchWashBlob(ctx, 6, -15, 20, 14, palette.chestTint, -0.2);

  // Body
  sketchEllipse(ctx, -2, -16, 25, 16, boilFrame, seed + 6, {
    color: palette.inkPrimary,
    fill: palette.paperBg,
    width: 2.4,
    rotation: -0.22,
  });
  // Subtle belly hatching
  sketchHatching(ctx, -4, -8, 22, 8, 5, -0.35, boilFrame, seed + 7, palette.inkSoft);

  // Folded or raised wing
  ctx.save();
  ctx.translate(-4, -21);
  ctx.rotate(-wingRaise * 0.9);
  sketchPath(
    ctx,
    [
      { x: 8, y: 0 },
      { x: -24, y: 6 },
      { x: -18, y: 15 },
      { x: 10, y: 9 },
    ],
    boilFrame,
    seed + 8,
    { color: palette.inkPrimary, fill: palette.washSky, width: 2.1, closed: true },
  );
  sketchLine(ctx, -4, 6, -19, 10, boilFrame, seed + 9, {
    color: palette.inkSecondary,
    width: 1.2,
    doublePass: false,
  });
  ctx.restore();

  // Head & neck
  ctx.save();
  ctx.translate(16, -32);
  ctx.rotate(headTilt);
  sketchEllipse(ctx, 0, 0, 13, 12, boilFrame, seed + 10, {
    color: palette.inkPrimary,
    fill: palette.paperBg,
    width: 2.3,
  });

  // Beak
  const gap = beakOpen * 7;
  sketchPath(
    ctx,
    [
      { x: 11, y: -3 },
      { x: 26, y: -1 - gap * 0.5 },
      { x: 11, y: 2 },
    ],
    boilFrame,
    seed + 11,
    { color: palette.inkPrimary, fill: palette.beakHighlight, width: 1.9, closed: true, doublePass: false },
  );
  if (beakOpen > 0.08) {
    sketchPath(
      ctx,
      [
        { x: 11, y: 1 },
        { x: 23, y: 3 + gap * 0.5 },
        { x: 10, y: 5 },
      ],
      boilFrame,
      seed + 12,
      { color: palette.inkPrimary, fill: palette.beakHighlight, width: 1.8, closed: true, doublePass: false },
    );
  }

  if (holdingTwig) {
    sketchLine(ctx, 17, 1, 40, -7, boilFrame, seed + 13, {
      color: palette.inkSecondary,
      width: 2.1,
      amplitude: 0.7,
    });
    sketchLine(ctx, 29, -3, 35, -12, boilFrame, seed + 14, {
      color: palette.inkSecondary,
      width: 1.5,
      doublePass: false,
    });
  }

  // Expressive eye
  if (eyeClosed) {
    sketchLine(ctx, 1, -2, 7, -2, boilFrame, seed + 15, { color: palette.inkPrimary, width: 1.9 });
  } else {
    ctx.fillStyle = palette.inkPrimary;
    ctx.beginPath();
    ctx.arc(4, -2, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(4.9, -2.9, 1.0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/**
 * Draws an expressive hand-sketched bird in flight with dynamic wing angle.
 */
export function drawFlyingBird(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  options: {
    facing?: 1 | -1;
    pitch?: number;
    wingAngle: number; // radians, negative = upstroke, positive = downstroke
    holdingTwig?: boolean;
    boilFrame: number;
    seed: number;
    palette: MediumPalette;
  },
): void {
  const {
    facing = 1,
    pitch = 0,
    wingAngle,
    holdingTwig = false,
    boilFrame,
    seed,
    palette,
  } = options;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);
  ctx.rotate(pitch);

  // Far wing (behind body)
  const farTipY = Math.sin(wingAngle - 0.18) * 44 - 10;
  const farTipX = -10 + Math.cos(wingAngle) * 6;
  sketchPath(
    ctx,
    [
      { x: 2, y: -5 },
      { x: farTipX - 10, y: farTipY },
      { x: farTipX - 24, y: farTipY + 9 },
      { x: -8, y: 1 },
    ],
    boilFrame,
    seed + 1,
    { color: palette.inkSecondary, fill: palette.washSky, width: 1.9, closed: true },
  );

  // Tail fan
  sketchPath(
    ctx,
    [
      { x: -18, y: 1 },
      { x: -46, y: -5 },
      { x: -44, y: 7 },
      { x: -17, y: 5 },
    ],
    boilFrame,
    seed + 2,
    { color: palette.inkPrimary, fill: palette.washSky, width: 2.0, closed: true },
  );

  // Streamlined body & warm chest
  sketchWashBlob(ctx, 4, 2, 18, 10, palette.chestTint, 0);
  sketchEllipse(ctx, 0, 0, 22, 10, boilFrame, seed + 3, {
    color: palette.inkPrimary,
    fill: palette.paperBg,
    width: 2.4,
  });

  // Head + beak
  sketchEllipse(ctx, 21, -4, 9.5, 8.5, boilFrame, seed + 4, {
    color: palette.inkPrimary,
    fill: palette.paperBg,
    width: 2.2,
  });
  sketchPath(
    ctx,
    [
      { x: 29, y: -6 },
      { x: 42, y: -3 },
      { x: 29, y: 0 },
    ],
    boilFrame,
    seed + 5,
    { color: palette.inkPrimary, fill: palette.beakHighlight, width: 1.8, closed: true, doublePass: false },
  );
  if (holdingTwig) {
    sketchLine(ctx, 33, -3, 52, -9, boilFrame, seed + 6, {
      color: palette.inkSecondary,
      width: 2.0,
      amplitude: 0.6,
    });
  }

  // Eye
  ctx.fillStyle = palette.inkPrimary;
  ctx.beginPath();
  ctx.arc(24, -5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Near primary wing (bold silhouette)
  const nearTipY = Math.sin(wingAngle) * 52 - 4;
  const nearMidY = Math.sin(wingAngle) * 28 - 4;
  sketchPath(
    ctx,
    [
      { x: 7, y: -2 },
      { x: -6, y: nearMidY },
      { x: -24, y: nearTipY },
      { x: -30, y: nearTipY + 11 },
      { x: -12, y: 4 },
    ],
    boilFrame,
    seed + 7,
    { color: palette.inkPrimary, fill: palette.washWarm, width: 2.4, closed: true },
  );
  // Feather rib lines
  sketchLine(ctx, -4, nearMidY * 0.5, -22, nearTipY + 5, boilFrame, seed + 8, {
    color: palette.inkSecondary,
    width: 1.2,
    doublePass: false,
  });

  ctx.restore();
}
