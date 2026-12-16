import { SoundFxClip } from '../studio/types';

export type SoundFxClipInput = Omit<SoundFxClip, 'id' | 'createdAt'> & {
  id?: string;
  createdAt?: number;
};

const AUDIO_EXTENSION_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  wave: 'audio/wav',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  webm: 'audio/webm',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

export function inferAudioMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return AUDIO_EXTENSION_MIME[ext] ?? 'audio/webm';
}

export function isAcceptedAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) return true;
  return /\.(mp3|wav|wave|ogg|oga|webm|m4a|mp4|aac|flac)$/i.test(file.name);
}

export function makeSoundFxId(prefix = 'sfx'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function fileToDataUrl(file: Blob, mimeTypeOverride = ''): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas suara.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Berkas suara kosong atau tidak dapat dibaca.'));
        return;
      }

      const forcedMime = mimeTypeOverride || file.type || inferAudioMimeType((file as File).name || '');
      if (forcedMime && result.startsWith('data:')) {
        const commaAt = result.indexOf(',');
        if (commaAt > -1) {
          const payload = result.slice(commaAt + 1);
          const isBase64 = result.slice(0, commaAt).toLowerCase().includes(';base64');
          resolve(`data:${forcedMime}${isBase64 ? ';base64' : ''},${payload}`);
          return;
        }
      }
      resolve(result);
    };
    reader.readAsDataURL(file);
  });
}

export function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ||
    null
  );
}

export async function decodeAudioDataUrl(ctx: AudioContext, dataUrl: string): Promise<AudioBuffer> {
  let arrayBuffer: ArrayBuffer;

  if (typeof fetch === 'function') {
    const response = await fetch(dataUrl);
    arrayBuffer = await response.arrayBuffer();
  } else {
    const commaAt = dataUrl.indexOf(',');
    if (commaAt === -1) throw new Error('Format data audio tidak valid.');
    const header = dataUrl.slice(0, commaAt);
    const payload = dataUrl.slice(commaAt + 1);
    if (header.toLowerCase().includes(';base64')) {
      const binary = atob(payload);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      arrayBuffer = bytes.buffer;
    } else {
      const decoded = decodeURIComponent(payload);
      const bytes = new Uint8Array(decoded.length);
      for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
      arrayBuffer = bytes.buffer;
    }
  }

  return ctx.decodeAudioData(arrayBuffer.slice(0));
}

export async function readAudioDurationSec(source: Blob | string): Promise<number> {
  const AudioCtx = getAudioContextCtor();
  if (!AudioCtx) return 0;

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    let arrayBuffer: ArrayBuffer;
    if (typeof source === 'string') {
      arrayBuffer = (await (await fetch(source)).arrayBuffer()).slice(0);
    } else {
      arrayBuffer = (await source.arrayBuffer()).slice(0);
    }
    const buffer = await ctx.decodeAudioData(arrayBuffer);
    return Number.isFinite(buffer.duration) ? buffer.duration : 0;
  } catch {
    return 0;
  } finally {
    if (ctx) {
      try {
        await ctx.close();
      } catch {
        // Ignore cleanup failures.
      }
    }
  }
}

export function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/mp4',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? '';
}

export function audioExtensionFromMimeType(mimeType: string): string {
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('mpeg')) return 'mp3';
  if (mimeType.includes('wav')) return 'wav';
  return 'webm';
}

export function clampVolume(value: unknown, fallback = 1): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback;
}

export function clampStartTimeSec(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback;
}

export type SoundFxClipPatch = Partial<Omit<SoundFxClip, 'id' | 'dataUrl'>>;

export function normalizeSoundFxClip(raw: SoundFxClipInput): SoundFxClip {
  return {
    id: raw.id || makeSoundFxId(),
    name: raw.name.trim() || 'Sound FX',
    dataUrl: raw.dataUrl,
    mimeType: raw.mimeType || 'audio/webm',
    source: raw.source === 'recorded' ? 'recorded' : 'upload',
    startTimeSec: clampStartTimeSec(raw.startTimeSec, 0),
    durationSec:
      typeof raw.durationSec === 'number' && Number.isFinite(raw.durationSec) && raw.durationSec > 0
        ? raw.durationSec
        : undefined,
    volume: clampVolume(raw.volume, 1),
    createdAt: raw.createdAt ?? Date.now(),
  };
}
