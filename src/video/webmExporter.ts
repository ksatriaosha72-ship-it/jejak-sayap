import { decodeAudioDataUrl, getAudioContextCtor } from '../audio/soundFx';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../sketch/sketchRenderer';
import { getCachedImage } from '../studio/imageUtils';
import { getTotalStudioDuration } from '../studio/projectLogic';
import { renderStudioFrameAtTime } from '../studio/studioRenderer';
import { SoundFxClip, StudioProject } from '../studio/types';

export interface ExportProgress {
  progress: number; // 0..1
  elapsedSec: number;
  totalSec: number;
}

export function getSupportedVideoMimeType(withAudio = false): string {
  if (typeof MediaRecorder === 'undefined') return '';

  // Prefer standards-compliant H.264 + AAC MP4, then safely fall back to simpler MP4 profiles.
  const videoOnlyCandidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=avc1.4D401F',
    'video/mp4;codecs=avc1.64001F',
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=h264',
    'video/mp4',
  ];
  const withAudioCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
    'video/mp4;codecs=avc1.64001F,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a',
    'video/mp4;codecs=h264,aac',
    'video/mp4;codecs=h264,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=h264',
    'video/mp4',
  ];
  const candidates = withAudio ? withAudioCandidates : videoOnlyCandidates;
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

async function recordCanvasLoop(options: {
  durationSec: number;
  filename: string;
  renderAt: (ctx: CanvasRenderingContext2D, elapsedSec: number) => void;
  onProgress: (info: ExportProgress) => void;
  signal: AbortSignal;
  audioClips?: SoundFxClip[];
  audioLoopCount?: number;
  audioLoopDurationSec?: number;
  audioTotalDurationSec?: number;
}): Promise<{ blob: Blob; filename: string }> {
  const {
    durationSec,
    filename,
    renderAt,
    onProgress,
    signal,
    audioClips = [],
    audioLoopCount = 1,
    audioLoopDurationSec = durationSec,
    audioTotalDurationSec = durationSec,
  } = options;

  if (signal.aborted) throw new Error('Ekspor video dibatalkan.');

  let audioCtx: AudioContext | null = null;
  let audioDestination: MediaStreamAudioDestinationNode | null = null;
  let scheduledSources: AudioBufferSourceNode[] = [];
  let renderedAudio: Array<{ clip: SoundFxClip; buffer: AudioBuffer }> = [];

  try {
    if (audioClips.length > 0) {
      const AudioCtx = getAudioContextCtor();
      if (!AudioCtx) throw new Error('Peramban tidak mendukung pemrosesan efek suara.');
      audioCtx = new AudioCtx();
      audioDestination = audioCtx.createMediaStreamDestination();

      for (const clip of audioClips) {
        try {
          const buffer = await decodeAudioDataUrl(audioCtx, clip.dataUrl);
          renderedAudio.push({ clip, buffer });
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err);
          throw new Error(`Gagal memproses efek suara "${clip.name}". ${detail}`);
        }
      }
    }

    const hasAudio = renderedAudio.length > 0 && audioDestination !== null;
    if (audioCtx && hasAudio) await audioCtx.resume();

    const mimeType = getSupportedVideoMimeType(hasAudio);
    if (!mimeType) {
      throw new Error('Peramban tidak mendukung perekaman video MP4.');
    }

    const canvas = document.createElement('canvas');
    canvas.width = STAGE_WIDTH;
    canvas.height = STAGE_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Gagal menyiapkan kanvas ekspor video.');

    const stream = canvas.captureStream(30);
    if (hasAudio && audioDestination) {
      for (const track of audioDestination.stream.getAudioTracks()) {
        stream.addTrack(track);
      }
    }

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 3_500_000,
      ...(hasAudio ? { audioBitsPerSecond: 128_000 } : {}),
    });

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    renderAt(ctx, 0);

    return await new Promise<{ blob: Blob; filename: string }>((resolve, reject) => {
      let rafId = 0;
      let finished = false;
      let realStart = performance.now();

      const cleanup = () => {
        if (rafId) cancelAnimationFrame(rafId);
        stream.getTracks().forEach((tr) => tr.stop());
        for (const source of scheduledSources) {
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
        scheduledSources = [];
        signal.removeEventListener('abort', onAbort);
        if (audioCtx) {
          const ctxToClose = audioCtx;
          audioCtx = null;
          void ctxToClose.close().catch(() => undefined);
        }
      };

      const onAbort = () => {
        if (finished) return;
        finished = true;
        cleanup();
        if (recorder.state !== 'inactive') recorder.stop();
        reject(new Error('Ekspor video dibatalkan.'));
      };

      signal.addEventListener('abort', onAbort);

      recorder.onerror = () => {
        if (finished) return;
        finished = true;
        cleanup();
        reject(new Error('Terjadi kesalahan saat merekam video.'));
      };

      recorder.onstop = () => {
        if (finished) return;
        finished = true;
        cleanup();
        const blob = new Blob(chunks, { type: mimeType });
        resolve({ blob, filename });
      };

      const scheduleAudio = () => {
        if (!audioCtx || !audioDestination || renderedAudio.length === 0) return;
        const scheduleBase = audioCtx.currentTime;
        const loops = Math.max(1, Math.round(audioLoopCount));
        const loopDurationSec = Math.max(0.001, audioLoopDurationSec);
        const totalDurationSec = Math.max(0.001, audioTotalDurationSec);

        for (const { clip, buffer } of renderedAudio) {
          const volume = Math.max(
            0,
            Math.min(1, Number.isFinite(clip.volume) ? clip.volume : 1),
          );
          const clipStart = Math.max(
            0,
            Number.isFinite(clip.startTimeSec) ? clip.startTimeSec : 0,
          );

          for (let loop = 0; loop < loops; loop++) {
            const absoluteStartSec = loop * loopDurationSec + clipStart;
            if (absoluteStartSec >= totalDurationSec - 0.0001) continue;
            const when = scheduleBase + absoluteStartSec;
            const source = audioCtx.createBufferSource();
            const gain = audioCtx.createGain();
            source.buffer = buffer;
            gain.gain.value = volume;
            source.connect(gain);
            gain.connect(audioDestination);
            source.start(when);
            scheduledSources.push(source);
          }
        }
      };

      recorder.start(250);
      realStart = performance.now();

      if (audioCtx && hasAudio) scheduleAudio();

      const tick = () => {
        if (signal.aborted || finished) return;
        const elapsedSec = Math.min(durationSec, (performance.now() - realStart) / 1000);
        renderAt(ctx, elapsedSec);
        onProgress({
          progress: durationSec > 0 ? Math.min(1, elapsedSec / durationSec) : 1,
          elapsedSec,
          totalSec: durationSec,
        });

        if (elapsedSec >= durationSec) {
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    });
  } catch (err) {
    if (audioCtx) {
      try {
        await audioCtx.close();
      } catch {
        // Ignore cleanup failures.
      }
      audioCtx = null;
    }
    throw err;
  }
}

/**
 * Renders the user's Studio animation project (respecting FPS, frame holds,
 * paper style, line boil, and captions) into a 1280x720 MP4 video file.
 */
export async function exportStudioVideo(options: {
  project: StudioProject;
  loops: number;
  onProgress: (info: ExportProgress) => void;
  signal: AbortSignal;
}): Promise<{ blob: Blob; filename: string }> {
  const { project, loops, onProgress, signal } = options;
  const singleDuration = Math.max(0.5, getTotalStudioDuration(project.frames, project.fps));
  const totalDuration = singleDuration * Math.max(1, loops);
  const slug =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/(^-|-$)/g, '') || 'animasi-sketsa';

  // Ensure any uploaded background images are decoded before recording frame 0
  await Promise.all(
    project.frames.map(
      (f) =>
        new Promise<void>((resolve) => {
          if (!f.backgroundImage?.dataUrl) {
            resolve();
            return;
          }
          const img = getCachedImage(f.backgroundImage.dataUrl, () => resolve());
          if (img) resolve();
        }),
    ),
  );

  const loopCount = Math.max(1, loops);
  const soundFx = project.soundFx ?? [];

  return recordCanvasLoop({
    durationSec: totalDuration,
    filename: `${slug}.mp4`,
    audioClips: soundFx,
    audioLoopCount: loopCount,
    audioLoopDurationSec: singleDuration,
    audioTotalDurationSec: totalDuration,
    renderAt: (ctx, elapsed) => {
      renderStudioFrameAtTime(ctx, {
        frames: project.frames,
        fps: project.fps,
        timeSec: elapsed,
        paperStyle: project.paperStyle,
        onionSkin: project.onionSkin ?? true,
        boilTimeSec: elapsed,
        lineBoil: project.lineBoil,
        showCaptions: true,
      });
    },
    onProgress,
    signal,
  });
}
