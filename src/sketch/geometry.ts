export interface Point2D {
  x: number;
  y: number;
}

/**
 * Deterministic 2D hash in [0, 1) used for authentic 12fps hand-drawn line boil
 * without frame-to-frame flicker chaos or Math.random() non-determinism.
 */
export function seededHash(seed: number, index: number): number {
  const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Quantizes continuous time (seconds) to traditional hand-drawn animation frame steps
 * (default 12 fps "on twos") so sketch line wobble breathes organically.
 */
export function getBoilFrame(timeSec: number, boilFps = 12): number {
  if (!Number.isFinite(timeSec) || timeSec < 0) return 0;
  return Math.floor(timeSec * boilFps);
}

/**
 * Computes subtle hand-drawn jitter offset for a vertex at a given boil frame.
 */
export function getSketchJitter(
  boilFrame: number,
  vertexIndex: number,
  amplitude = 1.4,
): Point2D {
  const rx = seededHash(boilFrame, vertexIndex * 2) - 0.5;
  const ry = seededHash(boilFrame, vertexIndex * 2 + 1) - 0.5;
  return {
    x: rx * 2 * amplitude,
    y: ry * 2 * amplitude,
  };
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Evaluates a quadratic Bezier curve at parameter t in [0, 1].
 */
export function quadBezierPoint(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  t: number,
): Point2D {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/**
 * Evaluates a cubic Bezier curve at parameter t in [0, 1].
 */
export function cubicBezierPoint(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  t: number,
): Point2D {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return {
    x: uu * u * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + tt * t * p3.x,
    y: uu * u * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + tt * t * p3.y,
  };
}

/**
 * Computes expressive wing-flap angle (radians) and vertical body bob
 * for a flying bird at phase timeSec.
 */
export function computeWingKinematics(
  timeSec: number,
  flapHz = 3.2,
  amplitude = 0.85,
  glideFactor = 0,
): { wingAngle: number; bodyBob: number } {
  const g = clamp01(glideFactor);
  const effectiveAmp = amplitude * (1 - g * 0.85);
  const phase = timeSec * Math.PI * 2 * flapHz;
  // Asymmetric downstroke/upstroke curve feels much more avian than pure sine
  const raw = Math.sin(phase) + 0.22 * Math.sin(phase * 2);
  const wingAngle = raw * effectiveAmp - g * 0.14;
  const bodyBob = -Math.sin(phase - 0.5) * 4.5 * (1 - g * 0.8);
  return { wingAngle, bodyBob };
}
