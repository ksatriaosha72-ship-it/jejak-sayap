import { useEffect, useRef, useState } from 'react';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../sketch/sketchRenderer';
import { renderStudioFrame } from '../studio/studioRenderer';
import { PaperStyle, StudioFrame } from '../studio/types';

interface StudioFrameThumbProps {
  frame: StudioFrame;
  paperStyle: PaperStyle;
  prevFrame?: StudioFrame | null;
  nextFrame?: StudioFrame | null;
  onionSkin?: boolean;
}

export function StudioFrameThumb({
  frame,
  paperStyle,
  prevFrame = null,
  nextFrame = null,
  onionSkin = false,
}: StudioFrameThumbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageTick, setImageTick] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const offscreen = document.createElement('canvas');
    offscreen.width = STAGE_WIDTH;
    offscreen.height = STAGE_HEIGHT;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;

    renderStudioFrame(offCtx, {
      frame,
      prevFrame: onionSkin ? prevFrame : null,
      nextFrame: onionSkin ? nextFrame : null,
      paperStyle,
      onionSkin,
      lineBoil: false,
      onImageReady: () => setImageTick((t) => t + 1),
    });

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
  }, [frame, paperStyle, prevFrame, nextFrame, onionSkin, imageTick]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={135}
      aria-label={`Pratinjau ${frame.label}`}
      className="w-full aspect-video block bg-[#FAF6EC]"
    />
  );
}
