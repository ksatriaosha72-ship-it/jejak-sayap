import {
  FrameImageLayer,
  ImageSketchMode,
  PaperStyle,
  SoundFxClip,
  SoundFxSource,
  StrokePoint,
  StudioFrame,
  StudioProject,
  StudioStroke,
} from './types';

function sanitizeSoundFxClip(raw: unknown): SoundFxClip | null {
  if (!raw || typeof raw !== 'object') return null;
  const clip = raw as Partial<SoundFxClip>;
  if (typeof clip.dataUrl !== 'string' || !clip.dataUrl.startsWith('data:audio/')) {
    return null;
  }

  const source: SoundFxSource = clip.source === 'recorded' ? 'recorded' : 'upload';
  const clamp = (val: unknown, min: number, max: number, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;

  return {
    id: typeof clip.id === 'string' && clip.id ? clip.id : makeId('sfx'),
    name: typeof clip.name === 'string' && clip.name.trim() ? clip.name.trim() : 'Sound FX',
    dataUrl: clip.dataUrl,
    mimeType: typeof clip.mimeType === 'string' && clip.mimeType ? clip.mimeType : 'audio/webm',
    source,
    startTimeSec:
      typeof clip.startTimeSec === 'number' && Number.isFinite(clip.startTimeSec)
        ? Math.max(0, clip.startTimeSec)
        : 0,
    durationSec:
      typeof clip.durationSec === 'number' && Number.isFinite(clip.durationSec) && clip.durationSec > 0
        ? clip.durationSec
        : undefined,
    volume: clamp(clip.volume, 0, 1, 1),
    createdAt:
      typeof clip.createdAt === 'number' && Number.isFinite(clip.createdAt) ? clip.createdAt : undefined,
  };
}

function sanitizeSoundFx(raw: unknown): SoundFxClip[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((clip) => sanitizeSoundFxClip(clip))
    .filter((clip): clip is SoundFxClip => clip !== null);
}

function sanitizeImageLayer(raw: unknown): FrameImageLayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const img = raw as Partial<FrameImageLayer>;
  if (typeof img.dataUrl !== 'string' || !img.dataUrl.startsWith('data:image/')) {
    return null;
  }
  const sketchMode: ImageSketchMode =
    img.sketchMode === 'sketch' || img.sketchMode === 'tracing' ? img.sketchMode : 'original';
  const clamp = (val: unknown, min: number, max: number, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.min(max, val)) : fallback;

  return {
    dataUrl: img.dataUrl,
    name: typeof img.name === 'string' ? img.name : 'Gambar Unggahan',
    width: clamp(img.width, 1, 4096, 640),
    height: clamp(img.height, 1, 4096, 360),
    opacity: clamp(img.opacity, 0.05, 1, 1),
    scale: clamp(img.scale, 0.2, 3, 1),
    offsetX: clamp(img.offsetX, -900, 900, 0),
    offsetY: clamp(img.offsetY, -600, 600, 0),
    rotationDeg: clamp(img.rotationDeg, -180, 180, 0),
    sketchMode,
  };
}

export function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createBlankFrame(indexNumber = 1, caption = ''): StudioFrame {
  return {
    id: makeId('frm'),
    label: `Frame ${indexNumber}`,
    caption,
    hold: 1,
    strokes: [],
    redoStack: [],
  };
}

export function renumberFrameLabels(frames: StudioFrame[]): StudioFrame[] {
  return frames.map((f, idx) => ({
    ...f,
    label: `Frame ${idx + 1}`,
  }));
}

export function addFrameAfter(
  frames: StudioFrame[],
  afterIndex: number,
  caption = '',
): { frames: StudioFrame[]; nextIndex: number } {
  const safeIndex = Math.max(0, Math.min(frames.length - 1, afterIndex));
  const insertAt = frames.length === 0 ? 0 : safeIndex + 1;
  const fresh = createBlankFrame(insertAt + 1, caption);
  const next = [...frames.slice(0, insertAt), fresh, ...frames.slice(insertAt)];
  return {
    frames: renumberFrameLabels(next),
    nextIndex: insertAt,
  };
}

export function copyFrameContentToFrame(
  frames: StudioFrame[],
  sourceIndex: number,
  targetIndex: number,
): StudioFrame[] {
  if (frames.length === 0) return frames;
  if (!Number.isInteger(sourceIndex) || !Number.isInteger(targetIndex)) return frames;
  if (sourceIndex < 0 || sourceIndex >= frames.length) return frames;
  if (targetIndex < 0 || targetIndex >= frames.length) return frames;
  if (sourceIndex === targetIndex) return frames;

  const source = frames[sourceIndex];
  const copiedStrokes: StudioStroke[] = source.strokes.map((stroke) => ({
    ...stroke,
    id: makeId('stk'),
    points: stroke.points.map((point) => ({ ...point })),
  }));
  const copiedBackgroundImage: FrameImageLayer | null = source.backgroundImage
    ? { ...source.backgroundImage }
    : null;

  return frames.map((frame, idx) => {
    if (idx !== targetIndex) return frame;
    return {
      ...frame,
      strokes: copiedStrokes,
      redoStack: [],
      backgroundImage: copiedBackgroundImage,
    };
  });
}

export function duplicateFrameAt(
  frames: StudioFrame[],
  index: number,
): { frames: StudioFrame[]; nextIndex: number } {
  if (frames.length === 0) {
    const fresh = createBlankFrame(1);
    return { frames: [fresh], nextIndex: 0 };
  }
  const safeIndex = Math.max(0, Math.min(frames.length - 1, index));
  const src = frames[safeIndex];
  const copy: StudioFrame = {
    id: makeId('frm'),
    label: src.label,
    caption: src.caption,
    hold: src.hold,
    strokes: src.strokes.map((s) => ({
      ...s,
      id: makeId('stk'),
      points: s.points.map((p) => ({ ...p })),
    })),
    redoStack: [],
    backgroundImage: src.backgroundImage ? { ...src.backgroundImage } : null,
    onionSkinOffsetX: src.onionSkinOffsetX ?? 0,
    onionSkinOffsetY: src.onionSkinOffsetY ?? 0,
  };
  const next = [...frames.slice(0, safeIndex + 1), copy, ...frames.slice(safeIndex + 1)];
  return {
    frames: renumberFrameLabels(next),
    nextIndex: safeIndex + 1,
  };
}

export function applyImageToAllFrames(
  frames: StudioFrame[],
  image: FrameImageLayer | null,
): StudioFrame[] {
  return frames.map((f) => ({
    ...f,
    backgroundImage: image ? { ...image } : null,
  }));
}

export function deleteFrameAt(
  frames: StudioFrame[],
  index: number,
): { frames: StudioFrame[]; nextIndex: number } {
  if (frames.length <= 1) {
    return { frames, nextIndex: 0 };
  }
  const safeIndex = Math.max(0, Math.min(frames.length - 1, index));
  const next = frames.filter((_, i) => i !== safeIndex);
  const nextIndex = Math.max(0, Math.min(next.length - 1, safeIndex));
  return {
    frames: renumberFrameLabels(next),
    nextIndex,
  };
}

export function moveFrame(
  frames: StudioFrame[],
  fromIndex: number,
  direction: -1 | 1,
): { frames: StudioFrame[]; nextIndex: number } {
  const safeDirection = direction === -1 ? -1 : 1;
  return moveFrameTo(frames, fromIndex, fromIndex + safeDirection);
}

export function moveFrameTo(
  frames: StudioFrame[],
  fromIndex: number,
  toIndex: number,
): { frames: StudioFrame[]; nextIndex: number } {
  if (frames.length === 0) return { frames, nextIndex: 0 };
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) {
    return { frames, nextIndex: Math.max(0, Math.min(frames.length - 1, fromIndex || 0)) };
  }
  if (fromIndex < 0 || fromIndex >= frames.length || toIndex < 0 || toIndex >= frames.length) {
    return { frames, nextIndex: Math.max(0, Math.min(frames.length - 1, fromIndex)) };
  }
  if (fromIndex === toIndex) return { frames, nextIndex: fromIndex };

  const copy = [...frames];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return {
    frames: renumberFrameLabels(copy),
    nextIndex: toIndex,
  };
}

export function pushStrokeToFrame(frame: StudioFrame, stroke: StudioStroke): StudioFrame {
  return {
    ...frame,
    strokes: [...frame.strokes, stroke],
    redoStack: [],
  };
}

export function undoFrameStroke(frame: StudioFrame): StudioFrame {
  if (frame.strokes.length === 0) return frame;
  const last = frame.strokes[frame.strokes.length - 1];
  return {
    ...frame,
    strokes: frame.strokes.slice(0, -1),
    redoStack: [...frame.redoStack, last],
  };
}

export function redoFrameStroke(frame: StudioFrame): StudioFrame {
  if (frame.redoStack.length === 0) return frame;
  const restored = frame.redoStack[frame.redoStack.length - 1];
  return {
    ...frame,
    strokes: [...frame.strokes, restored],
    redoStack: frame.redoStack.slice(0, -1),
  };
}

export function clearFrameStrokes(frame: StudioFrame): StudioFrame {
  if (frame.strokes.length === 0) return frame;
  return {
    ...frame,
    strokes: [],
    redoStack: [],
  };
}

export function translateStrokeById(
  strokes: StudioStroke[],
  strokeId: string,
  dx: number,
  dy: number,
): StudioStroke[] {
  if (!strokeId) return strokes;
  const safeDx = Number.isFinite(dx) ? dx : 0;
  const safeDy = Number.isFinite(dy) ? dy : 0;
  if (safeDx === 0 && safeDy === 0) return strokes;

  let found = false;
  const next = strokes.map((stroke) => {
    if (stroke.id !== strokeId) return stroke;
    found = true;
    return {
      ...stroke,
      points: stroke.points.map((pt) => ({
        x: pt.x + safeDx,
        y: pt.y + safeDy,
      })),
    };
  });

  return found ? next : strokes;
}

export function findStrokeAtPoint(
  strokes: StudioStroke[],
  pt: StrokePoint,
  threshold = 24,
  offsetX = 0,
  offsetY = 0,
): StudioStroke | null {
  for (let i = strokes.length - 1; i >= 0; i--) {
    const stroke = strokes[i];
    if (stroke.points.length === 0) continue;
    // Erasers can still be selected and moved individually; normal hit testing skips erased content.
    const hitTarget = stroke.tool === 'eraser' ? { ...stroke, tool: 'ink' as const } : stroke;
    if (hitTestStrokes([hitTarget], pt, threshold, offsetX, offsetY)) return stroke;
  }
  return null;
}

export type StrokeMirrorAxis = 'horizontal' | 'vertical';

function mirrorStrokeInPlace(stroke: StudioStroke, axis: StrokeMirrorAxis): StudioStroke {
  if (stroke.points.length === 0) return stroke;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of stroke.points) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  return {
    ...stroke,
    points: stroke.points.map((point) => ({
      x: axis === 'horizontal' ? centerX * 2 - point.x : point.x,
      y: axis === 'vertical' ? centerY * 2 - point.y : point.y,
    })),
  };
}

export function mirrorStrokeById(
  strokes: StudioStroke[],
  strokeId: string,
  axis: StrokeMirrorAxis,
): StudioStroke[] {
  if (!strokeId) return strokes;
  let found = false;
  const next = strokes.map((stroke) => {
    if (stroke.id !== strokeId) return stroke;
    found = true;
    return mirrorStrokeInPlace(stroke, axis);
  });
  return found ? next : strokes;
}

export function mirrorFrameStrokes(
  strokes: StudioStroke[],
  axis: StrokeMirrorAxis,
  canvasWidth = 1280,
  canvasHeight = 720,
): StudioStroke[] {
  if (strokes.length === 0) return strokes;
  const safeWidth = Number.isFinite(canvasWidth) ? canvasWidth : 1280;
  const safeHeight = Number.isFinite(canvasHeight) ? canvasHeight : 720;
  return strokes.map((stroke) => ({
    ...stroke,
    points: stroke.points.map((point) => ({
      x: axis === 'horizontal' ? safeWidth - point.x : point.x,
      y: axis === 'vertical' ? safeHeight - point.y : point.y,
    })),
  }));
}

export function translateFrameStrokes(
  strokes: StudioStroke[],
  dx: number,
  dy: number,
): StudioStroke[] {
  const safeDx = Number.isFinite(dx) ? dx : 0;
  const safeDy = Number.isFinite(dy) ? dy : 0;
  if (safeDx === 0 && safeDy === 0) return strokes;
  return strokes.map((stroke) => ({
    ...stroke,
    points: stroke.points.map((pt) => ({
      x: pt.x + safeDx,
      y: pt.y + safeDy,
    })),
  }));
}

export function translateOnionSkinOffset(
  baseOffsetX: number,
  baseOffsetY: number,
  dx: number,
  dy: number,
): { offsetX: number; offsetY: number } {
  const safeDx = Number.isFinite(dx) ? dx : 0;
  const safeDy = Number.isFinite(dy) ? dy : 0;
  const clampX = Math.max(-640, Math.min(640, Math.round(baseOffsetX + safeDx)));
  const clampY = Math.max(-360, Math.min(360, Math.round(baseOffsetY + safeDy)));
  return { offsetX: clampX, offsetY: clampY };
}

export function getStrokesBounds(
  strokes: StudioStroke[],
  offsetX = 0,
  offsetY = 0,
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let hasPoint = false;

  for (const s of strokes) {
    if (s.tool === 'eraser') continue;
    const pad = s.size * 0.5 + 6;
    for (const pt of s.points) {
      hasPoint = true;
      const px = pt.x + offsetX;
      const py = pt.y + offsetY;
      if (px - pad < minX) minX = px - pad;
      if (py - pad < minY) minY = py - pad;
      if (px + pad > maxX) maxX = px + pad;
      if (py + pad > maxY) maxY = py + pad;
    }
  }

  if (!hasPoint) return null;
  return { minX, minY, maxX, maxY };
}

export function hitTestStrokes(
  strokes: StudioStroke[],
  pt: StrokePoint,
  threshold = 24,
  offsetX = 0,
  offsetY = 0,
): boolean {
  const tx = pt.x - offsetX;
  const ty = pt.y - offsetY;

  for (const s of strokes) {
    if (s.tool === 'eraser' || s.points.length === 0) continue;
    const r = Math.max(threshold, s.size + 12);
    const rSq = r * r;

    if (s.tool === 'ellipse' && s.points.length >= 2) {
      const a = s.points[0];
      const b = s.points[s.points.length - 1];
      const minX = Math.min(a.x, b.x) - r;
      const maxX = Math.max(a.x, b.x) + r;
      const minY = Math.min(a.y, b.y) - r;
      const maxY = Math.max(a.y, b.y) + r;
      if (tx >= minX && tx <= maxX && ty >= minY && ty <= maxY) return true;
      continue;
    }

    for (let i = 0; i < s.points.length; i++) {
      const p0 = s.points[i];
      const dx0 = tx - p0.x;
      const dy0 = ty - p0.y;
      if (dx0 * dx0 + dy0 * dy0 <= rSq) return true;

      if (i < s.points.length - 1) {
        const p1 = s.points[i + 1];
        const vx = p1.x - p0.x;
        const vy = p1.y - p0.y;
        const lenSq = vx * vx + vy * vy;
        if (lenSq > 0) {
          const t = Math.max(0, Math.min(1, ((tx - p0.x) * vx + (ty - p0.y) * vy) / lenSq));
          const projX = p0.x + t * vx;
          const projY = p0.y + t * vy;
          const ddx = tx - projX;
          const ddy = ty - projY;
          if (ddx * ddx + ddy * ddy <= rSq) return true;
        }
      }
    }
  }
  return false;
}

export function bakeOnionSkinToFrame(
  targetFrame: StudioFrame,
  sourceFrame: StudioFrame | null | undefined,
  tintColor?: string,
  offsetX = 0,
  offsetY = 0,
): StudioFrame {
  if (!sourceFrame || sourceFrame.strokes.length === 0) return targetFrame;
  const safeDx = Number.isFinite(offsetX) ? offsetX : 0;
  const safeDy = Number.isFinite(offsetY) ? offsetY : 0;
  const traceStrokes: StudioStroke[] = sourceFrame.strokes
    .filter((s) => s.tool !== 'eraser' && s.points.length > 0)
    .map((s) => ({
      ...s,
      id: makeId('stk'),
      color: tintColor ?? s.color,
      opacity: Math.max(0.16, Math.min(0.45, Number((s.opacity * 0.35).toFixed(2)))),
      points: s.points.map((p) => ({ x: p.x + safeDx, y: p.y + safeDy })),
    }));
  if (traceStrokes.length === 0) return targetFrame;
  return {
    ...targetFrame,
    strokes: [...traceStrokes, ...targetFrame.strokes],
    redoStack: [],
  };
}

export function getTotalStudioUnits(frames: StudioFrame[]): number {
  return frames.reduce((sum, f) => sum + Math.max(1, Math.round(f.hold || 1)), 0);
}

export function getTotalStudioDuration(frames: StudioFrame[], fps: number): number {
  const safeFps = Math.max(1, fps || 8);
  const units = getTotalStudioUnits(frames);
  return units / safeFps;
}

export interface StudioFrameBlendAtTime {
  currentIndex: number;
  nextIndex: number;
  blend: number; // eased 0..1 progress into nextIndex
}

function smoothstep(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

export function getStudioFrameBlendAtTime(
  frames: StudioFrame[],
  fps: number,
  timeSec: number,
  transitionFraction = 0.35,
): StudioFrameBlendAtTime {
  if (frames.length === 0) return { currentIndex: 0, nextIndex: 0, blend: 0 };
  if (frames.length === 1) return { currentIndex: 0, nextIndex: 0, blend: 0 };

  const safeFps = Math.max(1, fps || 8);
  const totalUnits = getTotalStudioUnits(frames);
  if (totalUnits <= 0) return { currentIndex: 0, nextIndex: 0, blend: 0 };

  const rawUnit = Math.max(0, Number.isFinite(timeSec) ? timeSec : 0) * safeFps;
  const wrappedUnit = rawUnit % totalUnits;
  const safeTransitionFraction = Math.max(0, Math.min(1, transitionFraction));
  let acc = 0;

  for (let i = 0; i < frames.length; i++) {
    const hold = Math.max(1, Math.round(frames[i].hold || 1));
    const localUnit = wrappedUnit - acc;

    if (localUnit < hold - 0.0001 || i === frames.length - 1) {
      const fadeDuration = hold * safeTransitionFraction;
      let blend = 0;
      if (fadeDuration > 0) {
        const fadeStart = hold - fadeDuration;
        if (localUnit > fadeStart) {
          blend = smoothstep((localUnit - fadeStart) / fadeDuration);
        }
      }

      return {
        currentIndex: i,
        nextIndex: (i + 1) % frames.length,
        blend,
      };
    }

    acc += hold;
  }

  return { currentIndex: frames.length - 1, nextIndex: 0, blend: 0 };
}

export function getStudioFrameIndexAtTime(
  frames: StudioFrame[],
  fps: number,
  timeSec: number,
): number {
  if (frames.length <= 1) return 0;
  const safeFps = Math.max(1, fps || 8);
  const totalUnits = getTotalStudioUnits(frames);
  if (totalUnits <= 0) return 0;
  const rawUnit = Math.floor(Math.max(0, timeSec) * safeFps) % totalUnits;

  let acc = 0;
  for (let i = 0; i < frames.length; i++) {
    acc += Math.max(1, Math.round(frames[i].hold || 1));
    if (rawUnit < acc) return i;
  }
  return frames.length - 1;
}

export function parseProjectJson(raw: string): StudioProject | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StudioProject>;
    if (
      !parsed ||
      typeof parsed.title !== 'string' ||
      !Array.isArray(parsed.frames) ||
      parsed.frames.length === 0
    ) {
      return null;
    }

    const paperStyle: PaperStyle =
      parsed.paperStyle === 'clean' || parsed.paperStyle === 'ruled' ? parsed.paperStyle : 'cotton';
    const fps =
      typeof parsed.fps === 'number' && parsed.fps >= 1 && parsed.fps <= 30 ? parsed.fps : 8;

    const cleanFrames: StudioFrame[] = parsed.frames.map((f, idx) => ({
      id: typeof f.id === 'string' ? f.id : makeId('frm'),
      label: `Frame ${idx + 1}`,
      caption: typeof f.caption === 'string' ? f.caption : '',
      hold: typeof f.hold === 'number' && f.hold >= 1 && f.hold <= 8 ? Math.round(f.hold) : 1,
      strokes: Array.isArray(f.strokes) ? f.strokes : [],
      redoStack: [],
      backgroundImage: sanitizeImageLayer(f.backgroundImage),
      onionSkinOffsetX:
        typeof f.onionSkinOffsetX === 'number' && Number.isFinite(f.onionSkinOffsetX)
          ? Math.max(-640, Math.min(640, Math.round(f.onionSkinOffsetX)))
          : 0,
      onionSkinOffsetY:
        typeof f.onionSkinOffsetY === 'number' && Number.isFinite(f.onionSkinOffsetY)
          ? Math.max(-360, Math.min(360, Math.round(f.onionSkinOffsetY)))
          : 0,
    }));

    return {
      id: typeof parsed.id === 'string' ? parsed.id : makeId('prj'),
      title: parsed.title.trim() || 'Animasi Tanpa Judul',
      fps,
      paperStyle,
      lineBoil: Boolean(parsed.lineBoil),
      onionSkin: typeof parsed.onionSkin === 'boolean' ? parsed.onionSkin : true,
      soundFx: sanitizeSoundFx(parsed.soundFx),
      frames: cleanFrames,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}
