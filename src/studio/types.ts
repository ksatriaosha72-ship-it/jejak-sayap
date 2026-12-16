export type StudioTool =
  | 'move'
  | 'ink'
  | 'pencil'
  | 'watercolor'
  | 'eraser'
  | 'line'
  | 'ellipse';

export type PaperStyle = 'cotton' | 'clean' | 'ruled';

export interface StrokePoint {
  x: number;
  y: number;
}

export interface StudioStroke {
  id: string;
  tool: StudioTool;
  color: string;
  size: number;
  opacity: number;
  points: StrokePoint[];
}

export type ImageSketchMode = 'original' | 'sketch' | 'tracing';

export type SoundFxSource = 'recorded' | 'upload';

export interface SoundFxClip {
  id: string;
  name: string;
  dataUrl: string; // data:audio/... base64 payload embedded in the project
  mimeType: string;
  source: SoundFxSource;
  startTimeSec: number; // insertion point on the animation timeline
  durationSec?: number; // source audio duration in seconds, when known
  volume: number; // 0..1
  createdAt?: number;
}

export interface FrameImageLayer {
  dataUrl: string;
  name: string;
  width: number;
  height: number;
  opacity: number; // 0.1 .. 1
  scale: number; // 0.25 .. 2.5
  offsetX: number; // -640 .. 640
  offsetY: number; // -360 .. 360
  rotationDeg: number; // -180 .. 180
  sketchMode: ImageSketchMode;
}

export interface StudioFrame {
  id: string;
  label: string;
  caption: string;
  hold: number; // 1..4 frame exposure multiplier
  strokes: StudioStroke[];
  redoStack: StudioStroke[];
  backgroundImage?: FrameImageLayer | null;
  onionSkinOffsetX?: number;
  onionSkinOffsetY?: number;
}

export interface StudioProject {
  id: string;
  title: string;
  fps: number; // 4, 8, 12, 24
  paperStyle: PaperStyle;
  lineBoil: boolean;
  onionSkin?: boolean;
  soundFx?: SoundFxClip[];
  frames: StudioFrame[];
  updatedAt: number;
}
