import { getBoilFrame, getSketchJitter } from '../sketch/geometry';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../sketch/sketchRenderer';
import { createPaperGrainCanvas } from '../sketch/sketchPrimitives';
import {
  computeFitRect,
  getCachedImage,
  getImageLayerCorners,
  getSketchEffectCanvas,
} from './imageUtils';
import { getStrokesBounds, getStudioFrameBlendAtTime } from './projectLogic';
import { FrameImageLayer, PaperStyle, StudioFrame, StudioStroke } from './types';

let cachedGrain: HTMLCanvasElement | null = null;
let cachedLayerCanvas: HTMLCanvasElement | null = null;
let cachedCrossfadeCanvasA: HTMLCanvasElement | null = null;
let cachedCrossfadeCanvasB: HTMLCanvasElement | null = null;

function getCrossfadeCanvas(slot: 'a' | 'b'): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let canvas = slot === 'a' ? cachedCrossfadeCanvasA : cachedCrossfadeCanvasB;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = STAGE_WIDTH;
    canvas.height = STAGE_HEIGHT;
    if (slot === 'a') cachedCrossfadeCanvasA = canvas;
    else cachedCrossfadeCanvasB = canvas;
  }
  return canvas;
}

function getGrain(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!cachedGrain) {
    cachedGrain = createPaperGrainCanvas(320, 180);
  }
  return cachedGrain;
}

function getStrokeLayer(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!cachedLayerCanvas) {
    cachedLayerCanvas = document.createElement('canvas');
    cachedLayerCanvas.width = STAGE_WIDTH;
    cachedLayerCanvas.height = STAGE_HEIGHT;
  }
  return cachedLayerCanvas;
}

export function drawStudioPaperBackground(
  ctx: CanvasRenderingContext2D,
  paperStyle: PaperStyle,
): void {
  const bg =
    paperStyle === 'clean'
      ? '#FFFFFF'
      : paperStyle === 'ruled'
        ? '#F8F6F1'
        : '#FAF6EC';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  if (paperStyle === 'ruled') {
    ctx.save();
    ctx.strokeStyle = 'rgba(44, 82, 130, 0.11)';
    ctx.lineWidth = 1;
    for (let y = 60; y < STAGE_HEIGHT; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(STAGE_WIDTH, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(44, 82, 130, 0.06)';
    for (let x = 64; x < STAGE_WIDTH; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, STAGE_HEIGHT);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (paperStyle !== 'clean') {
    const grain = getGrain();
    if (grain) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(grain, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      ctx.restore();
    }
  }
}

export function drawSingleStroke(
  ctx: CanvasRenderingContext2D,
  stroke: StudioStroke,
  options: { overrideColor?: string; boilFrame?: number; seedIndex?: number } = {},
): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  const { overrideColor, boilFrame = 0, seedIndex = 1 } = options;
  const jitterAmp = boilFrame > 0 ? 1.15 : 0;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'eraser' && !overrideColor) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.globalAlpha = 1;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = overrideColor ?? stroke.color;
    ctx.fillStyle = overrideColor ?? stroke.color;
    ctx.globalAlpha = overrideColor
      ? stroke.opacity * 0.24
      : stroke.tool === 'watercolor'
        ? stroke.opacity * 0.32
        : stroke.tool === 'pencil'
          ? stroke.opacity * 0.85
          : stroke.opacity;
  }

  const width =
    stroke.tool === 'watercolor'
      ? stroke.size * 2.2
      : stroke.tool === 'eraser'
        ? stroke.size * 1.8
        : stroke.size;
  ctx.lineWidth = width;

  if (stroke.tool === 'watercolor') {
    ctx.shadowColor = overrideColor ?? stroke.color;
    ctx.shadowBlur = Math.max(4, stroke.size * 0.65);
  }

  const jAt = (idx: number) =>
    jitterAmp > 0 ? getSketchJitter(boilFrame, seedIndex * 37 + idx, jitterAmp) : { x: 0, y: 0 };

  if (stroke.tool === 'line' && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const ja = jAt(0);
    const jb = jAt(1);
    ctx.beginPath();
    ctx.moveTo(a.x + ja.x, a.y + ja.y);
    ctx.lineTo(b.x + jb.x, b.y + jb.y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (stroke.tool === 'ellipse' && pts.length >= 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const rx = Math.max(2, Math.abs(b.x - a.x) / 2);
    const ry = Math.max(2, Math.abs(b.y - a.y) / 2);
    const j = jAt(0);
    ctx.beginPath();
    ctx.ellipse(cx + j.x, cy + j.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (pts.length === 1) {
    const j = jAt(0);
    ctx.beginPath();
    ctx.arc(pts[0].x + j.x, pts[0].y + j.y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  const j0 = jAt(0);
  ctx.moveTo(pts[0].x + j0.x, pts[0].y + j0.y);

  for (let i = 1; i < pts.length - 1; i++) {
    const ji = jAt(i);
    const jn = jAt(i + 1);
    const mx = (pts[i].x + ji.x + pts[i + 1].x + jn.x) / 2;
    const my = (pts[i].y + ji.y + pts[i + 1].y + jn.y) / 2;
    ctx.quadraticCurveTo(pts[i].x + ji.x, pts[i].y + ji.y, mx, my);
  }
  const last = pts[pts.length - 1];
  const jl = jAt(pts.length - 1);
  ctx.lineTo(last.x + jl.x, last.y + jl.y);
  ctx.stroke();

  // Subtle double-pass sketch pencil texture for pencil strokes
  if (stroke.tool === 'pencil' && !overrideColor) {
    ctx.globalAlpha *= 0.35;
    ctx.lineWidth = Math.max(1, width * 0.55);
    ctx.beginPath();
    ctx.moveTo(pts[0].x + 1.2, pts[0].y - 1.0);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x + 1.2, pts[i].y - 1.0);
    }
    ctx.stroke();
  }

  ctx.restore();
}

function renderStrokesIsolated(
  targetCtx: CanvasRenderingContext2D,
  strokes: StudioStroke[],
  options: { overrideColor?: string; boilFrame?: number; offsetX?: number; offsetY?: number } = {},
): void {
  if (strokes.length === 0) return;
  const dx = options.offsetX ?? 0;
  const dy = options.offsetY ?? 0;
  const layer = getStrokeLayer();
  if (!layer) {
    targetCtx.save();
    if (dx !== 0 || dy !== 0) targetCtx.translate(dx, dy);
    strokes.forEach((s, i) => drawSingleStroke(targetCtx, s, { ...options, seedIndex: i + 1 }));
    targetCtx.restore();
    return;
  }
  const lCtx = layer.getContext('2d');
  if (!lCtx) return;

  lCtx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  lCtx.save();
  if (dx !== 0 || dy !== 0) {
    lCtx.translate(dx, dy);
  }
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (options.overrideColor && s.tool === 'eraser') {
      // Eraser still erases within the ghost layer, never outside
      drawSingleStroke(lCtx, s, { boilFrame: options.boilFrame, seedIndex: i + 1 });
    } else {
      drawSingleStroke(lCtx, s, { ...options, seedIndex: i + 1 });
    }
  }
  lCtx.restore();
  targetCtx.drawImage(layer, 0, 0);
}

function drawFrameBackgroundImage(
  ctx: CanvasRenderingContext2D,
  bg: FrameImageLayer,
  onImageReady?: () => void,
  opacityMultiplier = 1,
): void {
  const img = getCachedImage(bg.dataUrl, onImageReady);
  if (!img) return;

  const fit = computeFitRect(
    img.naturalWidth || bg.width,
    img.naturalHeight || bg.height,
    STAGE_WIDTH,
    STAGE_HEIGHT,
    bg.scale,
    bg.offsetX,
    bg.offsetY,
  );

  let source: CanvasImageSource = img;
  if (bg.sketchMode === 'sketch') {
    const sketchCanvas = getSketchEffectCanvas(bg.dataUrl, img);
    if (sketchCanvas) {
      source = sketchCanvas;
    }
  }

  ctx.save();
  ctx.translate(fit.centerX, fit.centerY);
  if (bg.rotationDeg !== 0) {
    ctx.rotate((bg.rotationDeg * Math.PI) / 180);
  }

  if (bg.sketchMode === 'tracing') {
    ctx.globalAlpha = Math.max(0.04, Math.min(0.45, bg.opacity * 0.45 * opacityMultiplier));
    if (typeof ctx.filter === 'string') {
      ctx.filter = 'grayscale(0.8) contrast(1.1)';
    }
  } else {
    ctx.globalAlpha = Math.max(0.04, Math.min(1, bg.opacity * opacityMultiplier));
  }

  ctx.drawImage(source, -fit.drawWidth / 2, -fit.drawHeight / 2, fit.drawWidth, fit.drawHeight);
  ctx.restore();
}

function isSameImageTransform(a?: FrameImageLayer | null, b?: FrameImageLayer | null): boolean {
  if (!a || !b) return false;
  return (
    a.dataUrl === b.dataUrl &&
    a.offsetX === b.offsetX &&
    a.offsetY === b.offsetY &&
    a.scale === b.scale &&
    a.rotationDeg === b.rotationDeg
  );
}

export type RenderStudioFrameOptions = {
  frame: StudioFrame;
  prevFrame?: StudioFrame | null;
  nextFrame?: StudioFrame | null;
  onionSkin?: boolean;
  paperStyle: PaperStyle;
  activePreviewStroke?: StudioStroke | null;
  boilTimeSec?: number;
  lineBoil?: boolean;
  captionOverlay?: string;
  onImageReady?: () => void;
  showImageSelection?: boolean;
  showOnionSelection?: boolean;
};

export function renderStudioFrame(
  ctx: CanvasRenderingContext2D,
  options: RenderStudioFrameOptions,
): void {
  const {
    frame,
    prevFrame,
    nextFrame,
    onionSkin = false,
    paperStyle,
    activePreviewStroke = null,
    boilTimeSec = 0,
    lineBoil = false,
    captionOverlay,
    onImageReady,
    showImageSelection = false,
    showOnionSelection = false,
  } = options;

  const boilFrame = lineBoil ? getBoilFrame(boilTimeSec, 12) : 0;
  const onionDx = frame.onionSkinOffsetX ?? 0;
  const onionDy = frame.onionSkinOffsetY ?? 0;

  ctx.save();
  drawStudioPaperBackground(ctx, paperStyle);

  if (onionSkin) {
    if (
      prevFrame?.backgroundImage &&
      (onionDx !== 0 || onionDy !== 0 || !isSameImageTransform(prevFrame.backgroundImage, frame.backgroundImage))
    ) {
      drawFrameBackgroundImage(
        ctx,
        {
          ...prevFrame.backgroundImage,
          offsetX: prevFrame.backgroundImage.offsetX + onionDx,
          offsetY: prevFrame.backgroundImage.offsetY + onionDy,
        },
        onImageReady,
        0.22,
      );
    }
    if (
      nextFrame?.backgroundImage &&
      (onionDx !== 0 || onionDy !== 0 || !isSameImageTransform(nextFrame.backgroundImage, frame.backgroundImage))
    ) {
      drawFrameBackgroundImage(
        ctx,
        {
          ...nextFrame.backgroundImage,
          offsetX: nextFrame.backgroundImage.offsetX + onionDx,
          offsetY: nextFrame.backgroundImage.offsetY + onionDy,
        },
        onImageReady,
        0.18,
      );
    }
  }

  if (frame.backgroundImage) {
    drawFrameBackgroundImage(ctx, frame.backgroundImage, onImageReady);
  }

  // Onion skin stroke layers (behind active drawing strokes)
  if (onionSkin) {
    if (prevFrame && prevFrame.strokes.length > 0) {
      renderStrokesIsolated(ctx, prevFrame.strokes, {
        overrideColor: '#2C5282',
        boilFrame: 0,
        offsetX: onionDx,
        offsetY: onionDy,
      });
    }
    if (nextFrame && nextFrame.strokes.length > 0) {
      renderStrokesIsolated(ctx, nextFrame.strokes, {
        overrideColor: '#B7791F',
        boilFrame: 0,
        offsetX: onionDx,
        offsetY: onionDy,
      });
    }
  }

  const allStrokes = activePreviewStroke
    ? [...frame.strokes, activePreviewStroke]
    : frame.strokes;

  renderStrokesIsolated(ctx, allStrokes, { boilFrame });

  if (showOnionSelection && onionSkin) {
    const ghostStrokes = [
      ...(prevFrame?.strokes ?? []),
      ...(nextFrame?.strokes ?? []),
    ];
    const bounds = getStrokesBounds(ghostStrokes, onionDx, onionDy);
    if (bounds) {
      const bx = Math.max(18, bounds.minX);
      const by = Math.max(18, bounds.minY);
      const bw = Math.min(STAGE_WIDTH - 18, bounds.maxX) - bx;
      const bh = Math.min(STAGE_HEIGHT - 18, bounds.maxY) - by;
      if (bw > 4 && bh > 4) {
        ctx.save();
        ctx.strokeStyle = '#2C5282';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);
        const corners = [
          { x: bx, y: by },
          { x: bx + bw, y: by },
          { x: bx + bw, y: by + bh },
          { x: bx, y: by + bh },
        ];
        for (const c of corners) {
          ctx.fillStyle = '#FAF8F5';
          ctx.strokeStyle = '#2C5282';
          ctx.lineWidth = 1.8;
          ctx.fillRect(c.x - 4.5, c.y - 4.5, 9, 9);
          ctx.strokeRect(c.x - 4.5, c.y - 4.5, 9, 9);
        }
        ctx.restore();
      }
    }
  }

  if (showImageSelection && frame.backgroundImage) {
    const corners = getImageLayerCorners(frame.backgroundImage, STAGE_WIDTH, STAGE_HEIGHT);
    ctx.save();
    ctx.beginPath();
    ctx.rect(14, 14, STAGE_WIDTH - 28, STAGE_HEIGHT - 28);
    ctx.clip();

    ctx.strokeStyle = '#2C5282';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < corners.length; i++) {
      ctx.lineTo(corners[i].x, corners[i].y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    for (const c of corners) {
      ctx.fillStyle = '#FAF8F5';
      ctx.strokeStyle = '#2C5282';
      ctx.lineWidth = 2;
      ctx.fillRect(c.x - 5, c.y - 5, 10, 10);
      ctx.strokeRect(c.x - 5, c.y - 5, 10, 10);
    }
    ctx.restore();
  }

  // Subtle paper border
  ctx.strokeStyle = 'rgba(24, 23, 21, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, STAGE_WIDTH - 28, STAGE_HEIGHT - 28);

  if (captionOverlay && captionOverlay.trim().length > 0) {
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const text = captionOverlay.trim();
    const metrics = ctx.measureText(text);
    const boxW = Math.min(STAGE_WIDTH - 140, metrics.width + 52);
    const boxH = 48;
    const bx = (STAGE_WIDTH - boxW) / 2;
    const by = STAGE_HEIGHT - 84;
    ctx.fillStyle = 'rgba(24, 23, 21, 0.80)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 8);
    ctx.fill();
    ctx.fillStyle = '#FAF8F4';
    ctx.fillText(text, STAGE_WIDTH / 2, by + 31, STAGE_WIDTH - 180);
  }

  ctx.restore();
}

export function renderStudioFrameAtTime(
  ctx: CanvasRenderingContext2D,
  options: Omit<RenderStudioFrameOptions, 'frame' | 'prevFrame' | 'nextFrame'> & {
    frames: StudioFrame[];
    fps: number;
    timeSec: number;
    transitionFraction?: number;
    showCaptions?: boolean;
    transitionCaptionOverlay?: string;
  },
): void {
  const {
    frames,
    fps,
    timeSec,
    transitionFraction = 0.35,
    showCaptions = false,
    transitionCaptionOverlay,
    ...renderOptions
  } = options;

  if (frames.length === 0) return;

  const position = getStudioFrameBlendAtTime(frames, fps, timeSec, transitionFraction);
  const currentIndex = Math.max(0, Math.min(frames.length - 1, position.currentIndex));
  const nextIndex = Math.max(0, Math.min(frames.length - 1, position.nextIndex));
  const currentFrame = frames[currentIndex];
  const nextFrame = frames[nextIndex] ?? currentFrame;
  const blend = Math.max(0, Math.min(1, position.blend));
  const onionSkin = renderOptions.onionSkin ?? false;

  const currentPrevFrame = onionSkin ? (frames[currentIndex - 1] ?? null) : null;
  const currentOnionNextFrame =
    onionSkin && currentIndex < frames.length - 1 ? frames[currentIndex + 1] : null;
  const nextPrevFrame = onionSkin ? (frames[nextIndex - 1] ?? null) : null;
  const nextOnionNextFrame = onionSkin && nextIndex < frames.length - 1 ? frames[nextIndex + 1] : null;

  const currentCaption = showCaptions ? currentFrame.caption : renderOptions.captionOverlay;
  const nextCaption = showCaptions
    ? nextFrame.caption
    : (transitionCaptionOverlay ?? currentCaption);

  if (blend <= 0.0001) {
    renderStudioFrame(ctx, {
      ...renderOptions,
      frame: currentFrame,
      prevFrame: currentPrevFrame,
      nextFrame: currentOnionNextFrame,
      captionOverlay: currentCaption,
    });
    return;
  }

  if (blend >= 0.9999) {
    renderStudioFrame(ctx, {
      ...renderOptions,
      frame: nextFrame,
      prevFrame: nextPrevFrame,
      nextFrame: nextOnionNextFrame,
      captionOverlay: nextCaption,
    });
    return;
  }

  const layerA = getCrossfadeCanvas('a');
  const layerB = getCrossfadeCanvas('b');
  if (!layerA || !layerB) {
    renderStudioFrame(ctx, {
      ...renderOptions,
      frame: currentFrame,
      prevFrame: currentPrevFrame,
      nextFrame: currentOnionNextFrame,
      captionOverlay: currentCaption,
    });
    return;
  }

  const ctxA = layerA.getContext('2d');
  const ctxB = layerB.getContext('2d');
  if (!ctxA || !ctxB) return;

  renderStudioFrame(ctxA, {
    ...renderOptions,
    frame: currentFrame,
    prevFrame: currentPrevFrame,
    nextFrame: currentOnionNextFrame,
    captionOverlay: currentCaption,
    showImageSelection: false,
    showOnionSelection: false,
  });
  renderStudioFrame(ctxB, {
    ...renderOptions,
    frame: nextFrame,
    prevFrame: nextPrevFrame,
    nextFrame: nextOnionNextFrame,
    captionOverlay: nextCaption,
    showImageSelection: false,
    showOnionSelection: false,
  });

  ctx.save();
  ctx.drawImage(layerA, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.globalAlpha = blend;
  ctx.drawImage(layerB, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.restore();
}
