import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brush,
  Circle,
  Copy,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  ImagePlus,
  LayoutTemplate,
  Maximize,
  Minus,
  Minimize,
  Move,
  Pause,
  PenTool,
  Pencil,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Stamp,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../sketch/sketchRenderer';
import { decodeAudioDataUrl, getAudioContextCtor, SoundFxClipPatch } from '../audio/soundFx';
import {
  addFrameAfter,
  applyImageToAllFrames,
  bakeOnionSkinToFrame,
  clearFrameStrokes,
  copyFrameContentToFrame,
  deleteFrameAt,
  duplicateFrameAt,
  findStrokeAtPoint,
  getStudioFrameIndexAtTime,
  getTotalStudioDuration,
  hitTestStrokes,
  makeId,
  mirrorFrameStrokes,
  mirrorStrokeById,
  moveFrame,
  moveFrameTo,
  pushStrokeToFrame,
  StrokeMirrorAxis,
  redoFrameStroke,
  translateFrameStrokes,
  translateOnionSkinOffset,
  translateStrokeById,
  undoFrameStroke,
} from '../studio/projectLogic';
import {
  getImageLayerCorners,
  prepareUploadedImageFile,
  translateImageLayerOffset,
} from '../studio/imageUtils';
import { createStampStrokes, SketchStampId } from '../studio/starterTemplates';
import { renderStudioFrame, renderStudioFrameAtTime } from '../studio/studioRenderer';
import {
  FrameImageLayer,
  ImageSketchMode,
  PaperStyle,
  SoundFxClip,
  StrokePoint,
  StudioFrame,
  StudioProject,
  StudioStroke,
  StudioTool,
} from '../studio/types';
import { AiSketchPanel, AiSketchResult } from './AiSketchPanel';
import { SoundFxPanel } from './SoundFxPanel';
import { StudioFrameThumb } from './StudioFrameThumb';

interface StudioWorkspaceProps {
  project: StudioProject;
  onChangeProject: (next: StudioProject) => void;
  onSaveToLibrary: () => void;
  onCreateBlankProject: () => void;
  onOpenTemplates: () => void;
  saveNotice: string;
  aiSketchRequest?: number;
}

const TOOL_ITEMS: Array<{ id: StudioTool; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'ink', label: 'Pena Tinta', icon: PenTool },
  { id: 'pencil', label: 'Pensil Arang', icon: Pencil },
  { id: 'watercolor', label: 'Cat Air', icon: Brush },
  { id: 'line', label: 'Garis Lurus', icon: Minus },
  { id: 'ellipse', label: 'Lingkaran', icon: Circle },
  { id: 'eraser', label: 'Penghapus', icon: Eraser },
];

const PIGMENT_SWATCHES = [
  { name: 'Arang Hitam', value: '#181715' },
  { name: 'Sepia Hangat', value: '#6B4C35' },
  { name: 'Biru Prusia', value: '#2C5282' },
  { name: 'Hijau Daun', value: '#5A7D56' },
  { name: 'Okra Senja', value: '#D48B3A' },
  { name: 'Merah Beri', value: '#9B2C2C' },
  { name: 'Abu Kabut', value: '#64748B' },
  { name: 'Krem Kertas', value: '#FAF6EC' },
];

const HUMAN_STAMPS: Array<{ id: SketchStampId; label: string }> = [
  { id: 'human_standing', label: 'Berdiri' },
  { id: 'human_walking', label: 'Berjalan' },
  { id: 'human_jumping', label: 'Melompat' },
  { id: 'human_waving', label: 'Melambai' },
  { id: 'human_portrait', label: 'Potret Wajah' },
];

const BIRD_STAMPS: Array<{ id: SketchStampId; label: string }> = [
  { id: 'bird_perched', label: 'Burung Hinggap' },
  { id: 'bird_flying', label: 'Burung Terbang' },
  { id: 'nest_egg', label: 'Sarang & Telur' },
  { id: 'branch_leaves', label: 'Ranting & Daun' },
  { id: 'cloud_sun', label: 'Awan & Surya' },
];

const FPS_OPTIONS = [4, 8, 12, 24];
const MIN_CANVAS_ZOOM = 1;
const CANVAS_ZOOM_STEP = 0.1;

function clampCanvasZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  // Zoom out stops at 100%: the complete original 1280x720 canvas. Zoom in has no app-level maximum.
  return Math.max(MIN_CANVAS_ZOOM, value);
}

function pointInPolygon(point: StrokePoint, polygon: StrokePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function StudioWorkspace({
  project,
  onChangeProject,
  onSaveToLibrary,
  onCreateBlankProject,
  onOpenTemplates,
  saveNotice,
  aiSketchRequest = 0,
}: StudioWorkspaceProps) {
  const [activeFrameIndex, setActiveFrameIndex] = useState(0);
  const [activeTool, setActiveTool] = useState<StudioTool>('ink');
  const [activeColor, setActiveColor] = useState('#181715');
  const [strokeSize, setStrokeSize] = useState(4);
  const [strokeOpacity, setStrokeOpacity] = useState(1);
  const onionSkin = project.onionSkin ?? true;
  const [stampGroup, setStampGroup] = useState<'manusia' | 'burung'>('manusia');
  const [isPlaying, setIsPlaying] = useState(false);
  const [playTimeSec, setPlayTimeSec] = useState(0);
  const [copyTargetFrameId, setCopyTargetFrameId] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [imageNotice, setImageNotice] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [imageTick, setImageTick] = useState(0);
  const [isMovingOnCanvas, setIsMovingOnCanvas] = useState(false);
  const [isSpacePanReady, setIsSpacePanReady] = useState(false);
  const [isPanningViewport, setIsPanningViewport] = useState(false);
  const [canvasPanOffset, setCanvasPanOffset] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFullscreenDashboardOpen, setIsFullscreenDashboardOpen] = useState(true);
  const [fullscreenError, setFullscreenError] = useState('');
  const [viewportSize, setViewportSize] = useState({ width: STAGE_WIDTH, height: STAGE_HEIGHT });
  const [moveTarget, setMoveTarget] = useState<
    'auto' | 'onion' | 'strokes' | 'stroke' | 'image'
  >('auto');
  const [selectedStrokeId, setSelectedStrokeId] = useState('');
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [dragFrameId, setDragFrameId] = useState('');
  const [dragOverFrameId, setDragOverFrameId] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const soundFxCtxRef = useRef<AudioContext | null>(null);
  const soundFxSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const soundFxBufferCacheRef = useRef<Map<string, { dataUrl: string; buffer: AudioBuffer }>>(new Map());
  const soundFxPlaybackTokenRef = useRef(0);
  const drawingStrokeRef = useRef<StudioStroke | null>(null);
  const isDrawingRef = useRef(false);
  const viewportPanRef = useRef<
    | {
        startX: number;
        startY: number;
        scrollLeft: number;
        scrollTop: number;
        initialOffsetX: number;
        initialOffsetY: number;
        viewport: HTMLElement;
      }
    | null
  >(null);
  const moveDragRef = useRef<
    | { startPt: StrokePoint; mode: 'image'; baseLayer: FrameImageLayer }
    | { startPt: StrokePoint; mode: 'strokes'; baseStrokes: StudioStroke[] }
    | { startPt: StrokePoint; mode: 'stroke'; baseStrokes: StudioStroke[]; strokeId: string }
    | { startPt: StrokePoint; mode: 'onion'; baseOffsetX: number; baseOffsetY: number }
    | null
  >(null);
  const [draftTick, setDraftTick] = useState(0);

  const safeFrameIndex = Math.max(0, Math.min(project.frames.length - 1, activeFrameIndex));

  useEffect(() => {
    if (aiSketchRequest <= 0) return;
    setIsPlaying(false);
    setActiveTool('move');
    setMoveTarget('image');
    const timer = window.setTimeout(() => {
      document.getElementById('ai-sketch-panel')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [aiSketchRequest]);
  useEffect(() => {
    if (safeFrameIndex !== activeFrameIndex) {
      setActiveFrameIndex(safeFrameIndex);
    }
  }, [safeFrameIndex, activeFrameIndex]);

  const totalDuration = useMemo(
    () => getTotalStudioDuration(project.frames, project.fps),
    [project.frames, project.fps],
  );

  const stopSoundFxPlayback = () => {
    soundFxPlaybackTokenRef.current++;
    for (const source of soundFxSourcesRef.current) {
      try {
        source.stop();
      } catch {
        // Source may already have ended.
      }
      try {
        source.disconnect();
      } catch {
        // Ignore disconnect failures.
      }
    }
    soundFxSourcesRef.current = [];
  };

  const startSoundFxPlayback = async (clips: SoundFxClip[], startTimeSec = 0) => {
    if (clips.length === 0) {
      stopSoundFxPlayback();
      return;
    }

    stopSoundFxPlayback();
    const token = soundFxPlaybackTokenRef.current;

    try {
      let ctx = soundFxCtxRef.current;
      if (!ctx) {
        const AudioCtx = getAudioContextCtor();
        if (!AudioCtx) return;
        ctx = new AudioCtx();
        soundFxCtxRef.current = ctx;
      }

      if (ctx.state === 'suspended') await ctx.resume();
      if (token !== soundFxPlaybackTokenRef.current) return;

      const safeTotalDuration = Math.max(0, totalDuration);
      const currentTimeInCycle =
        safeTotalDuration > 0 ? Math.max(0, startTimeSec) % safeTotalDuration : Math.max(0, startTimeSec);

      for (const clip of clips) {
        try {
          let cached = soundFxBufferCacheRef.current.get(clip.id);
          if (!cached || cached.dataUrl !== clip.dataUrl) {
            const buffer = await decodeAudioDataUrl(ctx, clip.dataUrl);
            cached = { dataUrl: clip.dataUrl, buffer };
            soundFxBufferCacheRef.current.set(clip.id, cached);
          }

          if (token !== soundFxPlaybackTokenRef.current) return;
          const buffer = cached.buffer;
          const clipStart = Math.max(0, Number.isFinite(clip.startTimeSec) ? clip.startTimeSec : 0);
          let when = ctx.currentTime;
          let offset = 0;

          if (clipStart > currentTimeInCycle) {
            when += clipStart - currentTimeInCycle;
          } else if (currentTimeInCycle < clipStart + buffer.duration) {
            offset = currentTimeInCycle - clipStart;
          } else {
            continue;
          }

          const remaining = buffer.duration - offset;
          if (remaining <= 0.01) continue;

          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          gain.gain.value = Math.max(0, Math.min(1, Number.isFinite(clip.volume) ? clip.volume : 1));
          source.connect(gain);
          gain.connect(ctx.destination);
          source.start(when, offset);
          source.stop(when + remaining);
          soundFxSourcesRef.current.push(source);
          source.onended = () => {
            soundFxSourcesRef.current = soundFxSourcesRef.current.filter((item) => item !== source);
          };
        } catch (err) {
          console.warn('Sound FX preview failed', clip.name, err);
        }
      }
    } catch (err) {
      console.warn('Sound FX playback failed', err);
    }
  };

  // Determine displayed frame (live editing vs playback)
  const displayFrameIndex = isPlaying
    ? getStudioFrameIndexAtTime(project.frames, project.fps, playTimeSec)
    : safeFrameIndex;

  const activeFrame = project.frames[safeFrameIndex];
  const displayFrame = project.frames[displayFrameIndex] ?? activeFrame;
  const prevFrame = displayFrameIndex > 0 ? project.frames[displayFrameIndex - 1] : null;
  const nextFrame =
    displayFrameIndex < project.frames.length - 1 ? project.frames[displayFrameIndex + 1] : null;

  const adjPrevFrame = safeFrameIndex > 0 ? project.frames[safeFrameIndex - 1] : null;
  const adjNextFrame =
    safeFrameIndex < project.frames.length - 1 ? project.frames[safeFrameIndex + 1] : null;
  const hasOnionContent = Boolean(
    (adjPrevFrame && (adjPrevFrame.strokes.length > 0 || adjPrevFrame.backgroundImage)) ||
      (adjNextFrame && (adjNextFrame.strokes.length > 0 || adjNextFrame.backgroundImage)),
  );
  const onionOffsetX = activeFrame?.onionSkinOffsetX ?? 0;
  const onionOffsetY = activeFrame?.onionSkinOffsetY ?? 0;

  // Playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let lastTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      setPlayTimeSec((prev) => {
        const next = prev + dt;
        return totalDuration > 0 ? next % totalDuration : 0;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration]);

  // Render active frame onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !displayFrame) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (isPlaying) {
      renderStudioFrameAtTime(ctx, {
        frames: project.frames,
        fps: project.fps,
        timeSec: playTimeSec,
        onionSkin,
        paperStyle: project.paperStyle,
        activePreviewStroke: null,
        boilTimeSec: playTimeSec,
        lineBoil: project.lineBoil,
        onImageReady: () => setImageTick((t) => t + 1),
        showImageSelection: false,
        showOnionSelection: false,
      });
    } else {
      renderStudioFrame(ctx, {
        frame: displayFrame,
        prevFrame: onionSkin ? prevFrame : null,
        nextFrame: onionSkin ? nextFrame : null,
        onionSkin,
        paperStyle: project.paperStyle,
        activePreviewStroke: drawingStrokeRef.current,
        boilTimeSec: 0,
        lineBoil: false,
        onImageReady: () => setImageTick((t) => t + 1),
        showImageSelection:
          activeTool === 'move' &&
          (moveTarget === 'image' || (moveTarget === 'auto' && Boolean(displayFrame.backgroundImage))),
        showOnionSelection:
          activeTool === 'move' &&
          onionSkin &&
          (moveTarget === 'onion' || (moveTarget === 'auto' && !displayFrame.backgroundImage)),
      });
    }
  }, [
    displayFrame,
    prevFrame,
    nextFrame,
    project.frames,
    project.fps,
    onionSkin,
    project.paperStyle,
    project.lineBoil,
    isPlaying,
    playTimeSec,
    draftTick,
    imageTick,
    activeTool,
    moveTarget,
  ]);

  // Sound FX playback for project timeline
  useEffect(() => {
    if (!isPlaying) {
      stopSoundFxPlayback();
      return;
    }

    void startSoundFxPlayback(project.soundFx ?? [], 0);
    return () => stopSoundFxPlayback();
    // Sound FX is intentionally read when playback starts; edits apply on next playback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      stopSoundFxPlayback();
      if (soundFxCtxRef.current) {
        void soundFxCtxRef.current.close();
        soundFxCtxRef.current = null;
      }
      soundFxBufferCacheRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts (Ctrl+Z / Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (isPlaying) return;
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        if (ev.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') {
        ev.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const updateActiveFrame = (updater: (frame: StudioFrame) => StudioFrame) => {
    const nextFrames = project.frames.map((f, idx) =>
      idx === safeFrameIndex ? updater(f) : f,
    );
    onChangeProject({
      ...project,
      frames: nextFrames,
      updatedAt: Date.now(),
    });
  };

  const handleAddSoundFx = (clip: SoundFxClip) => {
    setIsPlaying(false);
    onChangeProject({
      ...project,
      soundFx: [...(project.soundFx ?? []), clip],
      updatedAt: Date.now(),
    });
  };

  const handleUpdateSoundFx = (id: string, patch: SoundFxClipPatch) => {
    const nextSoundFx = (project.soundFx ?? []).map((clip) => {
      if (clip.id !== id) return clip;
      return {
        ...clip,
        ...patch,
        name: patch.name !== undefined ? patch.name : clip.name,
        startTimeSec:
          patch.startTimeSec !== undefined
            ? Math.max(0, Number.isFinite(patch.startTimeSec) ? patch.startTimeSec : clip.startTimeSec)
            : clip.startTimeSec,
        volume:
          patch.volume !== undefined
            ? Math.max(0, Math.min(1, Number.isFinite(patch.volume) ? patch.volume : clip.volume))
            : clip.volume,
      };
    });

    onChangeProject({ ...project, soundFx: nextSoundFx, updatedAt: Date.now() });
  };

  const handleRemoveSoundFx = (id: string) => {
    onChangeProject({
      ...project,
      soundFx: (project.soundFx ?? []).filter((clip) => clip.id !== id),
      updatedAt: Date.now(),
    });
    soundFxBufferCacheRef.current.delete(id);
  };

  const zoomInCanvas = () => setCanvasZoom((zoom) => clampCanvasZoom(zoom + CANVAS_ZOOM_STEP));
  const zoomOutCanvas = () => setCanvasZoom((zoom) => clampCanvasZoom(zoom - CANVAS_ZOOM_STEP));
  const resetCanvasZoom = () => setCanvasZoom(1);

  const toggleFullscreen = async () => {
    setFullscreenError('');
    const canvasViewport = canvasViewportRef.current;
    if (!canvasViewport) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        if (!document.fullscreenEnabled || !canvasViewport.requestFullscreen) {
          throw new Error('Peramban ini tidak mendukung fullscreen.');
        }
        await canvasViewport.requestFullscreen();
      }
    } catch (err) {
      setFullscreenError(
        err instanceof Error ? err.message : 'Gagal membuka atau menutup fullscreen.',
      );
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === canvasViewportRef.current);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    handleFullscreenChange();
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    const viewport = canvasViewportRef.current;
    if (!viewport) return;

    const updateViewportSize = () => {
      setViewportSize({ width: viewport.clientWidth, height: viewport.clientHeight });
    };

    updateViewportSize();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateViewportSize);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [isFullscreen]);

  useEffect(() => {
    if (canvasZoom >= 1) setCanvasPanOffset({ x: 0, y: 0 });
  }, [canvasZoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleCanvasWheel = (ev: WheelEvent) => {
      const zoomModifier = ev.ctrlKey || ev.metaKey;
      // Once zoomed in, ordinary wheel / mouse-pad scrolling pans instead of zooming.
      if (!zoomModifier && canvasZoom > 1) {
        const viewport = canvasViewportRef.current;
        if (viewport) {
          ev.preventDefault();
          const unitScale =
            ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? viewport.clientHeight : 1;
          viewport.scrollLeft += ev.deltaX * unitScale;
          viewport.scrollTop += ev.deltaY * unitScale;
        }
        return;
      }

      ev.preventDefault();
      const rawDelta = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
      if (rawDelta === 0) return;

      const direction = rawDelta < 0 ? 1 : -1;
      const step = zoomModifier ? CANVAS_ZOOM_STEP * 2 : CANVAS_ZOOM_STEP;
      setCanvasZoom((zoom) => clampCanvasZoom(zoom + direction * step));
    };

    // React wheel listeners are passive; this listener must be allowed to preventDefault.
    canvas.addEventListener('wheel', handleCanvasWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleCanvasWheel);
  }, [canvasZoom]);

  // Prevent browser page zoom; canvas zoom has its own separate panel + wheel controls.
  useEffect(() => {
    const preventPageZoomWheel = (ev: WheelEvent) => {
      if (ev.ctrlKey || ev.metaKey) ev.preventDefault();
    };
    document.addEventListener('wheel', preventPageZoomWheel, { passive: false });
    return () => document.removeEventListener('wheel', preventPageZoomWheel);
  }, []);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const modifier = ev.ctrlKey || ev.metaKey;
      if (!modifier) return;

      const key = ev.key;
      const code = ev.code;
      const zoomInKey = key === '+' || key === '=' || key === 'Add' || code === 'NumpadAdd';
      const zoomOutKey =
        key === '-' || key === '_' || key === 'Subtract' || code === 'NumpadSubtract';
      const resetZoomKey = key === '0' || code === 'Digit0' || code === 'Numpad0';

      if (zoomInKey) {
        ev.preventDefault();
        zoomInCanvas();
      } else if (zoomOutKey) {
        ev.preventDefault();
        zoomOutCanvas();
      } else if (resetZoomKey) {
        ev.preventDefault();
        resetCanvasZoom();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable),
      );
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== ' ' || isEditableTarget(ev.target)) return;
      ev.preventDefault();
      setIsSpacePanReady(true);
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key !== ' ') return;
      setIsSpacePanReady(false);
    };
    const onBlur = () => {
      setIsSpacePanReady(false);
      setIsPanningViewport(false);
      viewportPanRef.current = null;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const toCanvasPoint = (ev: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = STAGE_WIDTH / Math.max(1, rect.width);
    const scaleY = STAGE_HEIGHT / Math.max(1, rect.height);
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const wantsViewportPan = ev.button === 1 || (ev.button === 0 && isSpacePanReady);
    if (wantsViewportPan) {
      ev.preventDefault();
      ev.currentTarget.setPointerCapture(ev.pointerId);
      const viewport = canvasViewportRef.current ?? ev.currentTarget.parentElement?.parentElement;
      if (viewport) {
        viewportPanRef.current = {
          startX: ev.clientX,
          startY: ev.clientY,
          scrollLeft: viewport.scrollLeft,
          scrollTop: viewport.scrollTop,
          initialOffsetX: canvasPanOffset.x,
          initialOffsetY: canvasPanOffset.y,
          viewport,
        };
        setIsPanningViewport(true);
      }
      return;
    }

    if (isPlaying) {
      setIsPlaying(false);
    }
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const pt = toCanvasPoint(ev);

    if (activeTool === 'move') {
      const startImageDrag = (requireHit = false) => {
        if (!activeFrame?.backgroundImage) return false;
        if (
          requireHit &&
          !pointInPolygon(
            pt,
            getImageLayerCorners(activeFrame.backgroundImage, STAGE_WIDTH, STAGE_HEIGHT),
          )
        ) {
          return false;
        }
        moveDragRef.current = {
          startPt: pt,
          mode: 'image',
          baseLayer: { ...activeFrame.backgroundImage },
        };
        setIsMovingOnCanvas(true);
        return true;
      };
      const startStrokesDrag = () => {
        if (!activeFrame || activeFrame.strokes.length === 0) return false;
        moveDragRef.current = {
          startPt: pt,
          mode: 'strokes',
          baseStrokes: activeFrame.strokes,
        };
        setIsMovingOnCanvas(true);
        return true;
      };
      const startSelectedStrokeDrag = () => {
        if (!activeFrame || activeFrame.strokes.length === 0) return false;
        const selectedStroke = findStrokeAtPoint(activeFrame.strokes, pt, 24);
        if (!selectedStroke) return false;
        moveDragRef.current = {
          startPt: pt,
          mode: 'stroke',
          baseStrokes: activeFrame.strokes,
          strokeId: selectedStroke.id,
        };
        setSelectedStrokeId(selectedStroke.id);
        setIsMovingOnCanvas(true);
        return true;
      };
      const startOnionDrag = () => {
        if (!onionSkin || !hasOnionContent) return false;
        moveDragRef.current = {
          startPt: pt,
          mode: 'onion',
          baseOffsetX: onionOffsetX,
          baseOffsetY: onionOffsetY,
        };
        setIsMovingOnCanvas(true);
        return true;
      };

      if (moveTarget === 'onion') {
        startOnionDrag();
      } else if (moveTarget === 'image') {
        startImageDrag();
      } else if (moveTarget === 'strokes') {
        startStrokesDrag();
      } else if (moveTarget === 'stroke') {
        startSelectedStrokeDrag();
      } else {
        const hitActiveStrokes =
          activeFrame && activeFrame.strokes.length > 0
            ? findStrokeAtPoint(activeFrame.strokes, pt, 24) !== null
            : false;
        const hitOnionStrokes =
          onionSkin &&
          hasOnionContent &&
          (hitTestStrokes(adjPrevFrame?.strokes ?? [], pt, 24, onionOffsetX, onionOffsetY) ||
            hitTestStrokes(adjNextFrame?.strokes ?? [], pt, 24, onionOffsetX, onionOffsetY));

        if (hitActiveStrokes) {
          startStrokesDrag();
        } else if (hitOnionStrokes) {
          startOnionDrag();
        } else {
          startImageDrag(true); // Blank-space clicks must not move unrelated content.
        }
      }
      return;
    }

    isDrawingRef.current = true;
    drawingStrokeRef.current = {
      id: makeId('stk'),
      tool: activeTool,
      color: activeColor,
      size: strokeSize,
      opacity: strokeOpacity,
      points: [pt],
    };
    setDraftTick((t) => t + 1);
  };

  const handlePointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasPoint(ev);

    if (viewportPanRef.current) {
      const pan = viewportPanRef.current;
      const dx = ev.clientX - pan.startX;
      const dy = ev.clientY - pan.startY;

      if (canvasZoom > 1) {
        pan.viewport.scrollLeft = pan.scrollLeft - dx;
        pan.viewport.scrollTop = pan.scrollTop - dy;
      } else if (canvasZoom < 1) {
        setCanvasPanOffset({
          x: pan.initialOffsetX + dx,
          y: pan.initialOffsetY + dy,
        });
      }
      return;
    }

    if (moveDragRef.current) {
      const drag = moveDragRef.current;
      const totalDx = pt.x - drag.startPt.x;
      const totalDy = pt.y - drag.startPt.y;
      if (drag.mode === 'image') {
        const nextLayer = translateImageLayerOffset(drag.baseLayer, totalDx, totalDy);
        updateActiveFrame((frm) => (frm.backgroundImage ? { ...frm, backgroundImage: nextLayer } : frm));
      } else if (drag.mode === 'onion') {
        const nextOffset = translateOnionSkinOffset(drag.baseOffsetX, drag.baseOffsetY, totalDx, totalDy);
        updateActiveFrame((frm) => ({
          ...frm,
          onionSkinOffsetX: nextOffset.offsetX,
          onionSkinOffsetY: nextOffset.offsetY,
        }));
      } else if (drag.mode === 'strokes') {
        const nextStrokes = translateFrameStrokes(drag.baseStrokes, totalDx, totalDy);
        updateActiveFrame((frm) => ({ ...frm, strokes: nextStrokes }));
      } else if (drag.mode === 'stroke') {
        const nextStrokes = translateStrokeById(drag.baseStrokes, drag.strokeId, totalDx, totalDy);
        updateActiveFrame((frm) => ({ ...frm, strokes: nextStrokes }));
      }
      return;
    }

    if (!isDrawingRef.current || !drawingStrokeRef.current) return;
    const current = drawingStrokeRef.current;

    if (current.tool === 'line' || current.tool === 'ellipse') {
      drawingStrokeRef.current = {
        ...current,
        points: [current.points[0], pt],
      };
    } else {
      const last = current.points[current.points.length - 1];
      const dx = pt.x - last.x;
      const dy = pt.y - last.y;
      if (dx * dx + dy * dy >= 4) {
        drawingStrokeRef.current = {
          ...current,
          points: [...current.points, pt],
        };
      }
    }
    setDraftTick((t) => t + 1);
  };

  const finishStroke = () => {
    if (viewportPanRef.current) {
      viewportPanRef.current = null;
      setIsPanningViewport(false);
      return;
    }
    if (moveDragRef.current) {
      moveDragRef.current = null;
      setIsMovingOnCanvas(false);
      return;
    }
    if (!isDrawingRef.current || !drawingStrokeRef.current) return;
    const completed = drawingStrokeRef.current;
    isDrawingRef.current = false;
    drawingStrokeRef.current = null;
    updateActiveFrame((frm) => pushStrokeToFrame(frm, completed));
    setDraftTick((t) => t + 1);
  };

  const handleUndo = () => {
    updateActiveFrame((frm) => undoFrameStroke(frm));
  };

  const handleRedo = () => {
    updateActiveFrame((frm) => redoFrameStroke(frm));
  };

  const handleClearFrame = () => {
    updateActiveFrame((frm) => clearFrameStrokes(frm));
  };

  const handleAddStamp = (stampId: SketchStampId) => {
    setIsPlaying(false);
    const offset = (safeFrameIndex % 3) * 28 - 28;
    const isHuman = stampId.startsWith('human_');
    const anchorY = isHuman ? 425 : stampId === 'cloud_sun' ? 150 : 380;
    const stampStrokes = createStampStrokes(stampId, 640 + offset, anchorY, activeColor);
    updateActiveFrame((frm) => ({
      ...frm,
      strokes: [...frm.strokes, ...stampStrokes],
      redoStack: [],
    }));
  };

  const handleUploadImageFile = async (file: File) => {
    setIsPlaying(false);
    setIsUploadingImage(true);
    setUploadError('');
    setImageNotice('');
    try {
      const layer = await prepareUploadedImageFile(file);
      updateActiveFrame((frm) => ({
        ...frm,
        backgroundImage: layer,
      }));
      setImageNotice(`Gambar "${layer.name}" siap diedit di ${activeFrame?.label ?? 'frame'}.`);
      setImageTick((t) => t + 1);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleFileInputChange = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (file) {
      void handleUploadImageFile(file);
    }
  };

  const handleInsertAiSketch = async (result: AiSketchResult) => {
    setIsPlaying(false);
    setUploadError('');
    setImageNotice('');

    const sourceBlob = await (await fetch(result.dataUrl)).blob();
    const mimeType = result.mimeType || sourceBlob.type || 'image/png';
    const filename = result.name || `ai-sketsa.${mimeType === 'image/jpeg' ? 'jpg' : 'png'}`;
    const file = new File([sourceBlob], filename, { type: mimeType });
    const layer = await prepareUploadedImageFile(file);

    updateActiveFrame((frame) => ({
      ...frame,
      backgroundImage: {
        ...layer,
        name: filename,
        sketchMode: 'original',
      },
    }));
    setMoveTarget('image');
    setActiveTool('move');
    setImageNotice(`Sketsa AI "${filename}" dimasukkan ke ${activeFrame?.label ?? 'frame aktif'}.`);
    setImageTick((tick) => tick + 1);
  };

  const updateActiveImage = (patch: Partial<FrameImageLayer>) => {
    updateActiveFrame((frm) => {
      if (!frm.backgroundImage) return frm;
      return {
        ...frm,
        backgroundImage: {
          ...frm.backgroundImage,
          ...patch,
        },
      };
    });
  };

  const handleResetActiveImage = () => {
    updateActiveImage({
      opacity: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: 0,
    });
  };

  const handleApplyImageToAll = () => {
    if (!activeFrame?.backgroundImage) return;
    const nextFrames = applyImageToAllFrames(project.frames, activeFrame.backgroundImage);
    onChangeProject({ ...project, frames: nextFrames, updatedAt: Date.now() });
    setImageNotice('Gambar diterapkan ke seluruh frame.');
  };

  const handleRemoveActiveImage = () => {
    updateActiveFrame((frm) => ({
      ...frm,
      backgroundImage: null,
    }));
    setImageNotice('');
    setUploadError('');
  };

  const handleAddFrame = () => {
    setIsPlaying(false);
    const res = addFrameAfter(project.frames, safeFrameIndex, '');
    onChangeProject({ ...project, frames: res.frames, updatedAt: Date.now() });
    setActiveFrameIndex(res.nextIndex);
  };

  const copyTargetOptions = project.frames.filter((frame) => frame.id !== activeFrame?.id);
  const safeCopyTargetFrameId = copyTargetOptions.some((frame) => frame.id === copyTargetFrameId)
    ? copyTargetFrameId
    : (copyTargetOptions[0]?.id ?? '');

  const handleDuplicateFrame = () => {
    setIsPlaying(false);
    const res = duplicateFrameAt(project.frames, safeFrameIndex);
    onChangeProject({ ...project, frames: res.frames, updatedAt: Date.now() });
    setActiveFrameIndex(res.nextIndex);
  };

  const handleCopyFrameToTarget = () => {
    if (!safeCopyTargetFrameId) return;
    const targetIndex = project.frames.findIndex((frame) => frame.id === safeCopyTargetFrameId);
    if (targetIndex < 0 || targetIndex === safeFrameIndex) return;

    const targetFrame = project.frames[targetIndex];
    const nextFrames = copyFrameContentToFrame(project.frames, safeFrameIndex, targetIndex);
    setIsPlaying(false);
    onChangeProject({ ...project, frames: nextFrames, updatedAt: Date.now() });
    setImageNotice(
      `Gambar & goresan ${activeFrame?.label ?? 'frame aktif'} disalin ke ${targetFrame.label}.`,
    );
    setImageTick((tick) => tick + 1);
  };

  const handleMirror = (axis: StrokeMirrorAxis) => {
    if (!activeFrame || activeFrame.strokes.length === 0) return;
    const hasSelectedStroke =
      moveTarget === 'stroke' &&
      activeFrame.strokes.some((stroke) => stroke.id === selectedStrokeId);

    updateActiveFrame((frame) => ({
      ...frame,
      strokes: hasSelectedStroke
        ? mirrorStrokeById(frame.strokes, selectedStrokeId, axis)
        : mirrorFrameStrokes(frame.strokes, axis, STAGE_WIDTH, STAGE_HEIGHT),
    }));
    setIsPlaying(false);
    setImageNotice(
      `${hasSelectedStroke ? 'Sketsa pilihan' : 'Semua sketsa'} di-${axis === 'horizontal' ? 'mirror horizontal' : 'mirror vertical'}; posisi dapat diatur lagi dengan Kursor Geser.`,
    );
  };

  const handleDeleteFrame = () => {
    setIsPlaying(false);
    const res = deleteFrameAt(project.frames, safeFrameIndex);
    onChangeProject({ ...project, frames: res.frames, updatedAt: Date.now() });
    setActiveFrameIndex(res.nextIndex);
  };

  const handleMoveFrame = (dir: -1 | 1) => {
    setIsPlaying(false);
    const res = moveFrame(project.frames, safeFrameIndex, dir);
    onChangeProject({ ...project, frames: res.frames, updatedAt: Date.now() });
    setActiveFrameIndex(res.nextIndex);
  };

  const handleMoveFrameTo = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setIsPlaying(false);
    const res = moveFrameTo(project.frames, fromIndex, toIndex);
    onChangeProject({ ...project, frames: res.frames, updatedAt: Date.now() });
    setActiveFrameIndex(res.nextIndex);
    setDragFrameId('');
    setDragOverFrameId('');
  };

  const handleTogglePlay = () => {
    if (!isPlaying) {
      setPlayTimeSec(0);
    }
    setIsPlaying((p) => !p);
  };

  const handleBakeOnionSkin = () => {
    if (!onionSkin || !activeFrame) return;
    const prevAdj = safeFrameIndex > 0 ? project.frames[safeFrameIndex - 1] : null;
    const nextAdj =
      safeFrameIndex < project.frames.length - 1 ? project.frames[safeFrameIndex + 1] : null;
    const source =
      prevAdj && prevAdj.strokes.length > 0
        ? prevAdj
        : nextAdj && nextAdj.strokes.length > 0
          ? nextAdj
          : null;
    if (!source) return;
    const tint = source === prevAdj ? '#2C5282' : '#B7791F';
    updateActiveFrame((frm) =>
      bakeOnionSkinToFrame(
        frm,
        source,
        tint,
        frm.onionSkinOffsetX ?? 0,
        frm.onionSkinOffsetY ?? 0,
      ),
    );
    setImageNotice(`Jejak kulit bawang ditempelkan ke ${activeFrame.label}.`);
  };

  const fullscreenFitScale = Math.min(
    Math.max(1, viewportSize.width) / STAGE_WIDTH,
    Math.max(1, viewportSize.height) / STAGE_HEIGHT,
  );
  const fullscreenRenderedScale = fullscreenFitScale * canvasZoom;

  return (
    <div
      data-testid="studio-workspace"
      data-frame-count={project.frames.length}
      data-active-frame={safeFrameIndex + 1}
      data-playing={isPlaying ? 'true' : 'false'}
      data-onion-skin={onionSkin ? 'true' : 'false'}
      data-onion-x={onionOffsetX}
      data-onion-y={onionOffsetY}
      data-move-target={moveTarget}
      data-stroke-count={activeFrame?.strokes.length ?? 0}
      data-tool={activeTool}
      data-has-image={activeFrame?.backgroundImage ? 'true' : 'false'}
      data-image-mode={activeFrame?.backgroundImage?.sketchMode ?? 'none'}
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      className="space-y-6"
    >
      <input
        ref={fileInputRef}
        id="studio-upload-image-input"
        type="file"
        accept="image/*"
        aria-label="Pilih gambar untuk diedit"
        onChange={handleFileInputChange}
        className="sr-only"
      />
      {/* Project Header Bar */}
      <div className="pb-5 border-b border-[#E3DDD2]">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <label htmlFor="studio-project-title" className="sr-only">
              Judul Proyek Animasi
            </label>
            <input
              id="studio-project-title"
              type="text"
              value={project.title}
              onChange={(e) =>
                onChangeProject({ ...project, title: e.target.value, updatedAt: Date.now() })
              }
              placeholder="Judul animasi sketsa..."
              className="font-serif text-xl sm:text-2xl font-semibold text-[#181715] bg-transparent border-b border-transparent hover:border-[#CFC7B9] focus:border-[#2C5282] focus:outline-none px-1 py-0.5 min-w-0 flex-1 max-w-xl"
            />
            <span className="text-xs text-[#6B655D] font-mono tabular-nums whitespace-nowrap shrink-0">
              {project.frames.length} frame · {totalDuration.toFixed(1)} dtk
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Paper Style Switcher */}
            <div role="group" aria-label="Jenis kertas" className="flex items-center p-1 rounded-lg bg-[#E6E0D5]">
              {(
                [
                  { id: 'cotton', label: 'Kapas' },
                  { id: 'clean', label: 'Polos' },
                  { id: 'ruled', label: 'Garis' },
                ] as Array<{ id: PaperStyle; label: string }>
              ).map((paper) => (
                <button
                  key={paper.id}
                  type="button"
                  onClick={() =>
                    onChangeProject({ ...project, paperStyle: paper.id, updatedAt: Date.now() })
                  }
                  aria-pressed={project.paperStyle === paper.id}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    project.paperStyle === paper.id
                      ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                      : 'text-[#5C564E] hover:text-[#181715]'
                  }`}
                >
                  {paper.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingImage}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C5282]/40 bg-[#FAF8F5] text-xs font-medium text-[#1E3A5F] hover:bg-[#EBE6DC] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{isUploadingImage ? 'Memuat...' : 'Unggah Gambar'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenTemplates}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2C5282]/40 bg-[#2C5282]/10 text-xs font-medium text-[#1E3A5F] hover:bg-[#2C5282]/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>Templat Sketsa</span>
            </button>

            <button
              type="button"
              onClick={onSaveToLibrary}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Simpan Salinan</span>
            </button>

            <button
              type="button"
              onClick={onCreateBlankProject}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Kanvas Baru</span>
            </button>
          </div>
        </div>

        {(saveNotice || uploadError || imageNotice) && (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            {saveNotice && (
              <p role="status" className="font-medium text-[#2C5282]">
                {saveNotice}
              </p>
            )}
            {imageNotice && (
              <p role="status" className="font-medium text-[#2C5282]">
                {imageNotice}
              </p>
            )}
            {uploadError && (
              <p role="alert" className="font-medium text-[#9B2C2C]">
                {uploadError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Frame Sequencer Strip */}
      <section
        aria-label="Linimasa Frame Animasi"
        className="bg-[#F2EFE9] border border-[#DFD9CE] rounded-2xl p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#181715]">
              Linimasa Frame
            </h2>
            <span className="text-xs font-mono text-[#6B655D] tabular-nums">
              {displayFrameIndex + 1} / {project.frames.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAddFrame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#181715] text-[#FAF8F5] text-xs font-medium hover:bg-[#2E2C28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Frame Baru</span>
            </button>
            <button
              type="button"
              onClick={handleDuplicateFrame}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplikat</span>
            </button>
            <button
              type="button"
              onClick={() => handleMoveFrame(-1)}
              disabled={safeFrameIndex === 0}
              aria-label="Geser frame ke kiri"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleMoveFrame(1)}
              disabled={safeFrameIndex >= project.frames.length - 1}
              aria-label="Geser frame ke kanan"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDeleteFrame}
              disabled={project.frames.length <= 1}
              aria-label="Hapus frame aktif"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#9B2C2C] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {project.frames.length > 1 && (
          <div className="mb-3 rounded-xl border border-[#DFD9CE] bg-[#FAF8F5] p-3">
            <div className="flex items-center gap-2 mb-2">
              <Copy className="w-3.5 h-3.5 text-[#2C5282]" />
              <h3 className="text-xs font-semibold text-[#181715]">Salin Frame ke Frame Lain</h3>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label htmlFor="copy-target-frame" className="text-xs font-medium text-[#4A453E] shrink-0">
                Frame tujuan
              </label>
              <select
                id="copy-target-frame"
                value={safeCopyTargetFrameId}
                onChange={(ev) => setCopyTargetFrameId(ev.target.value)}
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs text-[#181715] focus:outline-none focus:border-[#2C5282]"
              >
                {copyTargetOptions.map((frame) => (
                  <option key={frame.id} value={frame.id}>
                    {frame.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleCopyFrameToTarget}
                disabled={!safeCopyTargetFrameId}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2C5282]/40 bg-[#2C5282]/10 text-xs font-medium text-[#1E3A5F] hover:bg-[#2C5282]/18 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin &amp; Timpa</span>
              </button>
            </div>
            <p className="mt-2 text-[11px] text-[#6B655D] leading-relaxed">
              Menyalin gambar latar + goresan dari {activeFrame?.label ?? 'frame aktif'} ke frame
              tujuan. Nama, takarir, dan durasi frame tujuan dipertahankan; konten gambar target
              ditimpa.
            </p>
          </div>
        )}

        <div className="flex items-stretch gap-3 overflow-x-auto pb-1">
          {project.frames.map((frm, idx) => {
            const isSelected = idx === displayFrameIndex;
            return (
              <button
                key={frm.id}
                type="button"
                draggable
                title="Seret untuk menyusun frame; klik untuk memilih"
                onDragStart={(ev) => {
                  ev.dataTransfer.effectAllowed = 'move';
                  ev.dataTransfer.setData('text/plain', frm.id);
                  setDragFrameId(frm.id);
                }}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  ev.dataTransfer.dropEffect = 'move';
                  if (dragOverFrameId !== frm.id) setDragOverFrameId(frm.id);
                }}
                onDragLeave={() => {
                  if (dragOverFrameId === frm.id) setDragOverFrameId('');
                }}
                onDrop={(ev) => {
                  ev.preventDefault();
                  const sourceId = ev.dataTransfer.getData('text/plain') || dragFrameId;
                  const fromIndex = project.frames.findIndex((frame) => frame.id === sourceId);
                  if (fromIndex >= 0) handleMoveFrameTo(fromIndex, idx);
                  else {
                    setDragFrameId('');
                    setDragOverFrameId('');
                  }
                }}
                onDragEnd={() => {
                  setDragFrameId('');
                  setDragOverFrameId('');
                }}
                onClick={() => {
                  setIsPlaying(false);
                  setActiveFrameIndex(idx);
                }}
                className={`w-36 shrink-0 text-left rounded-xl p-2 border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#FAF8F5] border-[#2C5282] ring-1 ring-[#2C5282]'
                    : 'bg-[#FAF8F5] border-[#DFD9CE] hover:border-[#BDB4A4]'
                } ${dragOverFrameId === frm.id ? 'ring-2 ring-[#D48B3A] border-[#D48B3A]' : ''} ${
                  dragFrameId === frm.id ? 'opacity-60' : ''
                }`}
              >
                <div className="rounded-lg overflow-hidden border border-[#E3DDD2]">
                  <StudioFrameThumb
                    frame={frm}
                    paperStyle={project.paperStyle}
                    prevFrame={idx > 0 ? project.frames[idx - 1] : null}
                    nextFrame={idx < project.frames.length - 1 ? project.frames[idx + 1] : null}
                    onionSkin={onionSkin}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#181715]">{frm.label}</span>
                  <span className="font-mono text-[#6B655D] tabular-nums">
                    {frm.hold}x
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Studio Area: Left Tool Rail (desktop) / Below Canvas (mobile) + 16:9 Canvas Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Tool Rail */}
        <aside
          aria-label="Alat gambar sketsa"
          className="order-2 lg:order-1 lg:col-span-3 bg-[#F2EFE9] border border-[#DFD9CE] rounded-2xl p-4 space-y-5"
        >
          {/* Drawing Tools */}
          <div>
            <h2 className="text-xs font-semibold text-[#5C564E] mb-2.5">
              Alat Goresan
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTool('move')}
                aria-pressed={activeTool === 'move'}
                className={`col-span-2 flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeTool === 'move'
                    ? 'bg-[#2C5282] text-[#FAF8F5] border-[#2C5282]'
                    : 'bg-[#FAF8F5] text-[#181715] border-[#DFD9CE] hover:bg-[#EBE6DC]'
                }`}
              >
                <Move className="w-3.5 h-3.5 shrink-0" />
                <span>Kursor Geser</span>
              </button>
              {activeTool === 'move' && (
                <div className="col-span-2 space-y-1">
                  <div
                    role="group"
                    aria-label="Target kursor geser"
                    className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#E6E0D5]"
                  >
                  {(
                    [
                      { id: 'auto', label: 'Otomatis', disabled: false },
                      { id: 'strokes', label: 'Semua Sketsa', disabled: !activeFrame || activeFrame.strokes.length === 0 },
                      { id: 'stroke', label: 'Sketsa Pilihan', disabled: !activeFrame || activeFrame.strokes.length === 0 },
                      { id: 'image', label: 'Gambar', disabled: !activeFrame?.backgroundImage },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={opt.disabled}
                      onClick={() => setMoveTarget(opt.id)}
                      aria-pressed={moveTarget === opt.id}
                      className={`py-1 px-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        moveTarget === opt.id
                          ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                          : 'text-[#5C564E] hover:text-[#181715]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="px-1.5 pt-1 text-[10px] leading-relaxed text-[#6B655D]">
                  {moveTarget === 'stroke'
                    ? 'Klik satu goresan, lalu geser. Hanya goresan itu yang berubah.'
                    : moveTarget === 'strokes'
                      ? 'Hanya target sketsa yang dipilih dipindahkan.'
                      : moveTarget === 'image'
                        ? 'Hanya gambar latar yang dipindahkan.'
                        : moveTarget === 'onion'
                          ? 'Hanya posisi kulit bawang yang dipindahkan.'
                          : 'Pilih goresan, gambar, atau kulit bawang; klik kosong tidak mengubah apa pun.'}
                </p>
                <div className="grid grid-cols-2 gap-1.5 pt-1" role="group" aria-label="Mirror">
                  <button
                    type="button"
                    onClick={() => handleMirror('horizontal')}
                    disabled={!activeFrame || activeFrame.strokes.length === 0}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    <span>Mirror Horizontal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMirror('vertical')}
                    disabled={!activeFrame || activeFrame.strokes.length === 0}
                    className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FlipVertical className="w-3.5 h-3.5" />
                    <span>Mirror Vertical</span>
                  </button>
                </div>
                </div>
              )}
              {TOOL_ITEMS.map((item) => {
                const Icon = item.icon;
                const selected = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTool(item.id)}
                    aria-pressed={selected}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-[#181715] text-[#FAF8F5] border-[#181715]'
                        : 'bg-[#FAF8F5] text-[#181715] border-[#DFD9CE] hover:bg-[#EBE6DC]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brush Size & Opacity */}
          <div className="space-y-3 pt-3 border-t border-[#E3DDD2]">
            <div>
              <div className="flex items-center justify-between text-xs text-[#4A453E] mb-1">
                <label htmlFor="studio-brush-size" className="font-medium">
                  Ukuran Goresan
                </label>
                <span className="font-mono tabular-nums">{strokeSize} px</span>
              </div>
              <input
                id="studio-brush-size"
                type="range"
                min={2}
                max={28}
                step={1}
                value={strokeSize}
                onChange={(e) => setStrokeSize(Number(e.target.value))}
                className="w-full accent-[#2C5282] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-[#4A453E] mb-1">
                <label htmlFor="studio-brush-opacity" className="font-medium">
                  Kepekatan
                </label>
                <span className="font-mono tabular-nums">{Math.round(strokeOpacity * 100)}%</span>
              </div>
              <input
                id="studio-brush-opacity"
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={strokeOpacity}
                onChange={(e) => setStrokeOpacity(Number(e.target.value))}
                className="w-full accent-[#2C5282] cursor-pointer"
              />
            </div>
          </div>

          {/* Color Palette */}
          <div className="pt-3 border-t border-[#E3DDD2]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-[#5C564E]">Palet Pigmen</span>
              <label className="inline-flex items-center gap-1.5 text-xs text-[#5C564E] cursor-pointer">
                <span>Kustom</span>
                <input
                  type="color"
                  value={activeColor}
                  onChange={(e) => setActiveColor(e.target.value)}
                  aria-label="Pilih warna kustom"
                  className="w-6 h-6 rounded border border-[#CFC7B9] bg-transparent cursor-pointer"
                />
              </label>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PIGMENT_SWATCHES.map((sw) => {
                const selected = activeColor.toLowerCase() === sw.value.toLowerCase();
                return (
                  <button
                    key={sw.value}
                    type="button"
                    onClick={() => setActiveColor(sw.value)}
                    aria-label={`Warna ${sw.name}`}
                    aria-pressed={selected}
                    className={`h-8 rounded-lg border transition-transform cursor-pointer ${
                      selected
                        ? 'border-[#2C5282] ring-2 ring-[#2C5282]/35 scale-[1.03]'
                        : 'border-[#CFC7B9] hover:scale-[1.02]'
                    }`}
                    style={{ backgroundColor: sw.value }}
                  />
                );
              })}
            </div>
          </div>

          {/* Quick Sketch Stamps (Human + Bird/Nature) */}
          <div className="pt-3 border-t border-[#E3DDD2]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h2 className="text-xs font-semibold text-[#5C564E]">
                Stempel Sketsa
              </h2>
              <div role="group" aria-label="Kategori stempel sketsa" className="flex items-center p-0.5 rounded-md bg-[#E6E0D5]">
                <button
                  type="button"
                  onClick={() => setStampGroup('manusia')}
                  aria-pressed={stampGroup === 'manusia'}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    stampGroup === 'manusia'
                      ? 'bg-[#FAF8F5] text-[#181715]'
                      : 'text-[#5C564E] hover:text-[#181715]'
                  }`}
                >
                  Manusia
                </button>
                <button
                  type="button"
                  onClick={() => setStampGroup('burung')}
                  aria-pressed={stampGroup === 'burung'}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    stampGroup === 'burung'
                      ? 'bg-[#FAF8F5] text-[#181715]'
                      : 'text-[#5C564E] hover:text-[#181715]'
                  }`}
                >
                  Burung
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(stampGroup === 'manusia' ? HUMAN_STAMPS : BIRD_STAMPS).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleAddStamp(st.id)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#DFD9CE] bg-[#FAF8F5] text-[11px] font-medium text-[#181715] hover:bg-[#EBE6DC] transition-colors text-left cursor-pointer"
                >
                  + {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Uploaded Image Edit Layer Controls, combined with Kursor Geser */}
          {activeTool === 'move' && (
            <div className="pt-3 border-t border-[#E3DDD2] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-[#5C564E]">
                  Gambar
                </h2>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium text-[#181715] hover:bg-[#EBE6DC] cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>{activeFrame?.backgroundImage ? 'Ganti' : 'Unggah'}</span>
              </button>
            </div>

            <AiSketchPanel onInsert={handleInsertAiSketch} />

            {!activeFrame?.backgroundImage ? (
              <p className="text-[11px] text-[#6B655D] leading-relaxed">
                Unggah foto atau sketsa (PNG/JPG/WebP) atau seret ke kanvas untuk diedit dan dianimasikan.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#4A453E]">
                  <span className="truncate font-medium" title={activeFrame.backgroundImage.name}>
                    {activeFrame.backgroundImage.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveActiveImage}
                    aria-label="Hapus gambar unggahan"
                    className="inline-flex items-center gap-1 text-[#9B2C2C] hover:underline shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                </div>

                {/* Image Sketch Mode */}
                <div>
                  <span className="block text-[11px] font-medium text-[#4A453E] mb-1">
                    Mode Gambar
                  </span>
                  <div role="group" aria-label="Mode tampilan gambar unggahan" className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#E6E0D5]">
                    {(
                      [
                        { id: 'original', label: 'Asli' },
                        { id: 'sketch', label: 'Sketsa' },
                        { id: 'tracing', label: 'Jiplak' },
                      ] as Array<{ id: ImageSketchMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateActiveImage({ sketchMode: m.id })}
                        aria-pressed={activeFrame.backgroundImage?.sketchMode === m.id}
                        className={`py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                          activeFrame.backgroundImage?.sketchMode === m.id
                            ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                            : 'text-[#5C564E] hover:text-[#181715]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Opacity */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#4A453E] mb-1">
                    <label htmlFor="studio-image-opacity" className="font-medium">
                      Kepekatan Gambar
                    </label>
                    <span className="font-mono tabular-nums">
                      {Math.round(activeFrame.backgroundImage.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    id="studio-image-opacity"
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={activeFrame.backgroundImage.opacity}
                    onChange={(e) => updateActiveImage({ opacity: Number(e.target.value) })}
                    className="w-full accent-[#2C5282] cursor-pointer"
                  />
                </div>

                {/* Scale */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#4A453E] mb-1">
                    <label htmlFor="studio-image-scale" className="font-medium">
                      Skala Gambar
                    </label>
                    <span className="font-mono tabular-nums">
                      {Math.round(activeFrame.backgroundImage.scale * 100)}%
                    </span>
                  </div>
                  <input
                    id="studio-image-scale"
                    type="range"
                    min={0.25}
                    max={2.5}
                    step={0.05}
                    value={activeFrame.backgroundImage.scale}
                    onChange={(e) => updateActiveImage({ scale: Number(e.target.value) })}
                    className="w-full accent-[#2C5282] cursor-pointer"
                  />
                </div>

                {/* Position X & Y */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#4A453E] mb-0.5">
                      <label htmlFor="studio-image-x" className="font-medium">
                        Geser X
                      </label>
                      <span className="font-mono tabular-nums">
                        {Math.round(activeFrame.backgroundImage.offsetX)}
                      </span>
                    </div>
                    <input
                      id="studio-image-x"
                      type="range"
                      min={-640}
                      max={640}
                      step={5}
                      value={activeFrame.backgroundImage.offsetX}
                      onChange={(e) => updateActiveImage({ offsetX: Number(e.target.value) })}
                      className="w-full accent-[#2C5282] cursor-pointer"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#4A453E] mb-0.5">
                      <label htmlFor="studio-image-y" className="font-medium">
                        Geser Y
                      </label>
                      <span className="font-mono tabular-nums">
                        {Math.round(activeFrame.backgroundImage.offsetY)}
                      </span>
                    </div>
                    <input
                      id="studio-image-y"
                      type="range"
                      min={-360}
                      max={360}
                      step={5}
                      value={activeFrame.backgroundImage.offsetY}
                      onChange={(e) => updateActiveImage({ offsetY: Number(e.target.value) })}
                      className="w-full accent-[#2C5282] cursor-pointer"
                    />
                  </div>
                </div>

                {/* Rotation */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#4A453E] mb-1">
                    <label htmlFor="studio-image-rotation" className="font-medium">
                      Putar Gambar
                    </label>
                    <span className="font-mono tabular-nums">
                      {Math.round(activeFrame.backgroundImage.rotationDeg)}°
                    </span>
                  </div>
                  <input
                    id="studio-image-rotation"
                    type="range"
                    min={-180}
                    max={180}
                    step={5}
                    value={activeFrame.backgroundImage.rotationDeg}
                    onChange={(e) => updateActiveImage({ rotationDeg: Number(e.target.value) })}
                    className="w-full accent-[#2C5282] cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (activeTool === 'move' && moveTarget === 'image') {
                      setActiveTool('ink');
                    } else {
                      setMoveTarget('image');
                      setActiveTool('move');
                    }
                  }}
                  aria-pressed={activeTool === 'move' && moveTarget === 'image'}
                  className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                    activeTool === 'move' && moveTarget === 'image'
                      ? 'border-[#2C5282] bg-[#2C5282] text-[#FAF8F5]'
                      : 'border-[#2C5282]/40 bg-[#2C5282]/10 text-[#1E3A5F] hover:bg-[#2C5282]/18'
                  }`}
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>
                    {activeTool === 'move' && moveTarget === 'image'
                      ? 'Mode Geser Aktif (Seret di Kanvas)'
                      : 'Geser Gambar dengan Kursor'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetActiveImage}
                    className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium text-[#181715] hover:bg-[#EBE6DC] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Atur Ulang</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyImageToAll}
                    className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium text-[#181715] hover:bg-[#EBE6DC] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Semua Frame</span>
                  </button>
                </div>
                </div>
              )}
            </div>
          )}

          {/* Undo / Redo / Clear */}
          <div className="pt-3 border-t border-[#E3DDD2] grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!activeFrame || activeFrame.strokes.length === 0}
              aria-label="Urungkan goresan"
              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Batal</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!activeFrame || activeFrame.redoStack.length === 0}
              aria-label="Ulangi goresan"
              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Ulangi</span>
            </button>
            <button
              type="button"
              onClick={handleClearFrame}
              disabled={!activeFrame || activeFrame.strokes.length === 0}
              aria-label="Bersihkan frame ini"
              className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#9B2C2C] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Kosong</span>
            </button>
          </div>
        </aside>

        {/* Center/Right Interactive Drawing Stage */}
        <div className="order-1 lg:order-2 lg:col-span-9 space-y-4">
          <div className="bg-[#F2EFE9] border border-[#DFD9CE] rounded-2xl p-3 sm:p-4 shadow-[0_14px_38px_rgba(24,23,21,0.05)]">
            <div
              onDragOver={(ev) => {
                ev.preventDefault();
                if (!isDraggingFile) setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(ev) => {
                ev.preventDefault();
                setIsDraggingFile(false);
                const dropped = ev.dataTransfer.files?.[0];
                if (dropped) void handleUploadImageFile(dropped);
              }}
              ref={canvasViewportRef}
              style={
                isFullscreen
                  ? { width: '100vw', height: '100vh', maxWidth: 'none', margin: 0 }
                  : {
                      width: canvasZoom < 1 ? `${canvasZoom * 100}%` : '100%',
                      maxWidth: '100%',
                    }
              }
              className={`relative mx-auto overflow-auto bg-[#FAF6EC] transition-colors ${
                isFullscreen
                  ? 'mx-0 h-screen w-screen aspect-auto rounded-none border-0 bg-[#181715]'
                  : `aspect-video rounded-xl border ${
                      isDraggingFile
                        ? 'border-[#2C5282] ring-2 ring-[#2C5282]/35'
                        : 'border-[#D8D1C4]'
                    }`
              }`}
            >
              <div
                className={isFullscreen ? 'relative shrink-0' : 'contents'}
                style={
                  isFullscreen
                    ? {
                        width: STAGE_WIDTH * fullscreenRenderedScale,
                        height: STAGE_HEIGHT * fullscreenRenderedScale,
                        margin: 'auto',
                        transform:
                          canvasZoom < 1
                            ? `translate(${canvasPanOffset.x}px, ${canvasPanOffset.y}px)`
                            : undefined,
                      }
                    : undefined
                }
              >
                <canvas
                  ref={canvasRef}
                  width={STAGE_WIDTH}
                  height={STAGE_HEIGHT}
                  data-testid="studio-draw-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishStroke}
                  onPointerCancel={finishStroke}
                  style={
                    isFullscreen
                      ? {
                          width: STAGE_WIDTH,
                          height: STAGE_HEIGHT,
                          transform: `scale(${fullscreenRenderedScale})`,
                          transformOrigin: 'top left',
                        }
                      : {
                          transform:
                            canvasZoom < 1
                              ? `translate(${canvasPanOffset.x}px, ${canvasPanOffset.y}px)`
                              : `scale(${canvasZoom})`,
                          transformOrigin: canvasZoom < 1 ? 'center center' : 'top left',
                        }
                  }
                  className={`${isFullscreen ? '' : 'w-full h-full'} block touch-none ${
                    isPanningViewport
                      ? 'cursor-grabbing'
                      : isSpacePanReady
                        ? 'cursor-grab'
                        : activeTool === 'move'
                          ? isMovingOnCanvas
                            ? 'cursor-grabbing'
                            : 'cursor-grab'
                          : 'cursor-crosshair'
                  }`}
                />
              </div>
              {isFullscreen && !isFullscreenDashboardOpen && (
                <button
                  type="button"
                  onClick={() => setIsFullscreenDashboardOpen(true)}
                  aria-label="Tampilkan dashboard fullscreen"
                  className="fixed left-3 top-3 z-50 inline-flex items-center gap-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5]/95 px-3 py-2 text-xs font-medium text-[#181715] shadow-lg backdrop-blur-sm hover:bg-[#EBE6DC] cursor-pointer"
                >
                  Dashboard
                </button>
              )}
              {isFullscreen && isFullscreenDashboardOpen && (
                <aside
                  aria-label="Dashboard alat kanvas fullscreen"
                  className="fixed inset-y-0 left-0 z-50 w-80 max-w-[85vw] max-h-screen overflow-y-auto border-r border-[#D8D1C4] bg-[#F2EFE9]/95 p-3 backdrop-blur-sm shadow-xl"
                >
                  <div className="pb-3 mb-3 border-b border-[#DFD9CE]">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[#181715]">Dashboard · Fullscreen</h2>
                      <button
                        type="button"
                        onClick={() => setIsFullscreenDashboardOpen(false)}
                        aria-label="Sembunyikan dashboard fullscreen"
                        className="px-2 py-1 rounded border border-[#D8D1C4] bg-[#FAF8F5] text-[10px] font-medium hover:bg-[#EBE6DC] cursor-pointer"
                      >
                        Sembunyikan
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-[#5C564E] leading-relaxed">
                      Alat kanvas, mirror, warna, zoom, pan, dan kulit bawang.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h3 className="text-xs font-semibold text-[#5C564E] mb-2">Alat Goresan</h3>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveTool('move')}
                          aria-pressed={activeTool === 'move'}
                          className={`col-span-2 inline-flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                            activeTool === 'move'
                              ? 'bg-[#2C5282] text-[#FAF8F5] border-[#2C5282]'
                              : 'bg-[#FAF8F5] text-[#181715] border-[#DFD9CE] hover:bg-[#EBE6DC]'
                          }`}
                        >
                          <Move className="w-3.5 h-3.5" />
                          Kursor Geser
                        </button>
                        {TOOL_ITEMS.map((item) => {
                          const Icon = item.icon;
                          const selected = activeTool === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setActiveTool(item.id)}
                              aria-pressed={selected}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-[11px] font-medium cursor-pointer ${
                                selected
                                  ? 'bg-[#181715] text-[#FAF8F5] border-[#181715]'
                                  : 'bg-[#FAF8F5] text-[#181715] border-[#DFD9CE] hover:bg-[#EBE6DC]'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMirror('horizontal')}
                        disabled={!activeFrame || activeFrame.strokes.length === 0}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" />
                        Mirror H
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMirror('vertical')}
                        disabled={!activeFrame || activeFrame.strokes.length === 0}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <FlipVertical className="w-3.5 h-3.5" />
                        Mirror V
                      </button>
                    </div>

                    <label className="flex items-center gap-2 px-1 text-xs font-medium text-[#181715] cursor-pointer">
                      <input
                        type="color"
                        value={activeColor}
                        onChange={(ev) => setActiveColor(ev.target.value)}
                        aria-label="Warna fullscreen"
                        className="w-7 h-7 rounded border border-[#CFC7B9] bg-transparent cursor-pointer"
                      />
                      Warna
                      <span className="font-mono text-[11px] text-[#5C564E]">{activeColor}</span>
                    </label>

                    <label className="block space-y-1">
                      <span className="flex items-center justify-between text-[11px] font-medium text-[#4A453E]">
                        Ukuran Goresan
                        <span className="font-mono">{strokeSize}px</span>
                      </span>
                      <input
                        type="range"
                        min={2}
                        max={28}
                        step={1}
                        value={strokeSize}
                        onChange={(ev) => setStrokeSize(Number(ev.target.value))}
                        aria-label="Ukuran goresan fullscreen"
                        className="w-full accent-[#2C5282] cursor-pointer"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="flex items-center justify-between text-[11px] font-medium text-[#4A453E]">
                        Kepekatan
                        <span className="font-mono">{Math.round(strokeOpacity * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={strokeOpacity}
                        onChange={(ev) => setStrokeOpacity(Number(ev.target.value))}
                        aria-label="Kepekatan goresan fullscreen"
                        className="w-full accent-[#2C5282] cursor-pointer"
                      />
                    </label>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={zoomOutCanvas}
                        aria-label="Fullscreen zoom out"
                        className="px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] cursor-pointer"
                      >
                        Zoom Out
                      </button>
                      <button
                        type="button"
                        onClick={zoomInCanvas}
                        aria-label="Fullscreen zoom in"
                        className="px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] cursor-pointer"
                      >
                        Zoom In
                      </button>
                      <button
                        type="button"
                        onClick={resetCanvasZoom}
                        className="px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] cursor-pointer"
                      >
                        Reset
                      </button>
                      <span className="text-[11px] font-mono text-[#5C564E]">
                        {Math.round(canvasZoom * 100)}%
                      </span>
                    </div>

                    <label className="flex items-center gap-2 px-1 text-xs font-medium text-[#181715] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isSpacePanReady}
                        onChange={() => setIsSpacePanReady((ready) => !ready)}
                        className="accent-[#2C5282] cursor-pointer"
                      />
                      Pan viewport
                    </label>

                    <label className="flex items-center gap-2 px-1 text-xs font-medium text-[#181715] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={onionSkin}
                        onChange={() =>
                          onChangeProject({
                            ...project,
                            onionSkin: !onionSkin,
                            updatedAt: Date.now(),
                          })
                        }
                        className="accent-[#2C5282] cursor-pointer"
                      />
                      Kulit Bawang
                    </label>

                    <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-[#DFD9CE]">
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={!activeFrame || activeFrame.strokes.length === 0}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <Undo2 className="w-3 h-3" />
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleRedo}
                        disabled={!activeFrame || activeFrame.redoStack.length === 0}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <Redo2 className="w-3 h-3" />
                        Ulang
                      </button>
                      <button
                        type="button"
                        onClick={handleClearFrame}
                        disabled={!activeFrame || activeFrame.strokes.length === 0}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Kosong
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void toggleFullscreen()}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#181715] text-[#FAF8F5] text-xs font-medium hover:bg-[#2E2C28] cursor-pointer"
                    >
                      <Minimize className="w-3.5 h-3.5" />
                      Keluar Fullscreen
                    </button>
                  </div>
                </aside>
              )}
              {isDraggingFile && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#FAF8F5]/80">
                  <span className="px-4 py-2 rounded-lg border border-[#2C5282] bg-[#FAF8F5] text-sm font-medium text-[#1E3A5F]">
                    Lepaskan gambar di sini untuk diedit
                  </span>
                </div>
              )}
              {isFullscreen && (
                <section
                  aria-label="Linimasa Frame Fullscreen"
                  className={`fixed inset-x-0 bottom-0 z-[60] max-h-[38vh] overflow-y-auto border-t border-[#D8D1C4] bg-[#F2EFE9]/97 p-3 backdrop-blur-sm shadow-2xl ${
                    isFullscreenDashboardOpen ? 'left-80' : 'left-0'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="text-xs font-semibold text-[#181715]">Linimasa Frame</h2>
                      <span className="text-[11px] font-mono text-[#6B655D] tabular-nums">
                        {safeFrameIndex + 1} / {project.frames.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleAddFrame}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#181715] text-[#FAF8F5] text-[11px] font-medium hover:bg-[#2E2C28] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Frame Baru
                      </button>
                      <button
                        type="button"
                        onClick={handleDuplicateFrame}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[11px] font-medium hover:bg-[#EBE6DC] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Duplikat
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveFrame(-1)}
                        disabled={safeFrameIndex === 0}
                        aria-label="Fullscreen geser frame kiri"
                        className="p-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveFrame(1)}
                        disabled={safeFrameIndex >= project.frames.length - 1}
                        aria-label="Fullscreen geser frame kanan"
                        className="p-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteFrame}
                        disabled={project.frames.length <= 1}
                        aria-label="Fullscreen hapus frame"
                        className="p-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#9B2C2C] hover:bg-[#EBE6DC] disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 mb-3">
                    <label className="flex items-center gap-2 min-w-0">
                      <span className="text-[11px] font-medium text-[#4A453E] shrink-0">
                        Takarir {activeFrame?.label}:
                      </span>
                      <input
                        type="text"
                        value={activeFrame?.caption ?? ''}
                        onChange={(ev) =>
                          updateActiveFrame((frame) => ({ ...frame, caption: ev.target.value }))
                        }
                        placeholder="Tulis keterangan story frame..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs focus:outline-none focus:border-[#2C5282]"
                      />
                    </label>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#E6E0D5]">
                      <span className="text-[11px] text-[#5C564E] px-1.5">Tahan</span>
                      {[1, 2, 3, 4].map((hold) => (
                        <button
                          key={hold}
                          type="button"
                          onClick={() => updateActiveFrame((frame) => ({ ...frame, hold }))}
                          aria-pressed={activeFrame?.hold === hold}
                          className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer ${
                            activeFrame?.hold === hold
                              ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                              : 'text-[#5C564E] hover:text-[#181715]'
                          }`}
                        >
                          {hold}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
                    {project.frames.map((frame, idx) => (
                      <button
                        key={frame.id}
                        type="button"
                        draggable
                        title="Seret untuk menyusun frame; klik untuk memilih"
                        onDragStart={(ev) => {
                          ev.dataTransfer.effectAllowed = 'move';
                          ev.dataTransfer.setData('text/plain', frame.id);
                          setDragFrameId(frame.id);
                        }}
                        onDragOver={(ev) => {
                          ev.preventDefault();
                          ev.dataTransfer.dropEffect = 'move';
                          if (dragOverFrameId !== frame.id) setDragOverFrameId(frame.id);
                        }}
                        onDragLeave={() => {
                          if (dragOverFrameId === frame.id) setDragOverFrameId('');
                        }}
                        onDrop={(ev) => {
                          ev.preventDefault();
                          const sourceId = ev.dataTransfer.getData('text/plain') || dragFrameId;
                          const fromIndex = project.frames.findIndex((item) => item.id === sourceId);
                          if (fromIndex >= 0) handleMoveFrameTo(fromIndex, idx);
                          else {
                            setDragFrameId('');
                            setDragOverFrameId('');
                          }
                        }}
                        onDragEnd={() => {
                          setDragFrameId('');
                          setDragOverFrameId('');
                        }}
                        onClick={() => {
                          setIsPlaying(false);
                          setActiveFrameIndex(idx);
                        }}
                        className={`w-32 shrink-0 text-left rounded-lg p-1.5 border transition-colors cursor-pointer ${
                          idx === safeFrameIndex
                            ? 'bg-[#FAF8F5] border-[#2C5282] ring-1 ring-[#2C5282]'
                            : 'bg-[#FAF8F5] border-[#DFD9CE] hover:border-[#BDB4A4]'
                        } ${dragOverFrameId === frame.id ? 'ring-2 ring-[#D48B3A]' : ''}`}
                      >
                        <div className="rounded overflow-hidden border border-[#E3DDD2]">
                          <StudioFrameThumb
                            frame={frame}
                            paperStyle={project.paperStyle}
                            prevFrame={idx > 0 ? project.frames[idx - 1] : null}
                            nextFrame={idx < project.frames.length - 1 ? project.frames[idx + 1] : null}
                            onionSkin={onionSkin}
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px]">
                          <span className="font-medium text-[#181715]">{frame.label}</span>
                          <span className="font-mono text-[#6B655D]">{frame.hold}x</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div
              data-testid="canvas-zoom-panel"
              role="group"
              aria-label="Zoom kanvas"
              className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#DFD9CE] bg-[#FAF8F5] p-2"
            >
              <button
                type="button"
                onClick={zoomOutCanvas}
                disabled={canvasZoom <= MIN_CANVAS_ZOOM}
                aria-label="Zoom out kanvas"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={zoomInCanvas}
                aria-label="Zoom in kanvas"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-pressed={isFullscreen}
                aria-label={isFullscreen ? 'Keluar fullscreen lembar kerja' : 'Fullscreen lembar kerja'}
                className={`inline-flex items-center justify-center gap-1 px-2 h-8 rounded-lg border text-xs font-medium cursor-pointer ${
                  isFullscreen
                    ? 'border-[#2C5282] bg-[#2C5282] text-[#FAF8F5]'
                    : 'border-[#D8D1C4] bg-[#FAF8F5] text-[#181715] hover:bg-[#EBE6DC]'
                }`}
              >
                {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
                <span>{isFullscreen ? 'Keluar Fullscreen' : 'Fullscreen'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsSpacePanReady((ready) => !ready)}
                aria-pressed={isSpacePanReady}
                aria-label="Aktifkan drag pan kanvas"
                title="Pan viewport; seret lembar kerja tanpa mengubah konten"
                className={`inline-flex items-center justify-center gap-1 px-2 h-8 rounded-lg border text-xs font-medium cursor-pointer ${
                  isSpacePanReady
                    ? 'border-[#2C5282] bg-[#2C5282] text-[#FAF8F5]'
                    : 'border-[#D8D1C4] bg-[#FAF8F5] text-[#181715] hover:bg-[#EBE6DC]'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>Pan</span>
              </button>
              <label className="flex-1 min-w-[140px] flex items-center gap-2 text-xs font-medium text-[#4A453E]">
                <span className="shrink-0">Zoom</span>
                <input
                  type="number"
                  min={MIN_CANVAS_ZOOM}
                  step="any"
                  value={canvasZoom}
                  onChange={(ev) => {
                    if (ev.target.value === '') return;
                    setCanvasZoom(clampCanvasZoom(Number(ev.target.value)));
                  }}
                  aria-label="Tingkat zoom kanvas"
                  className="w-full min-w-[80px] px-2 py-1 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs text-[#181715] focus:outline-none focus:border-[#2C5282]"
                />
              </label>
              <span className="w-12 text-right text-xs font-mono tabular-nums text-[#5C564E]">
                {Math.round(canvasZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={resetCanvasZoom}
                disabled={canvasZoom === 1}
                aria-label="Reset zoom kanvas"
                className="px-2.5 h-8 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Reset
              </button>
            </div>

            {fullscreenError && (
              <p role="alert" className="mt-2 text-xs font-medium text-[#9B2C2C]">
                {fullscreenError}
              </p>
            )}

            {/* Frame Caption Editor & Playback Transport */}
            <div className="mt-3 pt-3 border-t border-[#E3DDD2] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label htmlFor="studio-frame-caption" className="text-xs font-medium text-[#5C564E] whitespace-nowrap shrink-0">
                  Takarir {activeFrame?.label}:
                </label>
                <input
                  id="studio-frame-caption"
                  type="text"
                  value={activeFrame?.caption ?? ''}
                  onChange={(e) =>
                    updateActiveFrame((frm) => ({ ...frm, caption: e.target.value }))
                  }
                  placeholder="Tulis keterangan cerita untuk frame ini..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-sm text-[#181715] focus:outline-none focus:border-[#2C5282]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isPlaying ? 'Jeda animasi studio' : 'Putar animasi studio'}
                    className="inline-flex items-center gap-2 px-4 h-9 rounded-lg bg-[#181715] text-[#FAF8F5] text-sm font-medium hover:bg-[#2E2C28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
                  </button>

                  {onionSkin &&
                    activeTool === 'move' &&
                    ((safeFrameIndex > 0 && project.frames[safeFrameIndex - 1]?.strokes.length > 0) ||
                      (safeFrameIndex < project.frames.length - 1 &&
                        project.frames[safeFrameIndex + 1]?.strokes.length > 0)) && (
                      <button
                        type="button"
                        onClick={handleBakeOnionSkin}
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[#2C5282]/40 bg-[#FAF8F5] text-xs font-medium text-[#1E3A5F] hover:bg-[#EBE6DC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Stamp className="w-3.5 h-3.5" />
                        <span>Tempel Jejak</span>
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() =>
                      onChangeProject({
                        ...project,
                        lineBoil: !project.lineBoil,
                        updatedAt: Date.now(),
                      })
                    }
                    aria-pressed={project.lineBoil}
                    className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      project.lineBoil
                        ? 'border-[#2C5282] bg-[#2C5282]/10 text-[#1E3A5F]'
                        : 'border-[#D8D1C4] bg-[#FAF8F5] text-[#5C564E] hover:text-[#181715]'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Getar Sketsa</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* FPS Selector */}
                  <div role="group" aria-label="Kecepatan frame per detik" className="flex items-center p-1 rounded-lg bg-[#E6E0D5]">
                    {FPS_OPTIONS.map((fpsVal) => (
                      <button
                        key={fpsVal}
                        type="button"
                        onClick={() =>
                          onChangeProject({ ...project, fps: fpsVal, updatedAt: Date.now() })
                        }
                        aria-pressed={project.fps === fpsVal}
                        className={`px-2 py-1 rounded-md text-xs font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          project.fps === fpsVal
                            ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                            : 'text-[#5C564E] hover:text-[#181715]'
                        }`}
                      >
                        {fpsVal} fps
                      </button>
                    ))}
                  </div>

                  {/* Hold Multiplier */}
                  <div role="group" aria-label="Durasi tahan frame" className="flex items-center gap-1 p-1 rounded-lg bg-[#E6E0D5]">
                    <span className="text-[11px] text-[#5C564E] px-1.5">Tahan</span>
                    {[1, 2, 3, 4].map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => updateActiveFrame((frm) => ({ ...frm, hold: h }))}
                        aria-pressed={activeFrame?.hold === h}
                        className={`px-2 py-1 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                          activeFrame?.hold === h
                            ? 'bg-[#FAF8F5] text-[#181715] shadow-xs'
                            : 'text-[#5C564E] hover:text-[#181715]'
                        }`}
                      >
                        {h}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {onionSkin && activeTool === 'move' && (
                <div className="pt-2.5 border-t border-[#E3DDD2]/80 flex flex-wrap items-center justify-between gap-3">
                  {hasOnionContent ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeTool === 'move' && moveTarget === 'onion') {
                            setActiveTool('ink');
                            setMoveTarget('auto');
                          } else {
                            setMoveTarget('onion');
                            setActiveTool('move');
                          }
                        }}
                        aria-pressed={activeTool === 'move' && moveTarget === 'onion'}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeTool === 'move' && moveTarget === 'onion'
                            ? 'border-[#2C5282] bg-[#2C5282] text-[#FAF8F5]'
                            : 'border-[#2C5282]/40 bg-[#FAF8F5] text-[#1E3A5F] hover:bg-[#EBE6DC]'
                        }`}
                      >
                        <Move className="w-3.5 h-3.5" />
                        <span>
                          {activeTool === 'move' && moveTarget === 'onion'
                            ? 'Geser Kulit Bawang Aktif'
                            : 'Geser Kulit Bawang'}
                        </span>
                      </button>

                      <div className="flex flex-wrap items-center gap-4 flex-1 min-w-[240px]">
                        <div className="flex items-center gap-2 flex-1 min-w-[120px]">
                          <label htmlFor="studio-onion-x" className="text-xs font-medium text-[#4A453E] whitespace-nowrap">
                            Posisi X
                          </label>
                          <input
                            id="studio-onion-x"
                            type="range"
                            min={-640}
                            max={640}
                            step={5}
                            value={onionOffsetX}
                            onChange={(e) =>
                              updateActiveFrame((frm) => ({
                                ...frm,
                                onionSkinOffsetX: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-[#2C5282] cursor-pointer"
                          />
                          <span className="text-xs font-mono tabular-nums text-[#5C564E] w-10 text-right shrink-0">
                            {Math.round(onionOffsetX)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-1 min-w-[120px]">
                          <label htmlFor="studio-onion-y" className="text-xs font-medium text-[#4A453E] whitespace-nowrap">
                            Posisi Y
                          </label>
                          <input
                            id="studio-onion-y"
                            type="range"
                            min={-360}
                            max={360}
                            step={5}
                            value={onionOffsetY}
                            onChange={(e) =>
                              updateActiveFrame((frm) => ({
                                ...frm,
                                onionSkinOffsetY: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-[#2C5282] cursor-pointer"
                          />
                          <span className="text-xs font-mono tabular-nums text-[#5C564E] w-10 text-right shrink-0">
                            {Math.round(onionOffsetY)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          updateActiveFrame((frm) => ({
                            ...frm,
                            onionSkinOffsetX: 0,
                            onionSkinOffsetY: 0,
                          }))
                        }
                        disabled={onionOffsetX === 0 && onionOffsetY === 0}
                        aria-label="Atur ulang posisi kulit bawang"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8D1C4] bg-[#FAF8F5] text-xs font-medium text-[#181715] hover:bg-[#EBE6DC] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Atur Ulang</span>
                      </button>
                    </>
                  ) : (
                    <p className="text-xs text-[#6B655D]">
                      Tambahkan atau isi frame lain untuk melihat dan menggeser posisi Kulit Bawang.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <SoundFxPanel
            clips={project.soundFx ?? []}
            totalDuration={totalDuration}
            currentTimeSec={playTimeSec}
            onAdd={handleAddSoundFx}
            onUpdate={handleUpdateSoundFx}
            onRemove={handleRemoveSoundFx}
          />

        </div>
      </div>
    </div>
  );
}
